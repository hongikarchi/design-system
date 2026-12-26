//! The literal colours of one declaration, and when two of them are the same (docs/SPEC.md, "Building a design system
//! back from code").

use crate::js::number;
use crate::js::number::is_space;
use crate::js::pattern::{any_case, pattern};
use crate::js::text::trim;
use crate::project::color_names::NAMED_COLORS;
use regex::Regex;
use std::f64::consts::PI;
use std::sync::LazyLock;

pub struct Literal {
    /// The same for every writing of the same colour.
    pub key: String,
    /// As written.
    pub text: String,
    /// Where it starts in the declaration's value.
    pub at: usize,
}

fn is_word(char: char) -> bool {
    char.is_ascii_alphanumeric() || "_$@.-".contains(char) || char >= '\u{80}'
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
    static SPACES: LazyLock<Regex> = LazyLock::new(|| pattern(r"\s+"));
    let mut found = Vec::new();
    let mut add = |key: Option<String>, from: usize, to: usize| {
        let there = key.is_some();
        found.extend(key.map(|key| Literal {
            key,
            text: SPACES.replace_all(&value[from..to], " ").into_owned(),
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

fn after_string(text: &str, at: usize) -> usize {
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
