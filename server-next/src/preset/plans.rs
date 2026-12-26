//! What `create_design_system` writes (docs/SPEC.md, "Presets").

use crate::errors::{Refusal, refuse};
use crate::js::pattern::pattern;
use crate::project::files::{Kind, kind_of, read_text};
use crate::project::layout::{Layout, ProjectLayout, WEB_MIRROR, WEB_PLACES, WEB_VALUES};
use crate::write::writes::{Change, Note, Plan};
use regex::Regex;
use std::sync::LazyLock;

const EMPTY_VALUES: &str = "/* The values of the project. A value is added under :root; tokens.ts holds the same values for code. */
:root {
}
";
const EMPTY_MIRROR: &str =
    "// The same values as tokens.css, for code that needs them as numbers or strings.
export const tokens = {} as const;

export type Tokens = typeof tokens;
";

/// What the program writes nowhere but a person should: outside the places of a design system.
fn to_do(root: &str, what: &str) -> Result<Option<Note>, Refusal> {
    // `^` of a line, as JavaScript tells one
    static NOT_SET: LazyLock<Regex> =
        LazyLock::new(|| pattern(r"(?:^|[\n\r\u2028\u2029])Design system: not set\b"));
    let file = "docs/DESIGN.md";
    let text = read_text(root, file)?.unwrap_or_default();
    Ok(NOT_SET.is_match(&text).then(|| Note {
        code: "design_doc",
        message: format!("{file} still says \"Design system: not set\": {what}."),
        list: vec![file.into()],
    }))
}

/// The web template's places with no values in them yet, ready for `create_value` and `create_part`.
pub fn plan_empty(project: &ProjectLayout) -> Result<Plan, Refusal> {
    if project.design_system {
        let message = "The project has a design system already.";
        return Err(refuse("has_design_system", message).then(&["create_part"]));
    }
    let root = &project.root;
    let change = |path: &str, after: &str, read: Option<String>| Change {
        path: path.into(),
        after: Some(after.into()),
        read: Some(read.unwrap_or_default().into()),
    };
    let values = read_text(root, WEB_VALUES)?;
    let mut changes = vec![change(WEB_VALUES, EMPTY_VALUES, values)];
    let mirror = read_text(root, WEB_MIRROR)?;
    let is_ours = |text: &String| text.starts_with("// Design system: not set");
    if mirror.as_ref().is_none_or(is_ours) && kind_of(root, "tsconfig.json")? == Some(Kind::File) {
        changes.push(change(WEB_MIRROR, EMPTY_MIRROR, mirror));
    }
    let mut notes = Vec::new();
    if project.layout == Layout::Web {
        notes.push(Note {
            code: "placeholders_go",
            message: "The web template's placeholder values go; what uses them shows without them until values of the same names are added.".into(),
            list: vec![WEB_VALUES.into()],
        });
    }
    notes.extend(to_do(root, "say there that the project has its own")?);
    Ok(Plan {
        changes,
        places: WEB_PLACES.iter().map(|(_, at)| (*at).into()).collect(),
        notes,
        ..Plan::default()
    })
}
