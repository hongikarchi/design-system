//! A CSS colour as Figma holds one: red, green, blue and opacity, each a whole number of 255.

use crate::code::literals::{colors_of, hex};
use crate::js::number;
use crate::js::pattern::{any_case, pattern};
use crate::js::text::trim;
use regex::Regex;
use std::f64::consts::PI;
use std::sync::LazyLock;

/// Red, green and blue from 0 to 255 and the opacity from 0 to 1, not rounded.
type Color = [f64; 4];

/// `#rrggbb`, or `#rrggbbaa` when it is not opaque; nothing for a text that is no colour, or one that only a browser can
/// work out (`currentcolor`, `lab()`, a mix in another space than sRGB).
pub fn hex_of(css: &str) -> Option<String> {
    let [r, g, b, a] = read(trim(css))?;
    let alpha = hex(a * 255.0);
    let alpha = if alpha == "ff" { "" } else { &alpha };
    Some(format!("#{}{alpha}", [r, g, b].map(hex).concat()))
}

fn read(css: &str) -> Option<Color> {
    static OPACITY: LazyLock<Regex> =
        LazyLock::new(|| any_case(r"^[a-z]+\(.*[,/]\s*([\d.]+)(%?)\s*\)$"));
    static CALLED: LazyLock<Regex> = LazyLock::new(|| pattern(r"^([\w-]+)\(([\s\S]*)\)$"));
    if css.eq_ignore_ascii_case("transparent") {
        return Some([0.0; 4]);
    }
    if let [literal] = &*colors_of("color", css)
        && literal.at == 0
        && literal.text.chars().count() == css.chars().count()
    {
        let n = |at: usize| {
            literal
                .key
                .get(at..at + 2)
                .map(|two| u8::from_str_radix(two, 16))
        };
        let n = |at: usize| n(at).and_then(Result::ok).map(f64::from);
        // the opacity as it is written, where it is: a mix goes on working with it before anything is rounded
        let alpha = match (n(7), OPACITY.captures(css)) {
            (None, _) => 1.0,
            (Some(alpha), Some(said)) if alpha < 255.0 => {
                number::read(&said[1]) / if said[2].is_empty() { 1.0 } else { 100.0 }
            }
            (Some(alpha), _) => alpha / 255.0,
        };
        return Some([n(1)?, n(3)?, n(5)?, alpha]);
    }
    let called = CALLED.captures(css)?;
    match &*called[1].to_ascii_lowercase() {
        "color-mix" => mix(&called[2]),
        name @ ("oklab" | "oklch") => ok(name, &called[2]),
        _ => None,
    }
}

/// `in srgb, <colour> <share>, <colour> <share>`, as CSS mixes: by opacity, and with shares that do not fill the whole
/// making the result more transparent.
fn mix(inside: &str) -> Option<Color> {
    // the pieces of a list, split at the commas outside brackets
    static PIECE: LazyLock<Regex> =
        LazyLock::new(|| pattern(r"(?:\([^()]*(?:\([^()]*\)[^()]*)*\)|[^,(])+"));
    static SPACE: LazyLock<Regex> = LazyLock::new(|| any_case(r"^in\s+srgb$"));
    static SHARE: LazyLock<Regex> = LazyLock::new(|| pattern(r"(?:^|\s)([\d.]+)%(?:\s|$)"));
    let pieces: Vec<&str> = PIECE
        .find_iter(inside)
        .map(|one| trim(one.as_str()))
        .collect();
    let [space, one, other] = *pieces else {
        return None;
    };
    if !SPACE.is_match(space) {
        return None;
    }
    let part = |one: &str| match SHARE.captures(one) {
        None => (read(one), None),
        Some(share) => {
            let color = SHARE.replace(one, "");
            (read(trim(&color)), Some(number::read(&share[1]) / 100.0))
        }
    };
    let ((one, p), (other, q)) = (part(one), part(other));
    let (one, other) = (one?, other?);
    let p = p.unwrap_or(q.map_or(0.5, |q| 1.0 - q));
    let q = q.unwrap_or(1.0 - p);
    let sum = p + q;
    if sum == 0.0 || sum.is_nan() {
        return None;
    }
    let (p, q) = (p / sum, q / sum);
    let alpha = one[3] * p + other[3] * q;
    let channel = |at: usize| {
        if alpha == 0.0 {
            return 0.0;
        }
        (one[at] * one[3] * p + other[at] * other[3] * q) / alpha
    };
    Some([channel(0), channel(1), channel(2), alpha * sum.min(1.0)])
}

/// `oklab()` and `oklch()`: the matrices of CSS Color 4. A colour outside sRGB takes the nearest channel values.
#[allow(clippy::excessive_precision)]
fn ok(name: &str, inside: &str) -> Option<Color> {
    static BETWEEN: LazyLock<Regex> = LazyLock::new(|| pattern(r"\s*\/\s*|\s+"));
    static NUMBER: LazyLock<Regex> =
        LazyLock::new(|| pattern(r"^([+-]?(?:\d+\.?\d*|\.\d+))(%|deg)?$"));
    let given: Option<Vec<(f64, bool)>> = BETWEEN
        .split(trim(inside))
        .map(|one| {
            let read = NUMBER.captures(one)?;
            let is_share = read.get(2).is_some_and(|unit| unit.as_str() == "%");
            Some((number::read(&read[1]), is_share))
        })
        .collect();
    let given = given?;
    if !matches!(given.len(), 3 | 4) {
        return None;
    }
    let value = |at: usize, whole: f64| match given[at] {
        (n, true) => n / 100.0 * whole,
        (n, false) => n,
    };
    let light = value(0, 1.0);
    let (mut a, mut b) = (value(1, 0.4), value(2, 0.4));
    if name == "oklch" {
        let turn = given[2].0 * PI / 180.0;
        (a, b) = (a * turn.cos(), a * turn.sin());
    }
    let l = (light + 0.3963377774 * a + 0.2158037573 * b).powi(3);
    let m = (light - 0.1055613458 * a - 0.0638541728 * b).powi(3);
    let s = (light - 0.0894841775 * a - 1.291485548 * b).powi(3);
    let gamma = |x: f64| {
        255.0
            * if x <= 0.0031308 {
                12.92 * x
            } else {
                1.055 * x.powf(1.0 / 2.4) - 0.055
            }
    };
    Some([
        gamma(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
        gamma(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
        gamma(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
        if given.len() == 4 {
            value(3, 1.0).min(1.0)
        } else {
            1.0
        },
    ])
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_colour_is_the_one_a_browser_shows() {
        for (css, hex) in [
            ("#FFF", Some("#ffffff")),
            ("rebeccapurple", Some("#663399")),
            ("transparent", Some("#00000000")),
            ("hsl(120deg 100% 25%)", Some("#008000")),
            // as Edge 159 gives them, rounded
            ("oklch(62.8% 0.2577 29.23)", Some("#ff0000")),
            ("oklab(100% 0 0 / 0.5)", Some("#ffffff80")),
            ("color-mix(in srgb, red, blue)", Some("#800080")),
            ("color-mix(in srgb, #ff0000 25%, #0000ff)", Some("#4000bf")),
            (
                "color-mix(in srgb, rgb(255 0 0 / 50%) 50%, #0000ff)",
                Some("#5500aabf"),
            ),
            ("color-mix(in srgb, #fff 20%, #fff 20%)", Some("#ffffff66")),
            ("color-mix(in oklch, red, blue)", None),
            ("16px", None),
            ("none", None),
        ] {
            assert_eq!(hex_of(css).as_deref(), hex, "{css}");
        }
    }
}
