//! The literal colours, type sizes and spacings of one declaration, and when two of them are the same (docs/SPEC.md,
//! "Building a design system back from code").

use crate::js::number;
use crate::js::number::is_space;
use crate::js::pattern::{any_case, pattern};
use crate::js::text::trim;
use crate::project::color_names::NAMED_COLORS;
use regex::Regex;
use serde::Serialize;
use std::f64::consts::PI;
use std::sync::LazyLock;

/// Stands for a piece of a text that is only known when the code runs (`${…}`, `#{…}`): never part of a literal. One
/// byte, so that every other character stays at its place.
pub const HOLE: char = '\u{1}';

/// In the order they are listed.
#[derive(Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum Kind {
    Color,
    Type,
    Space,
}

impl Kind {
    pub fn name(self) -> &'static str {
        match self {
            Kind::Color => "color",
            Kind::Type => "type",
            Kind::Space => "space",
        }
    }
}

pub struct Literal {
    pub kind: Kind,
    /// The same for every writing of the same colour or size.
    pub key: String,
    /// As written.
    pub text: String,
    /// Where it starts in the declaration's value.
    pub at: usize,
}

/// Every literal of a declaration. `property` is its CSS name, in lower case.
pub fn literals_of(property: &str, value: &str) -> Vec<Literal> {
    static SPACE: LazyLock<Regex> = LazyLock::new(|| {
        pattern(
            r"^((margin|padding)(-(top|right|bottom|left|block|inline)(-(start|end))?)?|(grid-)?((row|column)-)?gap)$",
        )
    });
    let makers = ["-webkit-", "-moz-", "-ms-", "-o-"];
    let name = makers.iter().find_map(|maker| property.strip_prefix(maker));
    let name = name.unwrap_or(property);
    let mut found = colors_of(name, value);
    if sets_type(name) {
        found.extend(sizes_of(Kind::Type, value, name == "font"));
    }
    if SPACE.is_match(name) {
        found.extend(sizes_of(Kind::Space, value, false));
    }
    found
}

fn sets_type(property: &str) -> bool {
    matches!(property, "font-size" | "font")
}

/// The type size a variable would give, if it is used for one; `size_names` says which are.
pub fn size_of_variable(value: &str) -> Vec<Literal> {
    sizes_of(Kind::Type, value, true)
}

/// The variables a `font-size` or the size of a `font` is taken from.
pub fn size_names(property: &str, value: &str) -> Vec<String> {
    if !sets_type(property) {
        return Vec::new();
    }
    let size = value.split('/').next().filter(|_| property == "font");
    variables_in(size.unwrap_or(value))
}

/// The names behind `var(` and behind a `$`, in lower case.
pub fn variables_in(value: &str) -> Vec<String> {
    let mut found = Vec::new();
    let mut at = 0;
    while let Some(next) = value[at..].find(['-', '$']) {
        at += next;
        let start = if value[at..].starts_with('$') {
            1
        } else if value[at..].starts_with("--")
            && value[..at].trim_end_matches(is_space).ends_with("var(")
        {
            2
        } else {
            at += 1;
            continue;
        };
        let name = &value[at + start..];
        let many = name
            .find(|one: char| !one.is_ascii_alphanumeric() && !matches!(one, '_' | '-'))
            .unwrap_or(name.len());
        if many > 0 {
            found.push(value[at..at + start + many].to_ascii_lowercase());
            at += start + many;
        } else {
            at += 1;
        }
    }
    found
}

fn is_word(char: char) -> bool {
    char.is_ascii_alphanumeric()
        || matches!(char, '_' | '$' | '@' | '.' | '-' | HOLE)
        || char >= '\u{80}'
}

/// The colours of a value. `property` is its CSS name, in lower case.
pub fn colors_of(property: &str, value: &str) -> Vec<Literal> {
    // the properties a colour name is read in; anywhere else `red` may be the name of something
    static COLORED: LazyLock<Regex> = LazyLock::new(|| {
        pattern(
            r"^(.+-)?color$|^(background|border|outline|column-rule|text-decoration|text-emphasis)(-(top|right|bottom|left|block|inline|image))?(-(start|end))?$|^((.+-)?(box|text)-shadow|fill|stroke|filter|backdrop-filter|border-image(-source)?|mask(-image)?)$",
        )
    });
    static MARK: LazyLock<Regex> = LazyLock::new(|| any_case(r"!\s*[a-z]+"));
    let mut found = Vec::new();
    let mut add = |key: Option<String>, from: usize, to: usize| {
        let there = key.is_some();
        found.extend(key.map(|key| Literal {
            kind: Kind::Color,
            key,
            text: one_line(&value[from..to]),
            at: from,
        }));
        there
    };
    let named = COLORED.is_match(property);
    // a custom property or an SCSS variable may hold anything: a name counts only as the whole of it
    let whole = property.starts_with("--") || property.starts_with('$');
    let alone = whole.then(|| trim(&MARK.replace_all(value, "")).to_lowercase());

    let mut at = 0;
    while let Some(char) = value[at..].chars().next() {
        match char {
            '"' | '\'' => at = after_string(value, at),
            '#' => {
                let end = after_word(value, at + 1);
                add(hex_key(&value[at + 1..end]), at, end);
                at = end;
            }
            char if is_word(char) => {
                let end = after_word(value, at);
                let word = value[at..end].to_lowercase();
                let behind = &value[end..];
                if !behind.starts_with('(') {
                    let is_name = named || alone.as_ref() == Some(&word);
                    if is_name && !behind.starts_with(':') {
                        add(
                            NAMED_COLORS.get(&*word).map(|hex| format!("#{hex}")),
                            at,
                            end,
                        );
                    }
                    at = end;
                } else if word == "url"
                    && !behind[1..]
                        .trim_start_matches(is_space)
                        .starts_with(['"', '\''])
                {
                    at = behind
                        .find(')')
                        .map_or(value.len(), |close| end + close + 1);
                } else if ["rgb", "rgba", "hsl", "hsla"].contains(&&*word) {
                    let close = after_bracket(value, end);
                    // a bracket that is not closed loses the last character of what is in it
                    let last = value.floor_char_boundary(close - 1).max(end + 1);
                    // one with a variable in it is no literal, but a colour inside it may be: `rgba(#fff, 0.5)` in SCSS
                    let added = add(function_key(&word, &value[end + 1..last]), at, close);
                    at = if added { close } else { end + 1 };
                } else {
                    at = end + 1;
                }
            }
            char => at += char.len_utf8(),
        }
    }
    found
}

/// The sizes of a value, one per length it lists; of a `font` shorthand only the first, its size.
fn sizes_of(kind: Kind, value: &str, font: bool) -> Vec<Literal> {
    let mut found = Vec::new();
    let mut at = 0;
    while let Some(char) = value[at..].chars().next() {
        if matches!(char, '"' | '\'') {
            if font {
                break; // the family: the size stands before it
            }
            at = after_string(value, at);
            continue;
        }
        if is_space(char) || matches!(char, ',' | '/') {
            at += char.len_utf8();
            continue;
        }
        let from = at;
        while let Some(char) = value[at..].chars().next() {
            if is_space(char) || matches!(char, ',' | '/' | '"' | '\'') {
                break;
            }
            at = match char {
                '(' => after_bracket(value, at),
                _ => at + char.len_utf8(),
            };
        }
        let text = &value[from..at];
        if let Some(key) = size_key(text) {
            found.push(Literal {
                kind,
                key,
                text: one_line(text),
                at: from,
            });
            if font {
                break;
            }
        }
    }
    found
}

/// A text with each run of white space made one.
fn one_line(text: &str) -> String {
    static SPACES: LazyLock<Regex> = LazyLock::new(|| pattern(r"\s+"));
    SPACES.replace_all(text, " ").into_owned()
}

/// A length, a percentage, or a `calc()`, `min()`, `max()` or `clamp()` of nothing but those. Zero is none.
fn size_key(text: &str) -> Option<String> {
    static SIZE: LazyLock<Regex> =
        LazyLock::new(|| any_case(r"^([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)([a-z]+|%)$"));
    static UNIT: LazyLock<Regex> = LazyLock::new(|| {
        pattern(
            r"^(px|pt|pc|in|cm|mm|q|r?(em|ex|ch|cap|ic|lh)|[sld]?v([wh]|min|max|i|b)|cq([whib]|min|max)|%)$",
        )
    });
    static FUNCTION: LazyLock<Regex> = LazyLock::new(|| any_case(r"([a-z][\w-]*)\("));
    if let Some(size) = SIZE.captures(text) {
        let number = number::read(&size[1]);
        let unit = size[2].to_ascii_lowercase();
        if number == 0.0 || !UNIT.is_match(&unit) {
            return None;
        }
        // the units that are a fixed number of pixels. `rem` is not one: it follows the page's own type size
        let in_pixels = match &*unit {
            "px" => 1.0,
            "pt" => 96.0 / 72.0,
            "pc" => 16.0,
            "in" => 96.0,
            "cm" => 96.0 / 2.54,
            "mm" => 96.0 / 25.4,
            "q" => 96.0 / 101.6,
            _ => return Some(number::text(rounded(number)) + &unit),
        };
        return Some(number::text(rounded(number * in_pixels)) + "px");
    }
    let is_math =
        |name: &str| ["calc", "min", "max", "clamp"].contains(&&*name.to_ascii_lowercase());
    let first = text.split_once('(').map_or("", |(name, _)| name);
    if !is_math(first) || text.contains(['$', '@', '#', HOLE, '\u{e000}']) {
        return None;
    }
    let mut functions = FUNCTION.captures_iter(text);
    if functions.any(|found| !is_math(&found[1])) {
        return None;
    }
    let key = text.to_lowercase();
    Some(key.chars().filter(|&one| !is_space(one)).collect())
}

/// To four places behind the point, as `Math.round` does it.
fn rounded(number: f64) -> f64 {
    let many = number * 1e4;
    let up = many.ceil();
    (if up - 0.5 > many { up - 1.0 } else { up }) / 1e4
}

/// A channel from 0 to 255 as two digits.
pub fn hex(channel: f64) -> String {
    format!("{:02x}", channel.clamp(0.0, 255.0).round() as u8)
}

fn color_key(channels: [f64; 3], alpha: f64) -> String {
    let alpha = hex(alpha * 255.0);
    let alpha = if alpha == "ff" { "" } else { &alpha };
    format!("#{}{alpha}", channels.map(hex).concat())
}

fn hex_key(digits: &str) -> Option<String> {
    if !matches!(digits.len(), 3 | 4 | 6 | 8) || !digits.bytes().all(|one| one.is_ascii_hexdigit())
    {
        return None;
    }
    let mut long = digits.to_ascii_lowercase();
    if long.len() < 6 {
        long = long.chars().flat_map(|digit| [digit, digit]).collect();
    }
    if long.len() == 8 && long.ends_with("ff") {
        long.truncate(6);
    }
    Some(format!("#{long}"))
}

/// The colour `rgb()` or `hsl()` gives, or nothing when its arguments are not all numbers.
fn function_key(name: &str, inside: &str) -> Option<String> {
    static BETWEEN: LazyLock<Regex> = LazyLock::new(|| pattern(r"\s*[,/]\s*|\s+"));
    static CHANNEL: LazyLock<Regex> = LazyLock::new(|| {
        any_case(r"^([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)(%|deg|grad|rad|turn)?$")
    });
    let given: Option<Vec<(f64, String)>> = BETWEEN
        .split(trim(inside))
        .map(|one| {
            let read = CHANNEL.captures(one)?;
            let unit = read.get(2).map_or("", |unit| unit.as_str());
            Some((number::read(&read[1]), unit.to_ascii_lowercase()))
        })
        .collect();
    let given = given?;
    if !matches!(given.len(), 3 | 4) {
        return None;
    }
    let share = |(n, unit): &(f64, String)| if unit == "%" { n / 100.0 } else { *n };
    let alpha = given.get(3).map_or(1.0, |last| share(last).clamp(0.0, 1.0));
    let [first, second, third] = [&given[0], &given[1], &given[2]];
    if name.starts_with("rgb") {
        let all = [first, second, third];
        if all.iter().any(|(_, unit)| !unit.is_empty() && unit != "%") {
            return None;
        }
        let channel = |one: &(f64, String)| {
            if one.1.is_empty() {
                one.0
            } else {
                share(one) * 255.0
            }
        };
        return Some(color_key(all.map(channel), alpha));
    }
    let whole = match &*first.1 {
        "%" => return None,
        "grad" => 400.0,
        "rad" => 2.0 * PI,
        "turn" => 1.0,
        _ => 360.0,
    };
    let turn = first.0 / whole;
    let hue = (turn - turn.floor()) * 12.0;
    let [s, l] = [second, third].map(|(n, _)| n.clamp(0.0, 100.0) / 100.0);
    let channel = |n: f64| {
        let k = (n + hue) % 12.0;
        255.0 * (l - s * l.min(1.0 - l) * (k - 3.0).min(9.0 - k).clamp(-1.0, 1.0))
    };
    Some(color_key([channel(0.0), channel(8.0), channel(4.0)], alpha))
}

fn after_word(text: &str, at: usize) -> usize {
    text[at..]
        .find(|char| !is_word(char))
        .map_or(text.len(), |many| at + many)
}

pub fn after_string(text: &str, at: usize) -> usize {
    let bytes = text.as_bytes();
    let mut end = at + 1;
    while end < bytes.len() {
        if bytes[end] == b'\\' {
            end += 1;
        } else if bytes[end] == bytes[at] {
            return end + 1;
        }
        end += 1;
    }
    text.len()
}

/// After the bracket that closes the one at `at`, or the end of the text.
fn after_bracket(text: &str, at: usize) -> usize {
    let mut depth = 0;
    for (place, byte) in text.bytes().enumerate().skip(at) {
        match byte {
            b'(' => depth += 1,
            b')' => depth -= 1,
            _ => continue,
        }
        if depth == 0 {
            return place + 1;
        }
    }
    text.len()
}
