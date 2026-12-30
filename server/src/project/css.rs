//! Reads the custom properties of a CSS file. It reads only what it needs of CSS: blocks, their selectors, declarations,
//! @import, comments, strings and brackets.

use crate::errors::{Refusal, unreadable};
use crate::js::number::is_space;
use crate::js::pattern::{any_case, pattern};
use crate::js::text::trim;
use regex::Regex;
use std::collections::HashMap;
use std::ops::Range;
use std::sync::{Arc, LazyLock};

pub struct Declaration {
    /// With its `--`.
    pub name: String,
    /// As written, comments left out and a value over several lines put on one.
    pub value: String,
    /// Where the value stands in the text: from its first character to after its last, comments around it left out.
    pub value_at: Range<usize>,
    /// Where the whole declaration stands, its `;` included.
    pub at: Range<usize>,
    /// Counted from 1.
    pub line: usize,
    /// The selector and the conditions around it, as one text: `:root`, `[data-mode='dark']`,
    /// `@media (min-width: 600px) :root`.
    pub selector: Arc<str>,
    /// Whether that is the root itself, under no condition.
    pub is_root: bool,
}

pub struct Import {
    pub path: String,
    pub line: usize,
}

#[derive(Default)]
pub struct Sheet {
    pub declarations: Vec<Declaration>,
    pub imports: Vec<Import>,
    /// The content of each `:root` block.
    pub root_blocks: Vec<Range<usize>>,
}

/// A block the reader is in, with what the blocks around it come to.
struct Block {
    prelude: String,
    start: usize,
    selector: Arc<str>,
    is_root: bool,
}

/// Every run of white space with a line's end in it is one space, and none stands at the ends.
fn one_line(text: &str) -> String {
    let mut line = String::with_capacity(text.len());
    let mut rest = trim(text);
    while let Some(at) = rest.find(is_space) {
        let end = rest[at..]
            .find(|c| !is_space(c))
            .map_or(rest.len(), |many| at + many);
        line += &rest[..at];
        line += if rest[at..end].contains(['\r', '\n']) {
            " "
        } else {
            &rest[at..end]
        };
        rest = &rest[end..];
    }
    line + rest
}

/// Where the comments of a piece of CSS stand.
pub fn comments_of(text: &str) -> Vec<Range<usize>> {
    let mut comments = Vec::new();
    let mut at = 0;
    while let Some(found) = text[at..].find(['"', '\'', '/']) {
        at += found;
        let rest = &text[at..];
        let comment = rest
            .starts_with("/*")
            .then(|| rest[2..].find("*/"))
            .flatten();
        if let Some(end) = comment {
            comments.push(at..at + end + 4);
            at += end + 4;
        } else if rest.starts_with('/') {
            at += 1;
        } else {
            // a string that is not closed on its line is none
            at = string_end(text.as_bytes(), at).unwrap_or(at + 1);
        }
    }
    comments
}

/// A piece of CSS with its comments taken out.
pub fn without_comments(text: &str) -> String {
    let mut out = String::with_capacity(text.len());
    let mut from = 0;
    for comment in comments_of(text) {
        out += &text[from..comment.start];
        from = comment.end;
    }
    out + &text[from..]
}

/// Where the string that starts here ends, or nothing when its line does before it.
fn string_end(bytes: &[u8], start: usize) -> Option<usize> {
    let mut at = start + 1;
    while at < bytes.len() {
        match bytes[at] {
            b'\\' => at += 1,
            b'\n' => return None,
            byte if byte == bytes[start] => return Some(at + 1),
            _ => {}
        }
        at += 1;
    }
    None
}

/// The selectors of a list, split at the commas outside brackets and strings.
pub fn split_selectors(list: &str) -> Vec<&str> {
    static SELECTOR: LazyLock<Regex> =
        LazyLock::new(|| pattern(r#"(?:\([^)]*\)|\[[^\]]*\]|"[^"]*"|'[^']*'|[^,])+"#));
    SELECTOR
        .find_iter(list)
        .map(|one| trim(one.as_str()))
        .collect()
}

/// Whether what stands before a bracket is the start of a custom property, whose value may hold `{}`.
fn is_property(before: &str) -> bool {
    static PROPERTY: LazyLock<Regex> = LazyLock::new(|| pattern(r"^\s*--[\w-]+\s*:"));
    before.contains("--") && PROPERTY.is_match(&without_comments(before))
}

/// Reads a CSS text; `file` names it in an error.
pub fn read_css(text: &str, file: &str) -> Result<Sheet, Refusal> {
    let ends = text.bytes().enumerate().filter(|(_, byte)| *byte == b'\n');
    let mut reader = Reader {
        text,
        bytes: text.as_bytes(),
        file,
        lines: ends.map(|(at, _)| at + 1).collect(),
        open: Vec::new(),
        comments: HashMap::new(),
        sheet: Sheet::default(),
    };
    reader.all()?;
    Ok(reader.sheet)
}

struct Reader<'a> {
    text: &'a str,
    bytes: &'a [u8],
    file: &'a str,
    /// Where each line but the first starts.
    lines: Vec<usize>,
    open: Vec<Block>,
    /// Where each comment passed so far starts, and where it ends.
    comments: HashMap<usize, usize>,
    sheet: Sheet,
}

impl Reader<'_> {
    fn line(&self, at: usize) -> usize {
        self.lines.partition_point(|start| *start <= at) + 1
    }

    fn fault(&self, at: usize, what: &str) -> Refusal {
        let place = format!("{}:{}", self.file, self.line(at));
        unreadable(place, format!("cannot be read: {what}."))
    }

    /// Where a comment or a string that starts here ends, or nothing when neither starts here.
    fn pass(&mut self, at: usize) -> Result<Option<usize>, Refusal> {
        match self.bytes[at] {
            b'/' if self.bytes.get(at + 1) == Some(&b'*') => {
                let end = self.text[at + 2..].find("*/");
                let end = end.ok_or_else(|| self.fault(at, "a comment that is not closed"))?;
                self.comments.insert(at, at + end + 4);
                Ok(Some(at + end + 4))
            }
            b'"' | b'\'' => string_end(self.bytes, at)
                .ok_or_else(|| self.fault(at, "a string that is not closed"))
                .map(Some),
            _ => Ok(None),
        }
    }

    fn all(&mut self) -> Result<(), Refusal> {
        let (mut from, mut at) = (0, 0);
        while at < self.bytes.len() {
            if let Some(past) = self.pass(at)? {
                at = past;
                continue;
            }
            match self.bytes[at] {
                b'\\' => at += 2,
                b'(' | b'[' => at = self.bracket(from, at)?,
                b'{' if is_property(&self.text[from..at]) => at = self.bracket(from, at)?,
                b';' => {
                    self.statement(from, at, at + 1);
                    at += 1;
                    from = at;
                }
                b'{' => {
                    let prelude = &self.text[from..at];
                    let prelude = prelude.strip_prefix('\u{feff}').unwrap_or(prelude);
                    at += 1;
                    self.enter(one_line(&without_comments(prelude)), at);
                    from = at;
                }
                b'}' => {
                    if self.open.is_empty() {
                        return Err(self.fault(at, "a \"}\" that opens nowhere"));
                    }
                    self.statement(from, at, at);
                    if let Some(block) = self.open.pop().filter(|block| block.is_root) {
                        self.sheet.root_blocks.push(block.start..at);
                    }
                    at += 1;
                    from = at;
                }
                _ => at += 1,
            }
        }
        if let Some(block) = self.open.last() {
            return Err(self.fault(block.start, "a \"{\" that is not closed"));
        }
        self.statement(from, self.bytes.len(), self.bytes.len());
        Ok(())
    }

    fn enter(&mut self, prelude: String, start: usize) {
        // at-rules that only group: what is inside applies as if it stood outside
        static PLAIN: LazyLock<Regex> = LazyLock::new(|| any_case(r"^@(layer)\b"));
        self.open.push(Block {
            prelude,
            start,
            selector: "".into(),
            is_root: false,
        });
        let around = self.open.iter().map(|block| block.prelude.as_str());
        let around: Vec<&str> = around.filter(|prelude| !PLAIN.is_match(prelude)).collect();
        let selector = around.join(" ");
        let is_root = around.len() == 1
            && !selector.starts_with('@')
            && split_selectors(&selector).contains(&":root");
        if let Some(block) = self.open.last_mut() {
            (block.selector, block.is_root) = (selector.into(), is_root);
        }
    }

    /// After the bracket that starts here. One inside a statement is passed over whole: a `;` in it ends nothing.
    fn bracket(&mut self, from: usize, start: usize) -> Result<usize, Refusal> {
        let closer = |byte: u8| match byte {
            b'(' => Some(b')'),
            b'[' => Some(b']'),
            b'{' => Some(b'}'),
            _ => None,
        };
        let not_closed = format!("a \"{}\" that is not closed", self.bytes[start] as char);
        // an unquoted address may hold quotes, stars and slashes that mean nothing
        let named = &self.bytes[from..start];
        let address = self.bytes[start] == b'('
            && named.len() >= 3
            && named[named.len() - 3..].eq_ignore_ascii_case(b"url")
            && !self.text[start + 1..]
                .trim_start_matches(is_space)
                .starts_with(['"', '\'']);
        let mut closers: Vec<u8> = closer(self.bytes[start]).into_iter().collect();
        let mut at = start + 1;
        while let Some(&last) = closers.last() {
            let Some(&byte) = self.bytes.get(at) else {
                return Err(self.fault(start, &not_closed));
            };
            if !address && let Some(end) = self.pass(at)? {
                at = end;
                continue;
            }
            if byte == b'\\' {
                at += 1;
            } else if byte == last {
                closers.pop();
            } else if !address {
                match closer(byte) {
                    Some(closer) => closers.push(closer),
                    None if b")]}".contains(&byte) => return Err(self.fault(start, &not_closed)),
                    None => {}
                }
            }
            at += 1;
        }
        Ok(at)
    }

    /// One statement without a block, a declaration or an at-rule; `end` is after its `;`.
    fn statement(&mut self, from: usize, to: usize, end: usize) {
        static IMPORT: LazyLock<Regex> = LazyLock::new(|| {
            any_case(r#"^@import\s+(?:url\(\s*)?(?:"([^"]+)"|'([^']+)'|([^'")\s;]+))"#)
        });
        static NAMED: LazyLock<Regex> =
            LazyLock::new(|| pattern(r"^(--(?:[\w-]|[^\x00-\x7f]|\\.)+)(?:\s|\/\*[\s\S]*?\*\/)*:"));
        let mut start = from;
        loop {
            start = to - self.text[start..to].trim_start_matches(is_space).len();
            match self.comments.get(&start) {
                Some(end) => start = *end,
                None => break,
            }
        }
        let piece = &self.text[start..to];
        if piece.starts_with('@') {
            if let Some(imported) = IMPORT.captures(piece) {
                let path = (1..4).find_map(|at| imported.get(at));
                self.sheet.imports.push(Import {
                    path: path.map(|path| path.as_str().into()).unwrap_or_default(),
                    line: self.line(start),
                });
            }
            return;
        }
        let Some(block) = self.open.last() else {
            return;
        };
        if !piece.starts_with("--") {
            return;
        }
        let Some(named) = NAMED.captures(piece) else {
            return;
        };
        let mut value = String::new();
        let mut at = start + named[0].len();
        // from the first to the last character that is neither a space nor in a comment
        let mut value_at = None;
        let empty = at..at;
        while let Some(char) = self.text[at..to].chars().next() {
            if let Some(past) = self.comments.get(&at) {
                at = *past;
                continue;
            }
            value.push(char);
            let next = at + char.len_utf8();
            if !is_space(char) {
                value_at.get_or_insert(at..next).end = next;
            }
            at = next;
        }
        self.sheet.declarations.push(Declaration {
            name: named[1].into(),
            value: one_line(&value),
            value_at: value_at.unwrap_or(empty),
            at: start..end,
            line: self.line(start),
            selector: block.selector.clone(),
            is_root: block.is_root,
        });
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn declarations(text: &str) -> Vec<Declaration> {
        read_css(text, "a.css").unwrap().declarations
    }

    #[test]
    fn a_value_is_told_without_the_comments_and_line_ends_around_it() {
        let text = "\u{feff}:root {\r\n  /* a; b } */\r\n  --a: /* x */ 1px /* y */ ; --b:2px\r\n}\r\n.x{color:red}";
        let found = declarations(text);
        for one in &found {
            assert_eq!(text[one.value_at.clone()], one.value);
        }
        let found = found.iter().map(|one| (&*one.name, &*one.value, one.line));
        assert!(found.eq([("--a", "1px", 3), ("--b", "2px", 3)]));
    }

    #[test]
    fn strings_addresses_and_brackets_hide_what_would_end_a_value() {
        let found = declarations(
            r#":root { --f: 'a;b}', "c\"d"; --u: url(data:x;y/*z); --j: { a: b; }; --e: ; --l: a,
                b; }"#,
        );
        let found = found.iter().map(|one| &*one.value);
        assert!(found.eq([
            r#"'a;b}', "c\"d""#,
            "url(data:x;y/*z)",
            "{ a: b; }",
            "",
            "a, b"
        ]));
    }

    #[test]
    fn the_root_is_told_from_themes_and_conditions() {
        let found = declarations(
            ":root, :host { --a: 1 }
            @layer base { :root { --a: 2 } }
            @media (min-width: 600px) { :root { --a: 3 } }
            :root[data-theme='dark'] .page { --a: 4 }",
        );
        let found = found
            .iter()
            .map(|one| (&*one.value, one.is_root, &*one.selector));
        assert!(found.eq([
            ("1", true, ":root, :host"),
            ("2", true, ":root"),
            ("3", false, "@media (min-width: 600px) :root"),
            ("4", false, ":root[data-theme='dark'] .page"),
        ]));
    }

    #[test]
    fn the_imports_are_listed_whatever_their_form() {
        let text = "@import './a.css';\n@import url(\"b.css\") screen;\n@import url(c.css);";
        let found = read_css(text, "x.css").unwrap().imports;
        let found = found.iter().map(|one| (&*one.path, one.line));
        assert!(found.eq([("./a.css", 1), ("b.css", 2), ("c.css", 3)]));
    }

    #[test]
    fn what_cannot_be_read_is_told_with_its_line() {
        for (text, line) in [
            (":root {\n --a: 1px;\n", 1),
            (":root {}\n}", 2),
            (":root {\n --a: \"x;\n}", 2),
            ("/* never\nclosed", 1),
            (":root {\n --a: calc(1px;\n}", 2),
        ] {
            let error = read_css(text, "a.css").err().unwrap();
            assert_eq!(error.code, "unreadable_file", "{text}");
            assert!(
                error.message.starts_with(&format!("a.css:{line} ")),
                "{}",
                error.message
            );
        }
    }
}
