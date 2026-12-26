//! The declarations a script makes: in style objects, in the `style` of an element, and in the style attributes of the
//! HTML it writes as text.

use super::literals::HOLE;
use super::markup::{Piece, markup_of};
use super::script::{Kind, Node};
use super::script_text::{number_of, outcomes, text_of};
use super::styles::{Take, styles_of};
use crate::js::number;
use crate::js::pattern::pattern;
use regex::Regex;
use std::borrow::Cow;
use std::collections::HashMap;
use std::sync::LazyLock;

fn is_style_name(node: Option<Node>) -> bool {
    let name = node.and_then(Node::name);
    name.is_some_and(|name| name == "style" || name.ends_with("Style"))
}

fn css_name(key: &str) -> Cow<'_, str> {
    if key.starts_with("--") || !key.bytes().any(|one| one.is_ascii_uppercase()) {
        return key.into();
    }
    let mut name = String::with_capacity(key.len() + 4);
    for char in key.chars() {
        if char.is_ascii_uppercase() {
            name.push('-');
        }
        name.push(char.to_ascii_lowercase());
    }
    name.into()
}

fn script_name(key: &str) -> Cow<'_, str> {
    static JOINED: LazyLock<Regex> = LazyLock::new(|| pattern("-([a-z])"));
    JOINED.replace_all(key, |found: &regex::Captures| found[1].to_ascii_uppercase())
}

pub fn script_styles(program: Node, source: &str, take: &mut Take) {
    let objects = style_objects(program);
    // the pieces of joined texts, read with the whole and not again on their own
    let mut read = vec![false; program.count()];
    for node in program.walk() {
        match node.kind() {
            Kind::Object => {
                if !objects[node.id] {
                    continue;
                }
                for entry in node.children() {
                    if let Kind::Property { computed: false } = entry.kind()
                        && let Some(key) = entry.first().and_then(Node::name)
                        && !key.is_empty()
                        && let Some(value) = entry.last()
                    {
                        values(&css_name(key), value, source, take);
                    }
                }
            }
            Kind::Assignment => {
                let (Some(left), Some(right)) = (node.first(), node.last()) else {
                    continue;
                };
                let (Kind::Member { .. }, Some(key)) = (left.kind(), left.name()) else {
                    continue;
                };
                if key == "cssText" || key == "style" {
                    attribute(right, source, take);
                } else if left.first().and_then(Node::name) == Some("style") && !key.is_empty() {
                    values(&css_name(key), right, source, take);
                }
            }
            Kind::Attribute => {
                if node.first().and_then(Node::name) == Some("style")
                    && let Some(value) = node.children().nth(1)
                {
                    attribute(value, source, take);
                }
            }
            Kind::Call => {
                let mut given = node.arguments();
                let (Some(name), Some(value)) = (given.next(), given.next()) else {
                    continue;
                };
                let Kind::String(name) = name.kind() else {
                    continue;
                };
                match node.first().and_then(Node::name) {
                    Some("setAttribute") if name == "style" => attribute(value, source, take),
                    Some("setProperty") => values(&name.to_lowercase(), value, source, take),
                    _ => {}
                }
            }
            _ if read[node.id] => {}
            _ => written(node, source, &mut read, take),
        }
    }
}

/// The style attributes of the HTML a script writes as text.
fn written(node: Node, source: &str, read: &mut [bool], take: &mut Take) {
    static STYLE: LazyLock<Regex> = LazyLock::new(|| crate::js::pattern::any_case(r"style\s*="));
    let Some(text) = text_of(node, source, |piece| read[piece.id] = true) else {
        return;
    };
    if !STYLE.is_match(&text.text) {
        return;
    }
    markup_of(&text.text, |piece, inside, at| {
        if piece != Piece::Style {
            return;
        }
        let at = text.at + at;
        declarations(inside, at, take);
        for &hole in &text.holes {
            let before = hole.start().checked_sub(at);
            if let Some(before) = before.filter(|&before| before < inside.len()) {
                filled(hole, &inside[..before], source, take);
            }
        }
    });
}

/// Every literal an expression may come to, each as a value of the property.
fn values(property: &str, given: Node, source: &str, take: &mut Take) {
    let in_pixels = property == "font-size"
        || property.starts_with("margin")
        || property.starts_with("padding")
        || property.ends_with("gap");
    for node in outcomes(given) {
        if let Some(number) = number_of(node) {
            // a bare number is a length in pixels where the property takes one
            if in_pixels {
                take(property, &(number::text(number) + "px"), node.start());
            }
        } else if let Some(text) = text_of(node, source, |_| {}) {
            take(property, &text.text, text.at);
        }
    }
}

fn declarations(text: &str, at: usize, take: &mut Take) {
    styles_of(text, false, &mut |property, value, from| {
        take(property, value, at + from);
    });
}

/// An expression that is a style attribute's whole text.
fn attribute(node: Node, source: &str, take: &mut Take) {
    if let Some(text) = text_of(node.unwrapped(), source, |_| {}) {
        declarations(&text.text, text.at, take);
    }
}

/// What an expression puts into a style attribute, after the text before it: a value where a property waits for one
/// (`color: ${on ? 'red' : 'tan'}`), declarations anywhere else. Its numbers get their unit outside it.
fn filled(node: Node, before: &str, source: &str, take: &mut Take) {
    static WAITS: LazyLock<Regex> =
        LazyLock::new(|| pattern(&format!(r"^[\s{HOLE}]*([\w-]+)\s*:")));
    let last = before.rsplit(';').next().unwrap_or_default();
    let property = WAITS.captures(last).map(|found| found[1].to_lowercase());
    for one in outcomes(node) {
        if number_of(one).is_some() {
            continue;
        }
        match &property {
            Some(property) => values(property, one, source, take),
            None => attribute(one, source, take),
        }
    }
}

/// The style objects of a script: what `style` is given, followed to where the file declares it, and every object with
/// a key only style objects have.
fn style_objects(program: Node) -> Vec<bool> {
    /// Keys that only a style object has: an object with one is a style object wherever it stands. `color`, `padding`
    /// or `gap` alone are not such keys, since a chart's or a model's settings have them too.
    static ONLY_STYLE: LazyLock<Regex> = LazyLock::new(|| {
        pattern(
            r"^(font(Size|Family|Weight|Style)|lineHeight|letterSpacing|text(Align|Decoration|Transform|Overflow)|background(Color|Image|Size)?|border(Top|Right|Bottom|Left|Radius|Color|Width|Style)\w*|boxShadow|alignItems|justifyContent|flexDirection|flexWrap|gridTemplate\w*|whiteSpace|zIndex|(margin|padding)(Top|Right|Bottom|Left|Inline|Block)\w*|(max|min)(Width|Height)|pointerEvents|userSelect|boxSizing)$",
        )
    });
    let mut declared: HashMap<&str, Vec<Node>> = HashMap::new();
    let mut given = Vec::new();
    let mut found = vec![false; program.count()];
    for node in program.walk() {
        match node.kind() {
            Kind::Declarator { set: true } => {
                if let Some(name) = node.first().and_then(Node::name) {
                    declared.entry(name).or_default().extend(node.last());
                }
                if node.type_of().is_some_and(names_style_type) {
                    given.extend(node.last());
                }
            }
            Kind::As if node.last().is_some_and(names_style_type) => given.extend(node.first()),
            Kind::Attribute if is_style_name(node.first()) => {
                let value = node.children().nth(1);
                let value = value.filter(|value| value.kind() == Kind::Container);
                given.extend(value.and_then(Node::first));
            }
            Kind::Property { computed: false } if is_style_name(node.first()) => {
                given.extend(node.last());
            }
            Kind::Call if node.first().and_then(Node::name) == Some("assign") => {
                let mut rest = node.arguments();
                if rest.next().and_then(Node::name) == Some("style") {
                    given.extend(rest);
                }
            }
            Kind::Object => {
                found[node.id] = node.children().any(|entry| {
                    let key = match entry.kind() {
                        Kind::Property { computed: false } | Kind::Method { computed: false } => {
                            entry.first().and_then(Node::name)
                        }
                        _ => None,
                    };
                    key.is_some_and(|key| ONLY_STYLE.is_match(&script_name(key)))
                });
            }
            _ => {}
        }
    }

    let mut seen = vec![false; program.count()];
    while let Some(node) = given.pop().map(Node::unwrapped) {
        if std::mem::replace(&mut seen[node.id], true) {
            continue;
        }
        match node.kind() {
            Kind::Object => {
                found[node.id] = true;
                for entry in node.children() {
                    if entry.kind() == Kind::Spread {
                        given.extend(entry.first());
                    } else {
                        // styles gathered by name: `{ card: { … }, title: { … } }`
                        given.extend(value_of(entry).filter(|one| one.kind() == Kind::Object));
                    }
                }
            }
            Kind::Identifier(name) => given.extend(declared.get(name).into_iter().flatten()),
            Kind::Member { .. } => {
                let name = node.name();
                let object = node.first().and_then(Node::name).unwrap_or_default();
                for &object in declared.get(object).into_iter().flatten() {
                    let object = object.unwrapped();
                    if object.kind() != Kind::Object {
                        continue;
                    }
                    let named =
                        |entry: &Node| name.is_none() || entry.first().and_then(Node::name) == name;
                    given.extend(object.children().filter(named).filter_map(value_of));
                }
            }
            Kind::Conditional => given.extend(node.children().skip(1)),
            Kind::Logical | Kind::Array => given.extend(node.children()),
            _ => {}
        }
    }
    found
}

/// The value of an object's entry.
fn value_of(entry: Node<'_>) -> Option<Node<'_>> {
    entry
        .last()
        .filter(|_| matches!(entry.kind(), Kind::Property { .. }))
}

fn names_style_type(r#type: Node) -> bool {
    r#type
        .walk()
        .any(|node| node.kind() == Kind::Identifier("CSSProperties"))
}
