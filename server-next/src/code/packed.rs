//! Pictures and fonts packed into a page or a stylesheet as `data:` addresses: megabytes that say nothing about its
//! colours and sizes, or, in an SVG, a picture's own.

use crate::js::number::is_space;
use crate::js::pattern::any_case;
use regex::Regex;
use std::ops::Range;
use std::sync::LazyLock;

/// The text without what its `data:` addresses hold. The addresses stay, empty, and so does every line.
pub fn without_packed(text: String) -> String {
    let cuts = packed_cuts(&text);
    if cuts.is_empty() {
        return text;
    }
    let mut out = String::new();
    let mut kept = 0;
    for cut in cuts {
        out += &text[kept..cut.start];
        kept = cut.end;
    }
    out + &text[kept..]
}

/// The spans `without_packed` takes out, in order.
fn packed_cuts(text: &str) -> Vec<Range<usize>> {
    static HEADER: LazyLock<Regex> =
        LazyLock::new(|| any_case(r"data:(?:[\w.+-]+\/[\w.+-]+)?(?:;[\w.+-]+(?:=[\w.+-]+)?)*,"));
    let mut cuts = Vec::new();
    let mut next = 0;
    while let Some(header) = HEADER.find_at(text, next) {
        let from = header.end();
        let before = &text.as_bytes()[..header.start()];
        let rest = &text[from..];
        let packed = |inside: fn(char) -> bool| {
            rest.find(|one| !inside(one))
                .map_or(text.len(), |many| from + many)
        };
        let end = match before {
            _ if header.as_str().to_ascii_lowercase().ends_with(";base64,") => {
                packed(|one| one.is_ascii_alphanumeric() || "_+/=%-".contains(one))
            }
            [.., b'\\', quote @ (b'"' | b'\'' | b'`')] => from + closing(rest, *quote, true),
            [.., quote @ (b'"' | b'\'' | b'`')] => from + closing(rest, *quote, false),
            // an address without quotes ends where one in `url()` or in an attribute does
            [.., b'(' | b'='] => packed(|one| !is_space(one) && !"\"'`()<>".contains(one)),
            _ => from,
        };
        if end > from {
            cuts.push(from..end);
        }
        next = end;
    }
    cuts
}

/// Where the quote that opened an address closes it, or its line ends. `escaped`: it stands as `\"` in a script's text.
fn closing(text: &str, quote: u8, escaped: bool) -> usize {
    let bytes = text.as_bytes();
    let mut at = 0;
    while at < bytes.len() {
        match bytes[at] {
            b'\n' | b'\r' => return at,
            b'\\' if escaped && bytes.get(at + 1) == Some(&quote) => return at,
            b'\\' => at += 1,
            one if one == quote => return at,
            _ => {}
        }
        at += 1;
    }
    text.len()
}
