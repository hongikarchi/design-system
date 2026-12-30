//! Reads the declarations of any stylesheet or style attribute, CSS or SCSS. Unlike project/css.rs, which reads a
//! project's own value files to change them and refuses what it cannot read, this only looks: a mistake in the text
//! costs the declaration it is in, not the file.

use super::literals::{HOLE, after_string};
use crate::js::number::is_space;
use std::borrow::Cow;

/// Takes a declaration: its property in lower case (an SCSS variable with its `$`), its value, and where the value starts
/// in the text.
pub type Take<'t> = dyn FnMut(&str, &str, usize) + 't;

/// Whether an address without quotes begins here: `url(` and then something other than a quote.
fn begins_address(text: &str) -> bool {
    let named = text
        .get(..4)
        .is_some_and(|name| name.eq_ignore_ascii_case("url("));
    let mut inside = text
        .chars()
        .skip(4)
        .take(8)
        .skip_while(|&one| is_space(one));
    named && inside.next().is_some_and(|one| !matches!(one, '"' | '\''))
}

/// After the next `)`, or the end of the text.
fn after_address(text: &str, at: usize) -> usize {
    text[at..]
        .find(')')
        .map_or(text.len(), |close| at + close + 1)
}

/// The text with its comments blanked and SCSS's `#{…}` made holes, every character staying at its place.
fn bare(text: &str, scss: bool) -> Cow<'_, str> {
    if !text.contains("/*") && !(scss && (text.contains("//") || text.contains("#{"))) {
        return text.into();
    }
    let bytes = text.as_bytes();
    let mut out = String::with_capacity(text.len());
    let mut kept = 0;
    let mut at = 0;
    while at < bytes.len() {
        let next = bytes.get(at + 1);
        let end_of = |mark: &str, from: usize| {
            text.get(from..)
                .and_then(|rest| rest.find(mark))
                .map(|found| from + found)
        };
        let (end, put) = match bytes[at] {
            b'\\' => (at + 2, None),
            b'/' if next == Some(&b'*') => {
                let end = end_of("*/", at + 2).map_or(text.len(), |close| close + 2);
                (end, Some(' '))
            }
            b'/' if scss && next == Some(&b'/') => {
                (end_of("\n", at).unwrap_or(text.len()), Some(' '))
            }
            b'#' if scss && next == Some(&b'{') => {
                let end = end_of("}", at).map_or(text.len(), |close| close + 1);
                (end, Some(HOLE))
            }
            b'"' | b'\'' => (end_of_string(text, at), None),
            b'u' | b'U' if begins_address(&text[at..]) && !ends_word(&text[..at]) => {
                (after_address(text, at), None)
            }
            _ => (at + 1, None),
        };
        if let Some(char) = put {
            out += &text[kept..at];
            let blanked = |byte: u8| match byte {
                b'\r' | b'\n' if char == ' ' => byte as char,
                _ => char,
            };
            out.extend(text[at..end].bytes().map(blanked));
            kept = end;
        }
        at = end;
    }
    out += &text[kept..];
    out.into()
}

/// Whether a name goes on behind the text.
fn ends_word(text: &str) -> bool {
    text.ends_with(|one: char| one.is_ascii_alphanumeric() || matches!(one, '_' | '-'))
}

/// A string ends with its line at the latest, so that a stray quote does not swallow the rest. A `\` before the line's
/// end carries it on.
fn end_of_string(text: &str, at: usize) -> usize {
    let close = after_string(text, at);
    let mut backslashes = 0;
    for (place, byte) in text.bytes().enumerate().take(close).skip(at) {
        match byte {
            b'\r' | b'\n' if backslashes % 2 == 0 => return place - backslashes,
            b'\\' => backslashes += 1,
            _ => backslashes = 0,
        }
    }
    close
}

/// Every declaration of a text. `scss` reads what only SCSS has; an attribute's text is read like a block's inside.
pub fn styles_of(source: &str, scss: bool, take: &mut Take) {
    let text = &*bare(source, scss);
    let bytes = text.as_bytes();
    let mut statement = |from: usize, to: usize| {
        let start = text[from..to].trim_start_matches(is_space);
        let named = start.strip_prefix('$').unwrap_or(start);
        let name = named.trim_start_matches(|one: char| {
            one.is_ascii_alphanumeric() || matches!(one, '_' | '-')
        });
        if name.len() == named.len() {
            return;
        }
        let property = &start[..start.len() - name.len()];
        let Some(value) = name.trim_start_matches(is_space).strip_prefix(':') else {
            return;
        };
        let at = to - value.len();
        if property.bytes().any(|one| one.is_ascii_uppercase()) {
            take(&property.to_ascii_lowercase(), value, at);
        } else {
            take(property, value, at);
        }
    };
    let mut from = 0;
    let mut depth = 0_usize;
    let mut at = 0;
    while at < bytes.len() {
        match bytes[at] {
            b'"' | b'\'' => {
                let end = after_string(text, at);
                let line = text[at..end].find(['\r', '\n']);
                at = line.map_or(end, |line| at + line);
                continue;
            }
            b'\\' => {
                at += 2;
                continue;
            }
            b'u' | b'U' if begins_address(&text[at..]) => {
                at = after_address(text, at);
                continue;
            }
            b'(' => depth += 1,
            b')' => depth = depth.saturating_sub(1),
            // what stands before a "{" is a selector, however much `a:hover` looks like a declaration
            b'{' => (from, depth) = (at + 1, 0),
            b'}' => {
                statement(from, at);
                (from, depth) = (at + 1, 0);
            }
            b';' if depth == 0 => {
                statement(from, at);
                from = at + 1;
            }
            _ => {}
        }
        at += 1;
    }
    statement(from, text.len());
}
