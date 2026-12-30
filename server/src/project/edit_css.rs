//! Changes to a CSS text that leave every other character as it is.

use super::css::comments_of;
use super::values::ValueFile;
use crate::js::number::is_space;
use crate::js::text::trim;
use std::ops::Range;

#[derive(Clone, Debug, PartialEq)]
pub struct Edit {
    pub at: Range<usize>,
    pub text: String,
}

impl Edit {
    pub fn new(at: Range<usize>, text: impl Into<String>) -> Self {
        let text = text.into();
        Edit { at, text }
    }
}

/// Makes the edits, whatever their order; none may overlap.
pub fn apply_edits(text: &str, mut edits: Vec<Edit>) -> String {
    edits.sort_by_key(|edit| std::cmp::Reverse(edit.at.start));
    let mut now = text.to_owned();
    for edit in edits {
        now.replace_range(edit.at, &edit.text);
    }
    now
}

/// A text without the white space at its end.
pub fn trim_end(text: &str) -> &str {
    text.trim_end_matches(is_space)
}

/// The end of a line as this text has it.
pub fn line_end(text: &str) -> &'static str {
    if text.contains("\r\n") { "\r\n" } else { "\n" }
}

/// Where the line starts that this place is on.
pub fn line_start(text: &str, at: usize) -> usize {
    text[..at].rfind('\n').map_or(0, |before| before + 1)
}

/// Comments turned to spaces, so that what stands before them can be looked at by place.
fn blanked(text: &str) -> String {
    let mut blanked = text.to_owned();
    for comment in comments_of(text) {
        let spaces = text[comment.clone()].bytes();
        let spaces: String = spaces
            .map(|byte| if byte == b'\n' { '\n' } else { ' ' })
            .collect();
        blanked.replace_range(comment, &spaces);
    }
    blanked
}

/// Adds a declaration at the end of the file's last `:root` block, in the block's own form; a file without one gets a
/// block.
pub fn add_declaration(file: &ValueFile, name: &str, value: &str) -> String {
    let text = &*file.text;
    let declaration = format!("{name}: {value};");
    let eol = line_end(text);
    let Some(block) = file.sheet.root_blocks.last() else {
        let before = if trim(text).is_empty() {
            text.to_owned()
        } else {
            format!("{}{eol}{eol}", trim_end(text))
        };
        return format!("{before}:root {{{eol}  {declaration}{eol}}}{eol}");
    };
    let inside = &text[block.clone()];
    let written = trim_end(inside);
    let last = block.start + written.len();
    let is_one_line = !trim(inside).is_empty() && !inside.contains('\n');
    let mut own = file.sheet.declarations.iter();
    let own = own.rfind(|one| one.at.start >= block.start && one.at.end <= block.end);
    let added = if is_one_line {
        format!(" {declaration}")
    } else {
        let indent = own.map(|own| &text[line_start(text, own.at.start)..own.at.start]);
        let indent = indent.filter(|line| !line.is_empty() && trim(line).is_empty());
        let tail = if inside[written.len()..].contains('\n') {
            ""
        } else {
            eol
        };
        format!("{eol}{}{declaration}{tail}", indent.unwrap_or("  "))
    };
    let added = apply_edits(text, vec![Edit::new(last..last, added)]);
    // the last declaration of a block may stand without its `;`, also one whose value ends with a `}`
    let code = blanked(inside);
    let code = trim_end(&code);
    let at = block.start + code.len();
    let is_open = if code.ends_with('}') {
        own.is_some_and(|own| own.at.end >= at)
    } else {
        !code.is_empty() && !code.ends_with([';', '{'])
    };
    if is_open {
        apply_edits(&added, vec![Edit::new(at..at, ";")])
    } else {
        added
    }
}

/// What to take out to remove a declaration: its whole line when nothing else stands on it but its own comment.
pub fn removal(text: &str, at: &Range<usize>) -> Edit {
    let from = line_start(text, at.start);
    let newline = text[at.end..].find('\n');
    let to = newline.map_or(text.len(), |newline| at.end + newline + 1);
    if trim(&text[from..at.start]).is_empty() && is_own_comment(&text[at.end..to]) {
        return Edit::new(from..to, "");
    }
    // a space that parted it from what stands before goes with it
    let parted = text[..at.start].ends_with([' ', '\t']);
    Edit::new(at.start - usize::from(parted)..at.end, "")
}

/// Whether the rest of a line is nothing, or one comment.
fn is_own_comment(rest: &str) -> bool {
    let rest = trim(rest);
    let comment = rest
        .strip_prefix("/*")
        .and_then(|rest| rest.strip_suffix("*/"));
    rest.is_empty()
        || comment.is_some_and(|comment| {
            !comment.contains("*/") && !comment.contains(['\n', '\r', '\u{2028}', '\u{2029}'])
        })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn added(text: &str) -> String {
        let file = ValueFile::new("a.css".into(), text.into()).unwrap();
        add_declaration(&file, "--b", "2px")
    }

    #[test]
    fn a_declaration_is_added_in_the_blocks_own_form() {
        for (text, after) in [
            ("", ":root {\n  --b: 2px;\n}\n"),
            (
                "a { b: c }  \r\n",
                "a { b: c }\r\n\r\n:root {\r\n  --b: 2px;\r\n}\r\n",
            ),
            (
                "@import './a.css';\n",
                "@import './a.css';\n\n:root {\n  --b: 2px;\n}\n",
            ),
            (
                ":root {\r\n\t--a: 1px; /* x */\r\n}\r\n",
                ":root {\r\n\t--a: 1px; /* x */\r\n\t--b: 2px;\r\n}\r\n",
            ),
            (":root {}", ":root {\n  --b: 2px;\n}"),
            (":root { --a: 1px }", ":root { --a: 1px; --b: 2px; }"),
            (":root{--a:{x:1}}", ":root{--a:{x:1}; --b: 2px;}"),
            (
                ":root {\n  .x { --a: 1px }\n}",
                ":root {\n  .x { --a: 1px }\n  --b: 2px;\n}",
            ),
            (
                ":root {\n\t--a: 1px;\n}\n",
                ":root {\n\t--a: 1px;\n\t--b: 2px;\n}\n",
            ),
            (
                ":root {\n    --a: 'é' /* 한; */\n}\n:root[data-mode='dark'] {}\n",
                ":root {\n    --a: 'é'; /* 한; */\n    --b: 2px;\n}\n:root[data-mode='dark'] {}\n",
            ),
            (
                ":root {\n  /* none yet */\n}",
                ":root {\n  /* none yet */\n  --b: 2px;\n}",
            ),
        ] {
            assert_eq!(added(text), after);
        }
    }

    #[test]
    fn a_declaration_is_taken_out_with_its_line_when_it_stands_alone() {
        for (text, after) in [
            (
                ":root {\n  --a: 1px; /* own */\n  --b: 2px;\n}",
                ":root {\n  --b: 2px;\n}",
            ),
            (
                ":root {\n  --a: 1px; --b: 2px;\n}",
                ":root {\n  --b: 2px;\n}",
            ),
            (":root { --a: 1px; --b: 2px }", ":root { --b: 2px }"),
            (
                ":root {\n  --a: 1px; /* x */ /* y */\n}",
                ":root {\n  /* x */ /* y */\n}",
            ),
        ] {
            let file = ValueFile::new("a.css".into(), text.into()).unwrap();
            let edit = removal(text, &file.sheet.declarations[0].at);
            assert_eq!(apply_edits(text, vec![edit]), after);
        }
    }
}
