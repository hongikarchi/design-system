//! The colours and type sizes a script holds outside every style: what it draws with, its named colours, the SVG and
//! the stylesheets it writes as text. Nothing there says "this is a colour", so a text counts by its form and by the
//! name it stands under; `#add` may be an address and `#1234` a number.

use super::literals::HOLE;
use super::markup::{Piece, markup_of};
use super::script::{Kind, Node};
use super::script_text::{number_of, outcomes, text_of};
use super::styles::{Take, styles_of};
use crate::js::number::{self, is_space};
use crate::js::pattern::{any_case, pattern};
use crate::js::text::trim;
use regex::Regex;
use std::borrow::Cow;
use std::collections::{BTreeSet, HashMap};
use std::sync::LazyLock;

/// No one reads text smaller than this: the number is in a drawing's own units.
const SMALLEST: f64 = 5.0;

fn names_size(name: Option<&str>) -> bool {
    static SIZE: LazyLock<Regex> = LazyLock::new(|| any_case("^font[-_]?size$"));
    name.is_some_and(|name| SIZE.is_match(name))
}

/// Whether a name says that something in it is a colour.
fn names_color(name: &&str) -> bool {
    static COLOR: LazyLock<Regex> =
        LazyLock::new(|| any_case("colou?r|fill|stroke|background|^bg|palette|tint|shade"));
    COLOR.is_match(name)
}

pub fn script_literals(program: Node, source: &str, take: &mut Take) {
    let (places, defaults) = size_parameters(program, source);
    for one in defaults {
        size(one, take);
    }
    let mut read = vec![false; program.count()];
    for node in program.walk() {
        match node.kind() {
            Kind::Call => {
                if let Some(places) = node
                    .first()
                    .and_then(Node::name)
                    .and_then(|f| places.get(f))
                {
                    for (_, one) in node
                        .arguments()
                        .enumerate()
                        .filter(|(i, _)| places.contains(i))
                    {
                        size(one, take);
                    }
                }
            }
            Kind::Number(_) => {
                let raw = &source[node.start()..node.end()];
                let digits = raw.strip_prefix("0x").or(raw.strip_prefix("0X"));
                let digits = digits.filter(|digits| {
                    digits.len() == 6 && digits.bytes().all(|one| one.is_ascii_hexdigit())
                });
                let names = names_of(node);
                match digits {
                    Some(digits) if names.iter().any(names_color) => {
                        take("color", &format!("#{digits}"), node.start());
                    }
                    None if names_size(names.first().copied()) => size(node, take),
                    _ => {}
                }
            }
            _ if read[node.id] => {}
            _ => text(node, source, &mut read, take),
        }
    }
}

/// The literals of a text the script holds.
fn text(node: Node, source: &str, read: &mut [bool], take: &mut Take) {
    let Some(text) = text_of(node, source, |piece| read[piece.id] = true) else {
        return;
    };
    // the strings of a sum are read with it; a string on its own may be a colour or a size
    if node.kind() != Kind::Sum {
        if is_key(node) {
            return;
        }
        let inside = &text.text[1..text.text.len() - 1];
        let names = names_of(node);
        let first = names.first().copied();
        if looks_like_color(inside, &names) {
            return take("color", inside, text.at + 1);
        }
        if names_size(first) {
            return size(node, take);
        }
        if first == Some("font") {
            return take("font", inside, text.at + 1);
        }
    }
    written(&text.text, text.at, take);
}

/// What a text holds that a script writes: SVG's attributes, a stylesheet.
fn written(text: &str, at: usize, take: &mut Take) {
    static SHEET: LazyLock<Regex> = LazyLock::new(|| pattern(r"\{[^{}]*[\w-]+\s*:[^{}]+\}"));
    let sheet = |text: &str, at: usize, take: &mut Take| {
        styles_of(text, false, &mut |property, value, from| {
            take(property, value, at + from);
        });
    };
    if text.contains('<') {
        markup_of(text, |piece, text, from| match piece {
            Piece::Attribute { property, scaled } => {
                if let Some(value) = pixels(text, scaled) {
                    take(property, &value, at + from);
                }
            }
            Piece::Sheet => sheet(text, at + from, take),
            _ => {}
        });
    } else if SHEET.is_match(text) {
        sheet(text, at, take);
    }
}

/// The type sizes an expression may come to.
fn size(node: Node, take: &mut Take) {
    static NUMBER: LazyLock<Regex> = LazyLock::new(|| pattern(r"^\s*\d[\d.]*\s*$"));
    for one in outcomes(node) {
        let text = match one.kind() {
            Kind::String(text) => text,
            _ => "",
        };
        let number = number_of(one).or_else(|| NUMBER.is_match(text).then(|| number::read(text)));
        match number {
            Some(number) if number >= SMALLEST => {
                let value = number::text(number) + "px";
                take("font-size", &value, one.start());
            }
            _ if !text.is_empty() => take("font-size", text, one.start() + 1),
            _ => {}
        }
    }
}

/// An attribute's value with its unit: a bare type size is pixels, unless the drawing has units of its own (nothing).
pub fn pixels(text: &str, scaled: bool) -> Option<Cow<'_, str>> {
    let bare = trim(text);
    if bare.is_empty() || !bare.bytes().all(|one| one.is_ascii_digit() || one == b'.') {
        return Some(text.into());
    }
    // what is no number (`1.2.3`) is not small either
    let small = number::read(bare) < SMALLEST;
    (!scaled && !small).then(|| format!("{bare}px").into())
}

fn looks_like_color(text: &str, names: &[&str]) -> bool {
    /// Names under which a text that looks like a colour is an address, a key or something to compare with.
    static NOT_COLOR: LazyLock<Regex> = LazyLock::new(|| {
        pattern(
            r"^(querySelector(All)?|closest|matches|getElementById|\$\$?|jQuery|locator|waitForSelector|click|fillIn|hash|href|xlinkHref|id|selector|anchor|url|src|key|sha|commit|toBe|toEqual|toStrictEqual|toContain|toMatch|equal|strictEqual|deepEqual|includes|indexOf|startsWith|endsWith|split|replace|replaceAll|test|match)$",
        )
    });
    static FUNCTION: LazyLock<Regex> = LazyLock::new(|| any_case(r"^(rgb|hsl)a?\([^()]*\)$"));
    static SHAPE: LazyLock<Regex> =
        LazyLock::new(|| any_case(r"^[a-z-]*gradient\(|\b(solid|dashed|dotted)\s+[#rh]"));
    if names.first().is_some_and(|name| NOT_COLOR.is_match(name)) {
        return false;
    }
    let named = || names.iter().any(names_color);
    let digits = text.strip_prefix('#').filter(|digits| {
        matches!(digits.len(), 3 | 4 | 6 | 8) && digits.bytes().all(|one| one.is_ascii_hexdigit())
    });
    if let Some(digits) = digits {
        let bytes = digits.as_bytes();
        let numbers = bytes.iter().all(u8::is_ascii_digit);
        let letters = bytes.iter().all(u8::is_ascii_alphabetic);
        let same = bytes[1..]
            .iter()
            .all(|one| one.eq_ignore_ascii_case(&bytes[0]));
        return named()
            || match digits.len() {
                6 => true,
                8 => !numbers,
                // `#add`, `#face` are words, `#1234` is a number; `#fff` and `#1a2` are neither
                _ if letters => same,
                many => many == 3,
            };
    }
    if FUNCTION.is_match(text) {
        return true;
    }
    if !text.is_empty() && text.bytes().all(|one| one.is_ascii_alphabetic()) {
        return named();
    }
    SHAPE.is_match(text)
}

/// Whether a text is an object's key, an index, or one side of a comparison.
fn is_key(node: Node) -> bool {
    node.parent().is_some_and(|parent| match parent.kind() {
        Kind::Property { .. } | Kind::Method { .. } => parent.first() == Some(node),
        Kind::Member { .. } | Kind::Case | Kind::Comparison => true,
        _ => false,
    })
}

/// The names a value stands under, the nearest first: its key or its variable, what it is an argument of, and the
/// names of the objects and lists around it.
fn names_of(node: Node<'_>) -> Vec<&str> {
    let mut names = Vec::new();
    let mut child = node;
    for at in node.around() {
        let first = at.first();
        let name = first.and_then(Node::name);
        match at.kind() {
            Kind::Property { .. } => names.extend(name),
            Kind::Default
            | Kind::Assignment
            | Kind::Declarator { .. }
            | Kind::ClassProperty
            | Kind::Attribute => {
                names.extend(name);
                break;
            }
            Kind::Call | Kind::New => {
                // `attr('fill', …)` and its like name what they set first
                let set = at.arguments().next().filter(|&set| set != child);
                if let Some(Kind::String(set)) = set.map(Node::kind) {
                    names.push(set);
                }
                names.extend(name);
                break;
            }
            Kind::Array
            | Kind::Object
            | Kind::Conditional
            | Kind::Logical
            | Kind::Unary { .. }
            | Kind::As
            | Kind::NonNull
            | Kind::Instantiation
            | Kind::Template
            | Kind::Container => {}
            _ => break,
        }
        child = at;
    }
    names.retain(|name| !name.is_empty());
    names
}

/// The functions of a script that set type in a size they are given: by name, the places of that argument, and the
/// sizes it has when none is given. A size handed on to such a function is one too.
fn size_parameters<'t>(
    program: Node<'t>,
    source: &str,
) -> (HashMap<&'t str, BTreeSet<usize>>, Vec<Node<'t>>) {
    let writes_size = {
        static WRITTEN: LazyLock<Regex> = LazyLock::new(|| any_case("font-size"));
        WRITTEN.is_match(source)
    };
    let mut calls: HashMap<&str, Vec<Node>> = HashMap::new();
    let mut sizes = Vec::new();
    let mut read = vec![false; program.count()];
    for node in program.walk() {
        match node.kind() {
            Kind::Call => {
                if let Some(name) = node.first().and_then(Node::name) {
                    calls.entry(name).or_default().push(node);
                }
            }
            Kind::Property { .. } if names_size(node.first().and_then(Node::name)) => {
                sizes.extend(node.last());
            }
            Kind::Template | Kind::Sum if writes_size && !read[node.id] => {
                let Some(text) = text_of(node, source, |piece| read[piece.id] = true) else {
                    continue;
                };
                let waits = |hole: &Node| waits_for_size(&text.text[..hole.start() - text.at]);
                sizes.extend(text.holes.iter().filter(|hole| waits(hole)));
            }
            _ => {}
        }
    }
    let mut found: HashMap<&str, BTreeSet<usize>> = HashMap::new();
    let mut defaults = Vec::new();
    while let Some(size) = sizes.pop() {
        let Some((name, place, parameter)) = parameter_of(size) else {
            continue;
        };
        if !found.entry(name).or_default().insert(place) {
            continue;
        }
        if parameter.kind() == Kind::Default {
            defaults.extend(parameter.last());
        }
        for call in calls.get(name).into_iter().flatten() {
            sizes.extend(call.arguments().nth(place));
        }
    }
    (found, defaults)
}

/// The parameter an expression is, if it is one: the function's name, the parameter's place, and itself.
fn parameter_of(given: Node<'_>) -> Option<(&str, usize, Node<'_>)> {
    let given = given.unwrapped();
    let Kind::Identifier(used) = given.kind() else {
        return None;
    };
    for at in given.around() {
        let own = match at.kind() {
            Kind::FunctionDeclaration(own) | Kind::FunctionExpression(own) => own,
            Kind::Arrow => None,
            _ => continue,
        };
        let parameters = at.children().find(|one| one.kind() == Kind::Parameters);
        let mut parameters = parameters.into_iter().flat_map(Node::children).enumerate();
        let named = |one: Node| one.first().and_then(Node::name) == Some(used);
        let Some((place, parameter)) = parameters.find(|(_, one)| named(*one)) else {
            continue;
        };
        // `this` is a parameter to Babel
        let this = at.children().any(|one| one.kind() == Kind::ThisParameter);
        let around = at.parent();
        let around = around.filter(|one| matches!(one.kind(), Kind::Declarator { .. }));
        let name = own.or_else(|| around?.first()?.name())?;
        return Some((name, place + usize::from(this), parameter));
    }
    None
}

/// Whether a text ends where a type size is to come: `font-size: `, `font-size="`.
fn waits_for_size(before: &str) -> bool {
    let before = before.trim_end_matches(|one| is_space(one) || one == HOLE);
    let before = before.strip_suffix(['"', '\'']).unwrap_or(before);
    let before = before.trim_end_matches(is_space);
    let Some(before) = before.strip_suffix(['=', ':']) else {
        return false;
    };
    let before = before.trim_end_matches(is_space);
    let from = before.len().saturating_sub("font-size".len());
    before
        .get(from..)
        .is_some_and(|end| end.eq_ignore_ascii_case("font-size"))
}
