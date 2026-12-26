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

/// Where a place of `without_packed(text)` lies in `text`.
pub fn raw_place(text: &str) -> impl Fn(usize) -> usize + use<> {
    let cuts = packed_cuts(text);
    move |at| {
        let mut shift = 0;
        for cut in &cuts {
            if cut.start - shift <= at {
                shift += cut.len();
            }
        }
        at + shift
    }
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

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn what_a_data_address_holds_is_taken_out_and_nothing_else() {
        for (text, left) in [
            (
                r#"<img src="data:image/png;base64,iVBOR/+=" alt="a">"#,
                r#"<img src="data:image/png;base64," alt="a">"#,
            ),
            (
                "a{b:url(data:font/woff2;charset=utf-8;base64,d09G)}\nc{}",
                "a{b:url(data:font/woff2;charset=utf-8;base64,)}\nc{}",
            ),
            (
                r##"url("data:image/svg+xml;utf8,<svg fill='#fff'/>") red"##,
                r#"url("data:image/svg+xml;utf8,") red"#,
            ),
            (
                "url(data:image/svg+xml,%3Csvg%20fill=%23fff%3E) red",
                "url(data:image/svg+xml,) red",
            ),
            (
                r#"x = "<i s=\"data:image/svg+xml,<b/>\" t>"; y"#,
                r#"x = "<i s=\"data:image/svg+xml,\" t>"; y"#,
            ),
            (
                r#"const a = {data:b,c:1}; "metadata: x, y""#,
                r#"const a = {data:b,c:1}; "metadata: x, y""#,
            ),
        ] {
            assert_eq!(without_packed(text.into()), left);
            // what stands behind the address is found again
            let place = raw_place(text);
            let last = left.len() - 1;
            assert_eq!(text[place(last)..], left[last..]);
            assert_eq!(place(0), 0);
        }
    }
}
