//! Whether a value may be written: it must be one CSS value that cannot end its declaration, and fit its group.

use super::css::read_css;
use super::values::{ALL_FOLLOWED, Group, Value, group_of, is_color, refs_of, resolve};
use crate::errors::{Refusal, refuse_all};
use crate::js::number;
use crate::js::pattern::{any_case, pattern};
use crate::js::text::trim;
use regex::Regex;
use std::collections::{HashMap, HashSet};
use std::sync::LazyLock;

pub fn invalid(name: &str, message: String, reason: &'static str) -> Refusal {
    Refusal {
        reason: Some(reason),
        ..refuse_all("invalid_value", message, vec![name.into()])
    }
}

fn not_written(name: &str, value: &str, reason: &'static str, why: &str) -> Refusal {
    let message = format!("{name}: \"{value}\" is not written: {why}.");
    invalid(name, message, reason)
}

/// Checks that a name can be a CSS custom property.
pub fn check_name(name: &str) -> Result<(), Refusal> {
    static NAME: LazyLock<Regex> = LazyLock::new(|| any_case(r"^--[a-z0-9][\w-]*$"));
    if NAME.is_match(name) {
        return Ok(());
    }
    let why = "a name is -- and then letters, digits and hyphens";
    Err(not_written(name, name, "name", why))
}

/// Checks that a text is one value and nothing else, so that it changes its own declaration only.
pub fn check_text(name: &str, value: &str) -> Result<(), Refusal> {
    if trim(value).is_empty() {
        return Err(not_written(name, value, "empty", "it is empty"));
    }
    if value.contains(['\r', '\n']) || value.contains("/*") || value.contains("*/") {
        let why = "it holds a comment or a line end";
        return Err(not_written(name, value, "comment", why));
    }
    let read = read_css(&format!(":root{{--x:{value};--y:0}}"), name);
    let is_one = read.is_ok_and(|read| {
        let [first, _] = &*read.declarations else {
            return false;
        };
        read.root_blocks.len() == 1 && first.name == "--x" && first.value == trim(value)
    });
    if is_one {
        return Ok(());
    }
    let why = "it is not one CSS value";
    Err(not_written(name, value, "not_one_value", why))
}

fn is_bare_number(value: &str) -> bool {
    static BARE_NUMBER: LazyLock<Regex> = LazyLock::new(|| pattern(r"^[+-]?(\d+\.?\d*|\.\d+)$"));
    BARE_NUMBER.is_match(value)
}

/// Checks that what a value comes to fits its group. `before` is what it came to until now.
pub fn check_form(
    name: &str,
    group: Group,
    value: &str,
    resolved: &str,
    before: Option<&str>,
) -> Result<(), Refusal> {
    /// Type values that are numbers without a unit.
    static COUNTS: LazyLock<Regex> =
        LazyLock::new(|| pattern(r"(^|-)(weight|height|leading)(-|$)"));
    static SIZE: LazyLock<Regex> = LazyLock::new(|| {
        any_case(r"^[+-]?(\d|\.\d)|^[a-z-]+\(|^(auto|normal|none|inherit|[a-z]+-content)$")
    });
    // a value that already is something else than its name says (a shadow named a colour) may stay so
    if group == Group::Color && !is_color(resolved) && before.is_none_or(is_color) {
        return Err(not_written(
            name,
            value,
            "not_a_colour",
            "it is not a colour",
        ));
    }
    if matches!(group, Group::Other | Group::Color) {
        return Ok(());
    }
    let bare = is_bare_number(resolved) && number::read(resolved) != 0.0;
    // a project that writes this size as a bare number (paper millimetres) goes on doing so
    let usual = before.is_some_and(is_bare_number);
    if bare && !usual && !(group == Group::Type && COUNTS.is_match(name)) {
        let why = "it is a size without a unit";
        return Err(not_written(name, value, "no_unit", why));
    }
    if group != Group::Line && is_color(resolved) {
        let why = format!("it is a colour, and the value's group is {}", group.name());
        return Err(not_written(name, value, "a_colour", &why));
    }
    if matches!(group, Group::Space | Group::Radius) && !SIZE.is_match(resolved) {
        return Err(not_written(name, value, "not_a_size", "it is not a size"));
    }
    Ok(())
}

/// Checks a value against the values as they will be: its references lead somewhere and not back to itself.
pub fn check_references<'a>(
    values: &[Value<'a>],
    changed: &Value<'a>,
    theme: Option<&str>,
) -> Result<(), Refusal> {
    static REF: LazyLock<Regex> = LazyLock::new(|| pattern(r"var\(\s*(--[^\s,)]+)\s*([,)])"));
    let name = changed.name;
    let theme = theme.filter(|theme| !theme.is_empty());
    let by_name: HashMap<&str, &Value> = values.iter().map(|value| (value.name, value)).collect();
    let in_theme = |value: &Value<'a>| Some(value.themes.get(theme?)?.value);
    let written = match theme {
        Some(_) => in_theme(changed),
        None => changed.value,
    };
    let written = written.unwrap_or_default();
    for found in REF.captures_iter(written) {
        let (_, [to, next]) = found.extract();
        if next == ")" && !by_name.contains_key(to) {
            let message = format!("{name} would refer to {to}, which is not declared.");
            return Err(refuse_all("value_not_found", message, vec![to.into()]));
        }
    }
    let declared = |other: &str| {
        let value = by_name.get(other)?;
        in_theme(value).or(value.value)
    };
    let leads_back = || {
        let mut seen = HashSet::new();
        let mut refs = refs_of(written);
        while let Some(to) = refs.pop() {
            if seen.insert(to) {
                refs.extend(declared(to).map(refs_of).unwrap_or_default());
            }
        }
        seen.contains(name)
    };
    let mut left = ALL_FOLLOWED;
    // past a limit no text is left to tell a circle from a long way
    let circle = match resolve(written, &declared, &[name], &mut left) {
        Some(resolved) => {
            let mut refs = refs_of(&resolved).into_iter();
            refs.any(|to| declared(to).is_some())
        }
        None => leads_back(),
    };
    if circle {
        let why = "its references lead back to itself";
        return Err(not_written(name, written, "refers_to_itself", why));
    }
    Ok(())
}

/// Checks the group a new value is asked to be in against the one its name and form give it.
pub fn check_group(name: &str, group: &str, value: &str, resolved: &str) -> Result<(), Refusal> {
    let given = group_of(name, resolved).name();
    if given == group {
        return Ok(());
    }
    let why = format!(
        "by its name and form it belongs to the group {given}, not {group}; a name of that group has the group's word in it (--{group}-…)"
    );
    Err(not_written(name, value, "other_group", &why))
}
