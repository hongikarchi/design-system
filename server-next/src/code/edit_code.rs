//! What a write needs of a project's own code (docs/SPEC.md, "Building a design system back from code"): where a use
//! stands in the file, and which stylesheets a page loads. Texts in, texts out: nothing is read or written here.

use super::code_files::{is_page, is_script};
use crate::js::number::is_space;
use crate::js::path::{folder_of, join};
use crate::js::pattern::{any_case, pattern};
use crate::project::edit_css::line_end;
use crate::project::layout::file_named;
use regex::Regex;
use std::ops::Range;
use std::sync::LazyLock;

/// How long a text is that stands at the start of another one, each space of it as any white space.
fn length_at(start: &str, text: &str) -> Option<usize> {
    let mut rest = start;
    for char in text.chars() {
        rest = if char == ' ' {
            let after = rest.trim_start_matches(is_space);
            (after.len() < rest.len()).then_some(after)?
        } else {
            rest.strip_prefix(char)?
        };
    }
    Some(start.len() - rest.len())
}

/// Where a use is in the file as it is, and whether it needs quotes to become a text; nothing when it is not there as
/// read. `text` is what was read there, `at` its place in the file as it is.
pub fn place_of(raw: &str, at: usize, file: &str, text: &str) -> Option<(Range<usize>, bool)> {
    static NUMBER: LazyLock<Regex> = LazyLock::new(|| pattern(r"^-?(\d+\.?\d*|\.\d+)"));
    let start = raw.get(at..)?;
    // the text read has its runs of white space made one
    if let Some(length) = length_at(start, text) {
        return Some((at..at + length, false));
    }
    // a bare number of a script's style object is a length in pixels: it becomes a string
    if !is_script(file) && !is_page(file) {
        return None;
    }
    let digits = NUMBER.find(start)?.as_str();
    (text.strip_suffix("px") == Some(digits)).then(|| (at..at + digits.len(), true))
}

/// The files a page loads by the stylesheets it links.
pub fn links_of(page: &str, text: &str) -> Vec<String> {
    static LINK: LazyLock<Regex> = LazyLock::new(|| any_case(r"<link\b[^>]*>"));
    static SHEET: LazyLock<Regex> = LazyLock::new(|| any_case(r#"\brel\s*=\s*["']?stylesheet"#));
    static HREF: LazyLock<Regex> = LazyLock::new(|| any_case(r#"\bhref\s*=\s*["']?([^"'\s>]+)"#));
    static ELSEWHERE: LazyLock<Regex> = LazyLock::new(|| any_case(r"^([a-z]+:)?\/\/"));
    let link = |tag: regex::Match| {
        let tag = Some(tag.as_str()).filter(|tag| SHEET.is_match(tag))?;
        let href = HREF.captures(tag)?.extract::<1>().1[0];
        let from = if href.starts_with('/') {
            "."
        } else {
            folder_of(page)
        };
        (!ELSEWHERE.is_match(href)).then(|| join(from, file_named(href)))
    };
    LINK.find_iter(text).filter_map(link).collect()
}

/// The address of a file of the project on a page of it.
fn address(page: &str, file: &str) -> String {
    let mut page = page.split('/').peekable();
    let mut file = file.split('/').peekable();
    while page.peek() == file.peek() && page.peek().is_some() {
        page.next();
        file.next();
    }
    let up = page.skip(1).map(|_| "..");
    up.chain(file).collect::<Vec<_>>().join("/")
}

/// The page with a link to the value file; nothing when it has no head. A diff by lines is kept where possible: inline
/// heads take the link right after the opening tag.
pub fn with_link(page: &str, text: &str, value_file: &str) -> Option<String> {
    static HEAD: LazyLock<Regex> =
        LazyLock::new(|| any_case(r#"<head(?:\s(?:[^>"']|"[^"]*"|'[^']*')*)?>"#));
    static END: LazyLock<Regex> = LazyLock::new(|| any_case(r"<\/head\s*>"));
    // the first of its line, as JavaScript tells one
    static FIRST: LazyLock<Regex> = LazyLock::new(|| {
        any_case(
            r#"(?:^|[\n\r\u2028\u2029])([ \t]*)<(?:link\b[^>]*\brel\s*=\s*["']?stylesheet|style\b)"#,
        )
    });
    let link = format!(
        "<link rel=\"stylesheet\" href=\"{}\">",
        address(page, value_file)
    );
    let start = HEAD.find(text)?.end();
    let end = END.find(&text[start..]);
    let end = end.map_or(text.len(), |end| start + end.start());
    let first = FIRST.captures(text).and_then(|first| first.get(1));
    let first = first.filter(|first| first.start() >= start && first.start() < end);
    let Some(first) = first else {
        return Some(format!("{}{link}{}", &text[..start], &text[start..]));
    };
    let (before, after) = text.split_at(first.start());
    let eol = line_end(text);
    Some(format!("{before}{}{link}{eol}{after}", first.as_str()))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_use_is_found_in_the_file_as_it_is() {
        let raw = "a { color: rgb(1,\n  2, 3) }";
        let read = place_of(raw, 11, "a.css", "rgb(1, 2, 3)");
        assert_eq!(read, Some((11..25, false)));
        assert_eq!(
            place_of("x = -4.5", 4, "a.js", "-4.5px"),
            Some((4..8, true))
        );
        for (raw, at, file, text) in [
            ("a: 4", 3, "a.css", "4px"),
            ("a: 45", 3, "a.js", "4px"),
            ("a: 한", 4, "a.js", "4px"),
            ("a: 4", 9, "a.js", "4px"),
        ] {
            assert_eq!(place_of(raw, at, file, text), None, "{raw}");
        }
    }

    #[test]
    fn a_page_loads_the_stylesheets_it_links() {
        let page = "<link rel=stylesheet href=../a.css?v=1><LINK HREF='/b.css' rel='stylesheet'>
            <link rel=icon href=c.css><link rel=stylesheet href=//x.org/d.css><link rel=\"stylesheet\">";
        assert_eq!(links_of("p/q/x.html", page), ["p/a.css", "b.css"]);
    }

    #[test]
    fn a_link_goes_before_the_first_stylesheet_of_the_head() {
        let link = |href: &str| format!("<link rel=\"stylesheet\" href=\"{href}\">");
        for (page, text, start, href, end) in [
            (
                "a.html",
                "<head>\r\n  <style>",
                "<head>\r\n  ",
                "s/t.css",
                "\r\n  <style>",
            ),
            (
                "s/a.html",
                "<head a='>'></head>\n<style>",
                "<head a='>'>",
                "t.css",
                "</head>\n<style>",
            ),
            (
                "p/q/a.html",
                "<header><head><link>",
                "<header><head>",
                "../../s/t.css",
                "<link>",
            ),
        ] {
            let after = format!("{start}{}{end}", link(href));
            assert_eq!(with_link(page, text, "s/t.css"), Some(after));
        }
        assert_eq!(with_link("a.html", "<header>", "s/t.css"), None);
    }
}
