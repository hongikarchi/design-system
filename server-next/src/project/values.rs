//! A project's values (docs/SPEC.md, "Values and parts"): the custom properties its value files declare.

use super::color_names::NAMED_COLORS;
use super::css::{Declaration, Sheet, read_css, split_selectors};
use super::files::read_text;
use super::layout::ProjectLayout;
use crate::errors::Refusal;
use crate::js::json::Object;
use crate::js::pattern::{any_case, pattern};
use crate::js::text::trim;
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
}

/// One value file as it is on disk.
pub struct ValueFile {
    file: String,
    sheet: Sheet,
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
}

/// What a theme gives a value.
#[derive(Serialize)]
pub struct Declared<'a> {
    pub value: &'a str,
    resolved: String,
    file: &'a str,
    line: usize,
}

pub fn read_value_files(project: &ProjectLayout) -> Result<Vec<ValueFile>, Refusal> {
    let read = |file: &String| {
        let text = read_text(&project.root, file)?.unwrap_or_default();
        Ok(ValueFile {
            file: file.clone(),
            sheet: read_css(&text, file)?,
        })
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
fn is_color(value: &str) -> bool {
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
fn group_of(name: &str, resolved: &str) -> Group {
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

/// Follows every reference of a value. `declared` gives what a name stands for. A reference to nothing without a
/// fallback, or to itself, stays as written.
fn resolve<'a>(
    value: &'a str,
    declared: &impl Fn(&str) -> Option<&'a str>,
    through: &[&str],
) -> String {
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
        let (mut end, mut depth) = (open, 1);
        while depth > 0 && end < value.len() {
            depth += match value.as_bytes()[end] {
                b'(' => 1,
                b')' => -1,
                _ => 0,
            };
            end += 1;
        }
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
            out += &resolve(to, declared, &[through, &[name]].concat());
        } else if let Some(fallback) = fallback {
            out += &resolve(fallback, declared, through);
        } else {
            out += &value[start..end];
        }
        from = end;
    }
    out + &value[from..]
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
type Found<'a> = (&'a str, &'a Declaration);

/// Every value of a project, in the order its files declare them.
pub fn read_values(files: &[ValueFile]) -> Vec<Value<'_>> {
    /// Of each place the last declaration, which holds.
    #[derive(Default)]
    struct Places<'a> {
        root: Option<Found<'a>>,
        themes: Vec<(&'a str, Found<'a>)>,
    }
    let found = || {
        let all = files
            .iter()
            .map(|file| (&*file.file, &file.sheet.declarations));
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
            places.root = Some((file, one));
            continue;
        }
        let theme = names[&*one.selector];
        match places.themes.iter_mut().find(|(name, _)| *name == theme) {
            Some((_, last)) => *last = (file, one),
            None => places.themes.push((theme, (file, one))),
        }
    }
    let at_root = |name: &str| Some(&*by_name.get(name)?.root?.1.value);
    let value = |name| {
        let places = &by_name[name];
        let mut themes = Object::default();
        for (theme, (file, one)) in &places.themes {
            let in_theme = |name: &str| {
                let places = by_name.get(name)?;
                let own = places.themes.iter().find(|(name, _)| name == theme);
                own.map(|(_, (_, one))| &*one.value)
                    .or_else(|| at_root(name))
            };
            let declared = Declared {
                value: &one.value,
                resolved: resolve(&one.value, &in_theme, &[name]),
                file,
                line: one.line,
            };
            themes.set((*theme).into(), declared);
        }
        let resolved = places
            .root
            .map(|(_, one)| resolve(&one.value, &at_root, &[name]));
        let first = themes.iter().next().map(|(_, first)| first);
        let comes_to = resolved.as_ref().or(first.map(|first| &first.resolved));
        let at = places.root.map(|(file, one)| (file, one.line));
        let (file, line) = at
            .or(first.map(|first| (first.file, first.line)))
            .unwrap_or_default();
        Value {
            name,
            group: group_of(name, comes_to.map_or("", String::as_str)),
            value: places.root.map(|(_, one)| &*one.value),
            refs: places
                .root
                .map(|(_, one)| refs_of(&one.value))
                .unwrap_or_default(),
            resolved,
            file,
            line,
            themes,
        }
    };
    order.into_iter().map(value).collect()
}
