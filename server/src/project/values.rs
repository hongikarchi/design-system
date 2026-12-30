//! A project's values (docs/SPEC.md, "Values and parts"): the custom properties its value files declare.

use super::color_names::NAMED_COLORS;
use super::css::{Declaration, Sheet, read_css, split_selectors};
use super::files::read_text;
use super::layout::ProjectLayout;
use crate::errors::Refusal;
use crate::js::json::Object;
use crate::js::pattern::{any_case, pattern};
use crate::js::text::{length, trim};
use regex::Regex;
use serde::Serialize;
use std::collections::{HashMap, HashSet};
use std::sync::LazyLock;

/// In the order they are listed.
#[derive(Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum Group {
    Color,
    Type,
    Space,
    Radius,
    Line,
    Other,
}

impl Group {
    pub const ALL: [Group; 6] = [
        Group::Color,
        Group::Type,
        Group::Space,
        Group::Radius,
        Group::Line,
        Group::Other,
    ];

    pub fn name(self) -> &'static str {
        match self {
            Group::Color => "color",
            Group::Type => "type",
            Group::Space => "space",
            Group::Radius => "radius",
            Group::Line => "line",
            Group::Other => "other",
        }
    }
}

/// One value file as it is on disk.
pub struct ValueFile {
    pub file: String,
    pub text: String,
    pub sheet: Sheet,
}

impl ValueFile {
    pub fn new(file: String, text: String) -> Result<Self, Refusal> {
        let sheet = read_css(&text, &file)?;
        Ok(ValueFile { file, text, sheet })
    }
}

/// A value as `list_values` gives it.
#[derive(Serialize)]
pub struct Value<'a> {
    pub name: &'a str,
    pub group: Group,
    /// What `:root` gives it.
    pub value: Option<&'a str>,
    pub resolved: Option<String>,
    refs: Vec<&'a str>,
    file: &'a str,
    line: usize,
    pub themes: Object<Declared<'a>>,
    /// Every `:root` declaration; the last one holds.
    #[serde(skip)]
    pub at_root: Vec<Found<'a>>,
    /// Every other declaration, by theme; the last one of each holds.
    #[serde(skip)]
    pub at_themes: Vec<(&'a str, Vec<Found<'a>>)>,
}

impl<'a> Value<'a> {
    pub fn declarations(&self) -> impl Iterator<Item = Found<'a>> {
        let at_themes = self.at_themes.iter().flat_map(|(_, all)| all);
        self.at_root.iter().chain(at_themes).copied()
    }
}

/// What a theme gives a value.
#[derive(Serialize)]
pub struct Declared<'a> {
    pub value: &'a str,
    pub resolved: String,
    file: &'a str,
    line: usize,
}

pub fn read_value_files(project: &ProjectLayout) -> Result<Vec<ValueFile>, Refusal> {
    let read = |file: &String| {
        let text = read_text(&project.root, file)?.unwrap_or_default();
        ValueFile::new(file.clone(), text)
    };
    project.value_files.iter().map(read).collect()
}

/// The values a text refers to with `var(--…)`, in order, each once.
pub fn refs_of(text: &str) -> Vec<&str> {
    static REF: LazyLock<Regex> = LazyLock::new(|| pattern(r"var\(\s*(--[^\s,)]+)"));
    let mut seen = HashSet::new();
    let refs = REF
        .captures_iter(text)
        .map(|found| found.extract::<1>().1[0]);
    refs.filter(|name| seen.insert(*name)).collect()
}

/// The group the first telling word of a name gives, or nothing when none does.
fn group_of_name(name: &str) -> Option<Group> {
    name.split('-').find_map(|word| {
        Some(match word {
            "color" => Group::Color,
            "type" | "font" => Group::Type,
            "space" => Group::Space,
            "radius" => Group::Radius,
            "line" => Group::Line,
            _ => return None,
        })
    })
}

/// Whether a literal is a colour.
pub fn is_color(value: &str) -> bool {
    static HEX: LazyLock<Regex> =
        LazyLock::new(|| any_case(r"^#([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$"));
    static FUNCTION: LazyLock<Regex> = LazyLock::new(|| {
        any_case(r"^(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|color-mix|light-dark|device-cmyk)\(")
    });
    let name = value.to_lowercase();
    HEX.is_match(value)
        || FUNCTION.is_match(value)
        || name == "transparent"
        || name == "currentcolor"
        || NAMED_COLORS.contains_key(&*name)
}

/// Whether a literal is a length or a percentage, or works one out.
fn is_length(value: &str) -> bool {
    static LENGTH: LazyLock<Regex> =
        LazyLock::new(|| any_case(r"^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?(%|[a-z]+)$"));
    static NOT_LENGTH: LazyLock<Regex> =
        LazyLock::new(|| any_case(r"(ms|s|deg|grad|rad|turn|hz|khz|dpi|dpcm|dppx|fr)$"));
    static MATH: LazyLock<Regex> = LazyLock::new(|| any_case(r"^(calc|min|max|clamp)\("));
    value == "0" || (LENGTH.is_match(value) && !NOT_LENGTH.is_match(value)) || MATH.is_match(value)
}

/// The group of a value: what its name says, else the form of what it comes to.
pub fn group_of(name: &str, resolved: &str) -> Group {
    group_of_name(name).unwrap_or_else(|| {
        if is_color(resolved) {
            Group::Color
        } else if is_length(resolved) {
            Group::Space
        } else {
            Group::Other
        }
    })
}

/// How many references and fallbacks are followed one inside the other.
const DEEPEST: usize = 100;
/// How many characters a value takes in again of values it took in before: what each uses twice doubles at every step.
const REPEATED: usize = 20_000;
/// How many characters all the values of a project come to together.
const ALL_RESOLVED: usize = 20_000_000;
/// How many references are followed for all the values of a project together: five times what 10,000 values with five
/// references each, under four themes, take. A long one counts for more (`LONG`).
pub const ALL_FOLLOWED: usize = 1_000_000;
/// For every so many characters of its text a reference counts once more: it is read to its closing bracket, also through
/// a fallback that is not used. So does the text it takes in, which is copied.
const LONG: usize = 200;

/// Follows every reference of a value. `declared` gives what a name stands for. A reference to nothing without a
/// fallback, or to itself, stays as written. Nothing when the value goes deeper or grows longer than any that a person
/// writes, or when no reference is left to follow: `left` is counted down, for all the values it is given with.
pub fn resolve<'a>(
    value: &'a str,
    declared: &impl Fn(&str) -> Option<&'a str>,
    through: &[&str],
    left: &mut usize,
) -> Option<String> {
    let mut taken = Taken {
        names: HashSet::new(),
        repeated: 0,
        left,
    };
    follow(value, declared, through, DEEPEST, &mut taken)
}

/// What a value took in so far, and how many references are left to follow.
struct Taken<'l> {
    names: HashSet<String>,
    repeated: usize,
    left: &'l mut usize,
}

/// A value with its references followed, or nothing past a limit.
fn follow<'a>(
    value: &'a str,
    declared: &impl Fn(&str) -> Option<&'a str>,
    through: &[&str],
    deeper: usize,
    taken: &mut Taken,
) -> Option<String> {
    let deeper = deeper.checked_sub(1)?;
    let mut out = String::new();
    let mut from = 0;
    while let Some(found) = value[from..].find("var(") {
        let (start, open) = (from + found, from + found + 4);
        out += &value[from..start];
        let goes_on = |byte: &u8| byte.is_ascii_alphanumeric() || b"_-".contains(byte);
        if value.as_bytes()[..start].last().is_some_and(goes_on) {
            out += "var(";
            from = open;
            continue;
        }
        if *taken.left == 0 {
            return None;
        }
        let (mut end, mut depth) = (open, 1);
        while depth > 0 && end < value.len() {
            depth += match value.as_bytes()[end] {
                b'(' => 1,
                b')' => -1,
                _ => 0,
            };
            end += 1;
        }
        // also one that leads nowhere, or in a value that goes past another limit: each takes its time
        let counts = 1 + length(&value[start..end]) / LONG;
        *taken.left = taken.left.saturating_sub(counts);
        // a bracket that is not closed, as in a string, loses its last character
        let inside = &value[open..value.floor_char_boundary(end - 1).max(open)];
        let (name, fallback) = match inside.split_once(',') {
            Some((name, fallback)) => (trim(name), Some(trim(fallback))),
            None => (trim(inside), None),
        };
        let to = if through.contains(&name) {
            None
        } else {
            declared(name)
        };
        if let Some(to) = to {
            *taken.left = taken.left.saturating_sub(length(to) / LONG);
            if !taken.names.insert(name.into()) {
                taken.repeated += length(to) + 1; // an empty one takes its time too
                if taken.repeated > REPEATED {
                    return None;
                }
            }
            out += &follow(to, declared, &[through, &[name]].concat(), deeper, taken)?;
        } else if let Some(fallback) = fallback {
            out += &follow(fallback, declared, through, deeper, taken)?;
        } else {
            out += &value[start..end];
        }
        from = end;
    }
    Some(out + &value[from..])
}

/// The short name of a theme: what its selectors all set an attribute to (`:root[data-theme='dark'],
/// :root[data-mode='dark']` is `dark`); nothing when they do not agree on one.
fn short_name(selector: &str) -> Option<&str> {
    static THEME: LazyLock<Regex> = LazyLock::new(|| {
        pattern(r#"^(?::root|html)?\[[\w-]+=(?:"([^"]+)"|'([^']+)'|([\w-]+))\]$"#)
    });
    let names = split_selectors(selector).into_iter().map(|one| {
        let named = THEME.captures(one)?;
        (1..4)
            .find_map(|at| named.get(at))
            .map(|name| name.as_str())
    });
    let mut names = names;
    let first = names.next()??;
    names.all(|name| name == Some(first)).then_some(first)
}

/// The name of every theme, by its selector: the short one, or the selector itself when there is no short one or two
/// selectors would share it.
fn theme_names<'a>(selectors: impl Iterator<Item = &'a str>) -> HashMap<&'a str, &'a str> {
    let short: HashMap<&str, Option<&str>> = selectors
        .map(|selector| (selector, short_name(selector)))
        .collect();
    let mut many: HashMap<&str, usize> = HashMap::new();
    for name in short.values().flatten() {
        *many.entry(name).or_default() += 1;
    }
    let name = |(&selector, name): (&&'a str, &Option<&'a str>)| {
        (
            selector,
            name.filter(|name| many[name] == 1).unwrap_or(selector),
        )
    };
    short.iter().map(name).collect()
}

/// A declaration with the file it stands in.
pub type Found<'a> = (&'a str, &'a Declaration);

/// Every value of a project, in the order its files declare them.
pub fn read_values<'a>(files: impl IntoIterator<Item = &'a ValueFile> + Clone) -> Vec<Value<'a>> {
    #[derive(Default)]
    struct Places<'a> {
        root: Vec<Found<'a>>,
        themes: Vec<(&'a str, Vec<Found<'a>>)>,
    }
    let found = || {
        let all = files.clone().into_iter();
        let all = all.map(|file| (&*file.file, &file.sheet.declarations));
        all.flat_map(|(file, declarations)| declarations.iter().map(move |one| (file, one)))
    };
    let themes = found().filter(|(_, one)| !one.is_root);
    let names = theme_names(themes.map(|(_, one)| &*one.selector));
    let mut order: Vec<&str> = Vec::new();
    let mut by_name: HashMap<&str, Places> = HashMap::new();
    for (file, one) in found() {
        let places = by_name.entry(&one.name).or_insert_with(|| {
            order.push(&one.name);
            Places::default()
        });
        if one.is_root {
            places.root.push((file, one));
            continue;
        }
        let theme = names[&*one.selector];
        match places.themes.iter_mut().find(|(name, _)| *name == theme) {
            Some((_, all)) => all.push((file, one)),
            None => places.themes.push((theme, vec![(file, one)])),
        }
    }
    let at_root = |name: &str| Some(&*by_name.get(name)?.root.last()?.1.value);
    let mut room = ALL_RESOLVED;
    let mut in_room = |value: &str, resolved: Option<String>| {
        let resolved = resolved.unwrap_or_else(|| value.into());
        match room.checked_sub(length(&resolved)) {
            Some(left) => {
                room = left;
                resolved
            }
            None => value.into(),
        }
    };
    let mut left = ALL_FOLLOWED;
    let value = |name| {
        let places = &by_name[name];
        let mut themes = Object::default();
        for (theme, all) in &places.themes {
            let Some((file, one)) = all.last() else {
                continue;
            };
            let in_theme = |name: &str| {
                let places = by_name.get(name)?;
                let own = places.themes.iter().find(|(name, _)| name == theme);
                own.and_then(|(_, all)| Some(&*all.last()?.1.value))
                    .or_else(|| at_root(name))
            };
            let declared = Declared {
                value: &one.value,
                resolved: in_room(
                    &one.value,
                    resolve(&one.value, &in_theme, &[name], &mut left),
                ),
                file,
                line: one.line,
            };
            themes.set((*theme).into(), declared);
        }
        let root = places.root.last();
        let resolved = root.map(|(_, one)| {
            in_room(
                &one.value,
                resolve(&one.value, &at_root, &[name], &mut left),
            )
        });
        let first = themes.iter().next().map(|(_, first)| first);
        let comes_to = resolved.as_ref().or(first.map(|first| &first.resolved));
        let at = root.map(|(file, one)| (*file, one.line));
        let (file, line) = at
            .or(first.map(|first| (first.file, first.line)))
            .unwrap_or_default();
        Value {
            name,
            group: group_of(name, comes_to.map_or("", String::as_str)),
            value: root.map(|(_, one)| &*one.value),
            refs: root.map(|(_, one)| refs_of(&one.value)).unwrap_or_default(),
            resolved,
            file,
            line,
            themes,
            at_root: places.root.clone(),
            at_themes: places.themes.clone(),
        }
    };
    order.into_iter().map(value).collect()
}

/// The values that change when the named ones do, through references to the end, themes included; not the named ones.
pub fn changed_with<'a>(values: &[Value<'a>], names: &[&str]) -> Vec<&'a str> {
    // where the values that refer to a name stand in the list
    let mut users: HashMap<&str, Vec<usize>> = HashMap::new();
    for (at, value) in values.iter().enumerate() {
        let at_themes = value.at_themes.iter().flat_map(|(_, all)| all);
        let written = value.at_root.last().into_iter().chain(at_themes);
        let refs: HashSet<&str> = written.flat_map(|(_, one)| refs_of(&one.value)).collect();
        for name in refs {
            users.entry(name).or_default().push(at);
        }
    }
    let users_of = |name: &str| users.get(name).into_iter().flatten().copied();
    let mut reached: HashSet<&str> = names.iter().copied().collect();
    let mut also = Vec::new();
    // round by round, each in the order of the list: a value that stands before the one it refers to is of the next
    // round
    let mut next: Vec<usize> = names.iter().flat_map(|name| users_of(name)).collect();
    while !next.is_empty() {
        let mut now = std::mem::take(&mut next);
        let mut round = Vec::new();
        while let Some(at) = now.pop() {
            let name = values[at].name;
            if !reached.insert(name) {
                continue;
            }
            round.push(at);
            for user in users_of(name) {
                if user > at { &mut now } else { &mut next }.push(user);
            }
        }
        round.sort_unstable();
        also.extend(round.into_iter().map(|at| values[at].name));
    }
    also
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::{Duration, Instant};

    #[test]
    fn what_changes_with_a_value_is_followed_to_the_end_of_a_long_chain() {
        const MANY: usize = 3_000;
        let one = |at: usize| match at + 1 {
            MANY => format!("  --v{at}: 1px;\n"),
            next => format!("  --v{at}: var(--v{next});\n"),
        };
        let text: String = (0..MANY).map(one).collect();
        let file = ValueFile::new("a.css".into(), format!(":root {{\n{text}}}\n")).unwrap();
        let values = read_values([&file]);
        let started = Instant::now();
        let also = changed_with(&values, &["--v2999"]);
        // reading each value once takes milliseconds; reading all of them again in each round, minutes
        assert!(started.elapsed() < Duration::from_secs(2));
        let others: Vec<String> = (0..MANY - 1).rev().map(|at| format!("--v{at}")).collect();
        assert_eq!(also, others);
    }
}
