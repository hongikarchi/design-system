//! Pictures and fonts packed into a page or a stylesheet as `data:` addresses: megabytes that say nothing about its
//! colours and sizes, or, in an SVG, a picture's own.
//!
//! A script has to stay one without them. So an address ends before anything that may end the string it stands in: taking
//! out too little leaves a bit of a picture, too much leaves a script nobody can read.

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
        let end = match before {
            _ if header.as_str().to_ascii_lowercase().ends_with(";base64,") => rest
                .find(|one: char| !one.is_ascii_alphanumeric() && !"_+/=%-".contains(one))
                .unwrap_or(rest.len()),
            [.., b'\\', quote @ (b'"' | b'\'' | b'`')] => closing(rest, *quote, true),
            [.., quote @ (b'"' | b'\'' | b'`')] => closing(rest, *quote, false),
            [.., b'(' | b'='] => bare(rest),
            _ => 0,
        };
        let end = from + end;
        if end > from {
            cuts.push(from..end);
        }
        next = end;
    }
    cuts
}

/// Where an address in quotes ends: where its quote closes it, its line ends, or something else ends it before: a
/// template, its code, or a string that the quote stands in (`'<img src="data:…,' + svg + '">'`), which any other quote
/// may be that is not one of a picture's attributes. `escaped`: the quote stands as `\"` in a script's text.
fn closing(text: &str, quote: u8, escaped: bool) -> usize {
    let bytes = text.as_bytes();
    let mut at = 0;
    while at < bytes.len() {
        match (bytes[at], bytes.get(at + 1)) {
            (b'\n' | b'\r' | b'`', _) | (b'$', Some(b'{')) => return at,
            // a string that goes on in the next line does so by this one
            (b'\\', Some(b'\n' | b'\r')) => return at,
            (b'\\', Some(&next)) if escaped && next == quote => return at,
            (b'\\', _) => at += 1,
            (one, _) if one == quote => return at,
            (b'"' | b'\'', _) => match value(&bytes[..at], &bytes[at..]) {
                Some(many) => at += many,
                None => return at,
            },
            _ => {}
        }
        at += 1;
    }
    text.len()
}

/// How far on the quote lies that closes the one a text starts with, when the two hold the value of an attribute inside
/// a picture, whose signs may be written as `%20`. After a script's string comes none of what such a value starts with.
fn value(before: &[u8], text: &[u8]) -> Option<usize> {
    let inside = &text[1..];
    let end = inside.iter().position(|one| b"\"'`\\$\r\n".contains(one))?;
    let starts = match inside[..end] {
        [] => true,
        [b'.', next, ..] => next.is_ascii_digit(),
        [one, ..] => one.is_ascii_alphanumeric() || b"_#%-".contains(&one),
    };
    let given = before.ends_with(b"=") || before.ends_with(b"%3D") || before.ends_with(b"%3d");
    let closes = inside[end] == text[0] && starts;
    let after = inside.get(end + 1);
    (given && closes && after.is_some_and(|one| b" \t\r\n/>?%".contains(one))).then_some(end + 1)
}

/// Where an address without quotes ends: where one in `url()` or in an attribute does, and where a template's code begins.
fn bare(text: &str) -> usize {
    let ends = |one: char| is_space(one) || "\"'`()<>".contains(one);
    let mut left = text.char_indices().peekable();
    while let Some((at, one)) = left.next() {
        let next = left.peek().map(|&(_, next)| next);
        if ends(one) || (one == '$' && next == Some('{')) {
            return at;
        }
        if one == '\\' {
            if next.is_none_or(ends) {
                return at;
            }
            left.next();
        }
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
                "a = `data:image/svg+xml,%3csvg%20width='.5'%20fill%3D'none'%3e%3c/svg%3e`;",
                "a = `data:image/svg+xml,`;",
            ),
            (
                "url(data:image/svg+xml,%3Csvg%20fill=%23fff%3E) red",
                "url(data:image/svg+xml,) red",
            ),
            (
                r#"x = "<i s=\"data:image/svg+xml,<b/>\" t>"; y"#,
                r#"x = "<i s=\"data:image/svg+xml,\" t>"; y"#,
            ),
            // a script stays one: code in a template, and a string that ends before the address's quote closes
            (
                r#"a = `data:text/javascript,${encode(`f("https://x.example", b);`)}`;"#,
                r#"a = `data:text/javascript,${encode(`f("https://x.example", b);`)}`;"#,
            ),
            (
                "a = `url(data:image/svg+xml,%3Csvg${encode(`<svg>`)})`;",
                "a = `url(data:image/svg+xml,${encode(`<svg>`)})`;",
            ),
            (
                r#"a = `<img src="data:image/svg+xml,%3Csvg${encode(`<svg a="b">`)}">`;"#,
                r#"a = `<img src="data:image/svg+xml,${encode(`<svg a="b">`)}">`;"#,
            ),
            (
                "a = `<img\n src=\"data:image/svg+xml,%3Csvg` + encode(\"a\") + `\">`;",
                "a = `<img\n src=\"data:image/svg+xml,` + encode(\"a\") + `\">`;",
            ),
            (
                r#"a = '<img src="data:image/svg+xml,%3Csvg' + encode("a") + '">';"#,
                r#"a = '<img src="data:image/svg+xml,' + encode("a") + '">';"#,
            ),
            (
                "a = \"url('data:image/svg+xml,\" +\n  encode(svg) +\n  \"')\";",
                "a = \"url('data:image/svg+xml,\" +\n  encode(svg) +\n  \"')\";",
            ),
            (
                r#"a = ['url("data:,%3Ca")', 'url("data:,%3Cb' + encode("c") + '")'];"#,
                r#"a = ['url("data:,")', 'url("data:,' + encode("c") + '")'];"#,
            ),
            (
                "a = \"data:image/svg+xml,<svg>\\\r\n</svg>\";",
                "a = \"data:image/svg+xml,\\\r\n</svg>\";",
            ),
            (
                r#"a = "<img src=data:image/svg+xml,%3Csvg\">";"#,
                r#"a = "<img src=data:image/svg+xml,\">";"#,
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
