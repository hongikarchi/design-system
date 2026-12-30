//! What an expression of a script writes, as far as its text says.

use super::literals::HOLE;
use super::script::{Kind, Node};
use crate::js::number::is_space;
use std::ops::Range;

/// The expressions one may come to: each side of a condition, else itself.
pub fn outcomes(given: Node) -> Vec<Node> {
    let mut found = Vec::new();
    let mut left = vec![given];
    while let Some(node) = left.pop().map(Node::unwrapped) {
        match node.kind() {
            // the last two: a condition's own first child is what it asks
            Kind::Conditional | Kind::Logical => {
                let sides: Vec<Node> = node.children().collect();
                left.extend(sides.into_iter().rev().take(2));
            }
            _ => found.push(node),
        }
    }
    found
}

/// The number a literal is, or nothing.
pub fn number_of(node: Node) -> Option<f64> {
    match node.kind() {
        Kind::Number(number) => Some(number),
        Kind::Unary { minus: true } => number_of(node.first()?).map(|number| -number),
        _ => None,
    }
}

/// A text a script writes, with holes for what only the running code knows and every character at its place in the file.
pub struct Written<'t> {
    pub text: String,
    /// Where it starts in the file.
    pub at: usize,
    /// What stands in its holes.
    pub holes: Vec<Node<'t>>,
}

/// The text a string, a template or a sum of them writes; nothing for anything else. Gives each string, template and sum
/// it is made of to `piece`.
pub fn text_of<'t>(
    whole: Node<'t>,
    source: &str,
    mut piece: impl FnMut(Node<'t>),
) -> Option<Written<'t>> {
    if !matches!(
        whole.unwrapped().kind(),
        Kind::String(_) | Kind::Template | Kind::Sum
    ) {
        return None;
    }
    let mut parts: Vec<Range<usize>> = Vec::new();
    let mut holes = Vec::new();
    let mut left = vec![whole];
    while let Some(node) = left.pop().map(Node::unwrapped) {
        match node.kind() {
            Kind::String(_) => parts.push(node.start() + 1..node.end() - 1),
            Kind::Template => {
                for one in node.children() {
                    match one.kind() {
                        Kind::Piece => parts.push(one.start()..one.end()),
                        _ => holes.push(one),
                    }
                }
            }
            Kind::Sum => left.extend(node.last().into_iter().chain(node.first())),
            _ => {
                holes.push(node);
                continue;
            }
        }
        piece(node);
    }
    if parts.is_empty() {
        return None;
    }
    let mut at = whole.start();
    let mut text = String::with_capacity(whole.end() - at);
    for part in parts {
        fill(&mut text, &source[at..part.start]);
        at = part.end;
        without_escapes(&mut text, &source[part]);
    }
    fill(&mut text, &source[at..whole.end()]);
    Some(Written {
        text,
        at: whole.start(),
        holes,
    })
}

/// What stands between two strings: nothing when they are side by side, a hole for anything else there.
fn fill(text: &mut String, code: &str) {
    let char = if says_nothing(code) { ' ' } else { HOLE };
    let filled = |byte| match byte {
        b'\r' | b'\n' => byte as char,
        _ => char,
    };
    text.extend(code.bytes().map(filled));
}

/// Whether code is no more than the quotes of two strings and the sign that joins them.
fn says_nothing(code: &str) -> bool {
    let quotes = ['"', '\'', '`'];
    let code = code.trim_matches(is_space);
    let Some(rest) = code.strip_prefix(quotes) else {
        return code.is_empty();
    };
    let rest = rest.trim_start_matches(is_space);
    let Some(rest) = rest.strip_prefix('+') else {
        return rest.is_empty();
    };
    let rest = rest.trim_start_matches(is_space);
    rest.strip_prefix(quotes).unwrap_or(rest).is_empty()
}

/// A string's text, each escape blanked, but for that of a quote or a `/`.
fn without_escapes(text: &mut String, raw: &str) {
    let mut rest = raw;
    while let Some(at) = rest.find('\\') {
        let (before, escape) = rest.split_at(at);
        text.push_str(before);
        text.push(' ');
        rest = &escape[1..];
        let Some(char) = rest.chars().next() else {
            return;
        };
        match char {
            '\r' | '\n' => continue,
            '"' | '\'' | '`' | '/' => text.push(char),
            _ => text.extend((0..char.len_utf8()).map(|_| ' ')),
        }
        rest = &rest[char.len_utf8()..];
    }
    text.push_str(rest);
}
