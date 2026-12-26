//! `get_figma_variables` (docs/SPEC.md, "Figma"): a project's values in the form Figma's variables take.

use super::colors::hex_of;
use crate::js::number;
use crate::js::pattern::pattern;
use crate::js::text::trim;
use crate::project::values::{Group, Value};
use regex::Regex;
use serde::Serialize;
use std::collections::HashSet;
use std::sync::LazyLock;

#[derive(Serialize)]
pub struct Collection {
    name: Group,
    variables: Vec<Variable>,
}

#[derive(Serialize)]
struct Variable {
    name: String,
    #[serde(flatten)]
    value: Typed,
    /// The variable it points at, when it is a reference.
    #[serde(skip_serializing_if = "Option::is_none")]
    alias: Option<String>,
}

#[derive(Serialize)]
#[serde(tag = "type", content = "value", rename_all = "UPPERCASE")]
enum Typed {
    Color(String),
    Float(f64),
    String(String),
}

/// `--color-ink-2` is `color/ink/2`.
fn figma_name(css: &str) -> String {
    css.strip_prefix("--").unwrap_or(css).replace('-', "/")
}

/// What a value comes to, as Figma types it.
fn typed(resolved: &str) -> Typed {
    static LENGTH: LazyLock<Regex> =
        LazyLock::new(|| pattern(r"^([+-]?(?:\d+\.?\d*|\.\d+))(px|rem)?$"));
    // a list of font families, or one family in quotes
    static FAMILIES: LazyLock<Regex> = LazyLock::new(|| {
        pattern(
            r#"^(?:"[^"]*"|'[^']*')$|^(?:"[^"]*"|'[^']*'|[\w -]+)(?:\s*,\s*(?:"[^"]*"|'[^']*'|[\w -]+))+$"#,
        )
    });
    if let Some(color) = hex_of(resolved) {
        return Typed::Color(color);
    }
    if let Some(length) = LENGTH.captures(resolved) {
        // a number in Figma has no unit: it is pixels, and a rem is 16 of them unless a page says otherwise
        let is_rem = length.get(2).is_some_and(|unit| unit.as_str() == "rem");
        return Typed::Float(number::read(&length[1]) * if is_rem { 16.0 } else { 1.0 });
    }
    if FAMILIES.is_match(resolved) {
        // a text in Figma is set in one family: the first of the list is the one a browser takes when it has it
        let first = trim(resolved.split(',').next().unwrap_or_default());
        let first = first.strip_prefix(['"', '\'']).unwrap_or(first);
        return Typed::String(first.strip_suffix(['"', '\'']).unwrap_or(first).into());
    }
    Typed::String(resolved.into())
}

/// The values of `:root`, one collection per group that has any.
pub fn figma_variables(values: &[Value]) -> Vec<Collection> {
    static REF: LazyLock<Regex> = LazyLock::new(|| pattern(r"^var\(\s*(--[^\s,)]+)\s*\)$"));
    let at_root = || values.iter().filter(|one| one.value.is_some());
    let names: HashSet<&str> = at_root().map(|one| one.name).collect();
    let alias = |one: &Value| {
        let to = REF.captures(one.value?)?.extract::<1>().1[0];
        names.contains(to).then(|| figma_name(to))
    };
    let of_group = |name: Group| Collection {
        name,
        variables: at_root()
            .filter(|one| one.group == name)
            .map(|one| Variable {
                name: figma_name(one.name),
                value: typed(one.resolved.as_deref().unwrap_or_default()),
                alias: alias(one),
            })
            .collect(),
    };
    let all = Group::ALL.into_iter().map(of_group);
    all.filter(|collection| !collection.variables.is_empty())
        .collect()
}
