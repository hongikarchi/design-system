use super::history::plain;
use crate::errors::Refusal;
use crate::js::pattern::pattern;
use crate::js::text::{length, trim};
use crate::project::css::split_selectors;
use crate::project::edit_css::{Edit, apply_edits, line_end, trim_end};
use crate::project::values::{Found, Value, ValueFile};
use regex::Regex;
use std::sync::LazyLock;

struct Rule<'a> {
    selector: &'a str,
    lines: Vec<String>,
}

/// The declarations of a value that hold: at the root and under each theme.
pub fn holding<'a>(value: &Value<'a>) -> Vec<Found<'a>> {
    let at_themes = value.at_themes.iter().filter_map(|(_, all)| all.last());
    value
        .at_root
        .last()
        .into_iter()
        .chain(at_themes)
        .copied()
        .collect()
}

/// Declarations as their files write them, by the selector they stand under.
fn rules_of<'t, 'a>(
    text_of: &dyn Fn(&str) -> &'t str,
    declarations: &[Found<'a>],
) -> (Vec<Rule<'a>>, Vec<String>) {
    static KEPT: LazyLock<Regex> = LazyLock::new(|| pattern(r"\/\*\s*prettier-ignore\s*\*\/\s*$"));
    let mut rules: Vec<Rule> = Vec::new();
    let mut left: Vec<String> = Vec::new();
    for (file, one) in declarations {
        let name = &one.name;
        if one.selector.starts_with('@') {
            if !left.contains(name) {
                left.push(name.clone());
            }
            continue;
        }
        let text = text_of(file);
        let at = rules
            .iter()
            .position(|rule| *rule.selector == *one.selector);
        let at = at.unwrap_or_else(|| {
            rules.push(Rule {
                selector: &one.selector,
                lines: Vec::new(),
            });
            rules.len() - 1
        });
        let lines = &mut rules[at].lines;
        // a number kept as written stays kept in the project
        if KEPT.is_match(&text[..one.at.start]) {
            lines.push("/* prettier-ignore */".into());
        }
        // a value put over several lines for a comment beside it stands on one again, where it fits
        let short = format!("{name}: {};", plain(&one.value));
        let own = &text[one.value_at.clone()];
        lines.push(if own.contains('\n') && length(&short) < 98 {
            short
        } else {
            format!("{name}: {own};")
        });
    }
    // the root first: a theme must come after what it changes
    rules.sort_by_key(|rule| rule.selector != ":root");
    (rules, left)
}

/// A value file's text with declarations of other files added: each after the project's last one under the same
/// selector, else in a rule of its own at the end. The second list names those declared under a condition, whose
/// conditional declaration is not brought. `text_of` gives the text of the file each stands in.
pub fn add_rules<'t>(
    file: &ValueFile,
    text_of: &dyn Fn(&str) -> &'t str,
    declarations: &[Found],
) -> Result<(String, Vec<String>), Refusal> {
    let (rules, left) = rules_of(text_of, declarations);
    let eol = line_end(&file.text);
    let mut text = file.text.clone();
    for Rule { selector, lines } in rules {
        let now = ValueFile::new(file.file.clone(), text)?;
        let line = |line: &String| format!("  {}", line.replace("\r\n", "\n").replace('\n', eol));
        let body = lines.iter().map(line).collect::<Vec<_>>().join(eol);
        let mut same = now.sheet.declarations.iter();
        let last = same.rfind(|one| *one.selector == *selector);
        let last = last.map(|one| one.at.end);
        let mut blocks = now.sheet.root_blocks.iter();
        let empty = blocks.find(|block| trim(&now.text[(*block).clone()]).is_empty());
        text = if let Some(end) = last.filter(|&end| now.text[..end].ends_with(';')) {
            // after what is said of the last one on its own line
            let at = end + said_after(&now.text[end..]);
            apply_edits(&now.text, vec![Edit::new(at..at, eol.to_owned() + &body)])
        } else if let Some(empty) = empty.filter(|_| selector == ":root") {
            let body = format!("{eol}{body}{eol}");
            apply_edits(&now.text, vec![Edit::new(empty.clone(), body)])
        } else {
            let before = if trim(&now.text).is_empty() {
                String::new()
            } else {
                format!("{}{eol}{eol}", trim_end(&now.text))
            };
            let selectors = split_selectors(selector).join(&format!(",{eol}"));
            format!("{before}{selectors} {{{eol}{body}{eol}}}{eol}")
        };
    }
    Ok((text, left))
}

/// How far a comment reaches that stands behind a declaration, alone on the rest of its line; else nothing.
fn said_after(text: &str) -> usize {
    let blank = [' ', '\t'];
    let comment = text.trim_start_matches(blank);
    let Some(said) = comment
        .strip_prefix("/*")
        .and_then(|said| said.split_once("*/"))
    else {
        return 0;
    };
    let rest = said.1.trim_start_matches(blank);
    let is_line = !said.0.contains(['\n', '\r', '\u{2028}', '\u{2029}']);
    if is_line && (rest.starts_with('\n') || rest.starts_with("\r\n")) {
        text.len() - said.1.len()
    } else {
        0
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::project::values::read_values;

    #[test]
    fn a_value_is_brought_as_its_file_writes_it() {
        let own = ":root {\n  --a: 1px; /* mine */\n}\n";
        let own = ValueFile::new("own.css".into(), own.into()).unwrap();
        let preset = ":root[data-theme='dark'],\n:root[data-mode='dark'] {\n  --b: 2px;\n}\n:root {\n  /* prettier-ignore */\n  --b: 0.30;\n  --c: var(\n    --b\n  ); /* why */\n}\n@media print {\n  :root {\n    --c: 1;\n  }\n}\n";
        let preset = [ValueFile::new("preset.css".into(), preset.into()).unwrap()];
        let values = read_values(&preset);
        let found: Vec<Found> = values.iter().flat_map(holding).collect();
        let (text, left) = add_rules(&own, &|_| &preset[0].text, &found).unwrap();
        assert_eq!(
            text,
            ":root {\n  --a: 1px; /* mine */\n  /* prettier-ignore */\n  --b: 0.30;\n  --c: var(--b);\n}\n\n:root[data-theme='dark'],\n:root[data-mode='dark'] {\n  --b: 2px;\n}\n"
        );
        assert_eq!(left, ["--c"]);
    }

    #[test]
    fn only_a_comment_alone_on_the_rest_of_the_line_belongs_to_a_declaration() {
        for (text, far) in [
            (" /* a */\n", 8),
            ("\t/**/  \r\n", 5),
            (" /* a */ --b: 1;\n", 0),
            (" /* a\n */\n", 0),
            (" /* a */", 0),
            ("\n", 0),
        ] {
            assert_eq!(said_after(text), far, "{text:?}");
        }
    }
}
