use super::bring_values::add_rules;
use super::history::{key, plain};
use crate::errors::Refusal;
use crate::js::pattern::pattern;
use crate::js::text::trim;
use crate::project::css::{Declaration, read_css, without_comments};
use crate::project::edit_css::{Edit, apply_edits};
use crate::project::values::{Found, ValueFile};
use regex::Regex;
use std::collections::HashMap;
use std::sync::LazyLock;

/// What a value file says besides its values: equal for two files that differ in values only.
fn beside_values(text: &str, declarations: &[Declaration]) -> String {
    static SPACE: LazyLock<Regex> = LazyLock::new(|| pattern(r"\s+"));
    static EMPTY: LazyLock<Regex> = LazyLock::new(|| pattern(r"[^{};]*\{\s*;?\s*\}"));
    let edits = declarations.iter().map(|one| Edit::new(one.at.clone(), ""));
    let rest = without_comments(&apply_edits(text, edits.collect()));
    let mut rest = SPACE.replace_all(&rest, " ").into_owned();
    loop {
        let next = EMPTY.replace_all(&rest, "").into_owned();
        if next == rest {
            return trim(&rest).to_owned();
        }
        rest = next;
    }
}

/// A value of the project that stays though the preset changed it too, with what the preset has now.
pub struct KeptValue {
    pub name: String,
    pub mine: String,
    pub preset: String,
}

pub struct Merged {
    pub text: String,
    pub kept: Vec<KeptValue>,
}

/// The preset's new text of a value file with the values the project gave another content put back in, or nothing when
/// the project changed more of the file than values. `elsewhere` says whether a value the project added came from the
/// preset, which now declares it itself.
pub fn merge_values(
    file: &str,
    base: &str,
    mine: &str,
    next: &str,
    elsewhere: impl Fn(&Declaration) -> bool,
) -> Result<Option<Merged>, Refusal> {
    static COMMENT: LazyLock<Regex> = LazyLock::new(|| pattern(r"\/\*[\s\S]*?\*\/"));
    static IMPORT: LazyLock<Regex> = LazyLock::new(|| pattern(r"@import[^;]*;"));
    // the import of a look `update_look` brought, which the preset has now itself
    let mut without = mine.to_owned();
    for line in IMPORT.find_iter(mine).map(|line| line.as_str()) {
        if !base.contains(line) && next.contains(line) {
            without = without.replacen(line, "", 1);
        }
    }
    let mine = &*without;
    // a deleted declaration can take its old comment with it; a new comment belongs to the project
    if COMMENT
        .find_iter(mine)
        .any(|one| !base.contains(one.as_str()))
    {
        return Ok(None);
    }
    let was = read_css(base, file)?.declarations;
    let own = read_css(mine, file)?.declarations;
    if beside_values(base, &was) != beside_values(mine, &own) {
        return Ok(None);
    }
    let was: HashMap<String, String> = was
        .iter()
        .map(|one| (key(one), plain(&one.value)))
        .collect();
    let now = read_css(next, file)?.declarations;
    let now: HashMap<String, &Declaration> = now.iter().map(|one| (key(one), one)).collect();
    let mut edits: HashMap<String, Edit> = HashMap::new();
    let mut added: Vec<(String, Found)> = Vec::new();
    let mut kept = Vec::new();
    for one in &own {
        let key = key(one);
        let value = plain(&one.value);
        let before = was.get(&key);
        if before == Some(&value) || before.is_none() && elsewhere(one) {
            continue;
        }
        let Some(there) = now.get(&key) else {
            match added.iter_mut().find(|(other, _)| *other == key) {
                Some((_, found)) => *found = (file, one),
                None => added.push((key, (file, one))),
            }
            continue;
        };
        let theirs = plain(&there.value);
        if theirs == value {
            continue;
        }
        let edit = Edit::new(there.value_at.clone(), &mine[one.value_at.clone()]);
        edits.insert(key, edit);
        if Some(&theirs) != before {
            kept.push(KeptValue {
                name: one.name.clone(),
                mine: one.value.clone(),
                preset: there.value.clone(),
            });
        }
    }
    let text = apply_edits(next, edits.into_values().collect());
    let target = ValueFile::new(file.into(), text)?;
    let added: Vec<Found> = added.into_iter().map(|(_, found)| found).collect();
    let (text, left) = add_rules(&target, &|_| mine, &added)?;
    Ok(left.is_empty().then_some(Merged { text, kept }))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn merged(base: &str, mine: &str, next: &str) -> Option<(String, Vec<String>)> {
        let merged = merge_values("a.css", base, mine, next, |_| false).unwrap()?;
        let kept = merged.kept.into_iter();
        let kept = kept.map(|one| format!("{} {} {}", one.name, one.mine, one.preset));
        Some((merged.text, kept.collect()))
    }

    #[test]
    fn what_the_project_gave_another_content_goes_into_the_new_text() {
        let base = ":root {\n  --a: 1px;\n  --b: 2px;\n}\n";
        let mine = ":root {\n  --a: 1px;\n  --b: 9px;\n  --own: 3px;\n}\n";
        let next = "/* new */\n:root {\n  --a: 5px;\n  --b: 2px;\n  --c: 4px;\n}\n";
        let text = "/* new */\n:root {\n  --a: 5px;\n  --b: 9px;\n  --c: 4px;\n  --own: 3px;\n}\n";
        assert_eq!(merged(base, mine, next), Some((text.into(), vec![])));
    }

    #[test]
    fn a_value_both_changed_is_named() {
        let of = |value: &str| format!(":root {{\n  --a: {value};\n}}\n");
        let (text, kept) = merged(&of("1px"), &of("2px"), &of("3px")).unwrap();
        assert_eq!(text, of("2px"));
        assert_eq!(kept, ["--a 2px 3px"]);
    }

    #[test]
    fn a_file_changed_in_more_than_its_values_is_not_merged() {
        let base = ":root {\n  --a: 1px;\n}\n";
        assert!(merged(base, &format!("{base}body {{ color: red; }}\n"), base).is_none());
        assert!(merged(base, &format!("/* mine */\n{base}"), base).is_none());
        assert!(merged(base, &format!("{base}.dark {{\n  --a: 2px;\n}}\n"), base).is_some());
    }
}
