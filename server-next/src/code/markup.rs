//! Finds what a page says about looks: its <style> elements, its style attributes, the attributes of SVG and old HTML
//! that give a colour or a size, and its scripts. It reads tags only and forgives what browsers do.

use crate::js::number::{self, is_space};
use crate::js::pattern::{any_case, pattern};
use crate::js::text::trim;
use regex::Regex;
use std::borrow::Cow;
use std::sync::LazyLock;

#[derive(PartialEq)]
pub enum Piece<'t> {
    /// A <style> element.
    Sheet,
    /// A style attribute.
    Style,
    /// An attribute whose whole value is a CSS value, with the property it stands for. In a drawing with units of its
    /// own (`scaled`) a bare number is no number of pixels.
    Attribute { property: &'t str, scaled: bool },
    /// A script, with its `type`, empty without one.
    Script { r#type: String },
}

/// The property an attribute stands for.
fn property_of(attribute: &str) -> Option<&'static str> {
    Some(match attribute {
        "fill" => "fill",
        "stroke" => "stroke",
        "color" => "color",
        "bgcolor" => "background-color",
        "stop-color" => "stop-color",
        "flood-color" => "flood-color",
        "lighting-color" => "lighting-color",
        "font-size" => "font-size",
        _ => return None,
    })
}

/// A character reference blanked to the one character it may be, so that the rest stays at its place.
fn plain(text: &str) -> Cow<'_, str> {
    static REFERENCE: LazyLock<Regex> = LazyLock::new(|| pattern("&(quot|apos|#39|#34|amp);"));
    REFERENCE.replace_all(text, |found: &regex::Captures| {
        let char = match &found[1] {
            "quot" | "#34" => '"',
            "amp" => '&',
            _ => '\'',
        };
        format!("{char:<0$}", found[0].len())
    })
}

/// Where a text stands in another, in any case.
fn find_any_case(text: &str, mark: &str) -> Option<usize> {
    let mut windows = text.as_bytes().windows(mark.len());
    windows.position(|one| one.eq_ignore_ascii_case(mark.as_bytes()))
}

/// Gives each piece of a page to `take`, with its text and where that starts in the page.
pub fn markup_of(text: &str, mut take: impl FnMut(Piece, &str, usize)) {
    static ATTRIBUTE: LazyLock<Regex> = LazyLock::new(|| {
        pattern(r#"([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?"#)
    });
    let mut scaled = false;
    let mut at = 0;
    while let Some(found) = text[at..].find('<') {
        at += found;
        let inside = &text[at + 1..];
        if inside.starts_with("!--") {
            let from = at + 4;
            at = text[from..]
                .find("-->")
                .map_or(text.len(), |close| from + close + 3);
            continue;
        }
        if !inside.starts_with(|one: char| one.is_ascii_alphabetic()) {
            let closes = inside.get(..4);
            if closes.is_some_and(|one| one.eq_ignore_ascii_case("/svg")) {
                scaled = false;
            }
            at += 1;
            continue;
        }
        let tag = inside
            .find(|one| is_space(one) || "/>\"'<".contains(one))
            .map_or(inside, |many| &inside[..many]);
        let from = at + 1 + tag.len();
        let tag = tag.to_ascii_lowercase();
        let end = after_tag(text, from);
        let mut r#type = String::new();
        if tag == "svg" {
            scaled = has_own_units(&text[from..end]);
        }
        for found in ATTRIBUTE.captures_iter(&text[from..end]) {
            let Some(value) = found.get(2).or(found.get(3)).or(found.get(4)) else {
                continue;
            };
            let place = from + value.start();
            let name = found[1].to_ascii_lowercase();
            if name == "type" {
                r#type = value.as_str().to_lowercase();
            } else if name == "style" {
                take(Piece::Style, &plain(value.as_str()), place);
            } else if let Some(property) = property_of(&name) {
                let piece = Piece::Attribute { property, scaled };
                take(piece, value.as_str(), place);
            }
        }
        at = end;
        let piece = match &*tag {
            "style" => Piece::Sheet,
            "script" => Piece::Script { r#type },
            _ => continue,
        };
        let close = find_any_case(&text[end..], &format!("</{tag}"));
        at = close.map_or(text.len(), |close| end + close);
        take(piece, &text[end..at], end);
    }
}

/// Whether an <svg> counts in other units than pixels: its `viewBox` is not as wide as its `width` says, or, with no
/// width in pixels, is not of a screen's size (a drawing in metres or millimetres).
fn has_own_units(attributes: &str) -> bool {
    static BOX: LazyLock<Regex> = LazyLock::new(|| any_case(r#"\sviewBox\s*=\s*["']([^"']*)"#));
    static WIDTH: LazyLock<Regex> = LazyLock::new(|| any_case(r#"\swidth\s*=\s*["']([^"']*)"#));
    static PIXELS: LazyLock<Regex> = LazyLock::new(|| pattern(r"^\s*([\d.]+)(px)?\s*$"));
    static BETWEEN: LazyLock<Regex> = LazyLock::new(|| pattern(r"[\s,]+"));
    let given = |name: &Regex| {
        let found = name.captures(attributes);
        found.map_or("", |found| found.extract::<1>().1[0])
    };
    let wide = BETWEEN.split(trim(given(&BOX))).nth(2);
    let wide = wide.map_or(f64::NAN, number::read);
    if wide == 0.0 || wide.is_nan() {
        return false;
    }
    match PIXELS.captures(given(&WIDTH)) {
        Some(width) => (number::read(&width[1]) / wide - 1.0).abs() > 0.01,
        None => wide < 100.0 || wide > 4000.0,
    }
}

/// After the `>` that ends a tag; quotes hide one.
fn after_tag(text: &str, from: usize) -> usize {
    let bytes = text.as_bytes();
    let mut at = from;
    while at < bytes.len() {
        match bytes[at] {
            b'>' => return at + 1,
            quote @ (b'"' | b'\'') => {
                let mut before = text[from..at].chars().rev().take(8);
                if before.find(|&one| !is_space(one)) == Some('=') {
                    let close = text[at + 1..].find(quote as char);
                    let Some(close) = close else {
                        return text.len();
                    };
                    at += 1 + close;
                }
            }
            _ => {}
        }
        at += 1;
    }
    text.len()
}
