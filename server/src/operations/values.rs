//! The changes of a project's values.

use crate::errors::{Refusal, refuse, refuse_all};
use crate::js::text::trim;
use crate::project::edit_css::{Edit, add_declaration, apply_edits, removal};
use crate::project::files::read_text;
use crate::project::layout::{Layout, ProjectLayout, WEB_MIRROR, WEB_VALUES, detect_layout};
use crate::project::mirror::{MirrorChange, change_mirror};
use crate::project::parts::read_parts;
use crate::project::uses::uses_of;
use crate::project::value_form::{
    check_form, check_group, check_name, check_references, check_text, invalid,
};
use crate::project::values::{
    Found, Value, ValueFile, changed_with, read_value_files, read_values,
};
use crate::write::writes::{Also, Change, Note, Plan};
use serde_json::Value as Json;
use std::collections::{HashMap, HashSet};

/// What a project's values and their files are, for a write.
fn read_for_write(root: &str) -> Result<(ProjectLayout, Vec<ValueFile>), Refusal> {
    let layout = detect_layout(root)?;
    layout.need_design_system()?;
    let files = read_value_files(&layout)?;
    Ok((layout, files))
}

/// The value files with some of them replaced.
fn replaced<'a>(
    files: &'a [ValueFile],
    changed: &'a [ValueFile],
) -> impl Iterator<Item = &'a ValueFile> + Clone {
    files.iter().map(|file| {
        let now = changed.iter().find(|one| one.file == file.file);
        now.unwrap_or(file)
    })
}

/// The changes of the value files and of the mirror. The mirror holds what a value comes to at the root.
fn plan(
    layout: &ProjectLayout,
    files: &[ValueFile],
    changed: Vec<(String, String)>,
    mirrored: &[MirrorChange],
) -> Result<Plan, Refusal> {
    let change = |(path, after): (String, String)| {
        let read = files.iter().find(|one| one.file == path);
        Change {
            after: Some(after.into()),
            read: read.map(|one| one.text.clone().into()),
            path,
        }
    };
    let mut changes: Vec<Change> = changed.into_iter().map(change).collect();
    let mut notes = Vec::new();
    if let Some(mirror) = read_text(&layout.root, WEB_MIRROR)?
        && let Some((after, left)) = change_mirror(&mirror, mirrored)
    {
        if after != mirror {
            changes.push(Change {
                path: WEB_MIRROR.into(),
                after: Some(after.into()),
                read: Some(mirror.into()),
            });
        }
        notes.extend(css_only(left));
    }
    Ok(Plan {
        changes,
        places: layout.places(),
        notes,
        ..Plan::default()
    })
}

/// The names the mirror has no place for.
pub fn css_only(left: Vec<String>) -> Option<Note> {
    let names = left.join(", ");
    (!left.is_empty()).then(|| Note {
        code: "css_only",
        message: format!("No place in {WEB_MIRROR}, so written into the CSS only: {names}."),
        list: left,
    })
}

/// The value file a new value goes into ("Where a new value goes").
pub fn value_file_for(
    layout: &ProjectLayout,
    asked: Option<&str>,
    what_goes: &str,
) -> Result<String, Refusal> {
    let mut choices = match layout.layout {
        Layout::Mapped => layout.value_files.clone(),
        _ => vec![WEB_VALUES.into()],
    };
    if choices.is_empty() {
        let message = "The project's map names no CSS file under `tokens`.";
        return Err(refuse("no_layout", message));
    }
    let place = match asked {
        Some(asked) => choices.iter().position(|one| one == asked),
        None => (choices.len() == 1).then_some(0),
    };
    if let Some(at) = place {
        return Ok(choices.swap_remove(at));
    }
    let named = choices.join(", ");
    let message = format!("Say with `file` which value file {what_goes} into: {named}.");
    Err(refuse_all("file_required", message, choices))
}

fn no_value(name: &str) -> Refusal {
    let message = format!("The project has no value {name}.");
    refuse_all("value_not_found", message, vec![name.into()])
}

/// The change of `create_value`.
pub fn creation(root: &str, input: &Json) -> Result<Plan, Refusal> {
    let given = |key: &str| input[key].as_str();
    let text = |key: &str| given(key).unwrap_or_default();
    let (name, value) = (text("name"), text("value"));
    let (layout, files) = read_for_write(root)?;
    check_name(name)?;
    check_text(name, value)?;
    if read_values(&files).iter().any(|one| one.name == name) {
        let message = format!("The project already has {name}.");
        return Err(refuse_all("value_exists", message, vec![name.into()]));
    }
    let file = value_file_for(&layout, given("file"), "it goes")?;
    let file = files.iter().find(|one| one.file == file);
    let file = file.expect("it is one of the value files");
    let after = add_declaration(file, name, trim(value));
    let changed = [ValueFile::new(file.file.clone(), after)?];
    let after = read_values(replaced(&files, &changed));
    let made = after.iter().find(|one| one.name == name);
    let made = made.expect("the value was added");
    check_references(&after, made, None)?;
    let resolved = made.resolved.clone().unwrap_or_default();
    check_group(name, text("group"), value, &resolved)?;
    check_form(name, made.group, value, &resolved, None)?;
    let mirrored = MirrorChange {
        name,
        resolved: Some(resolved),
        add: true,
    };
    let [file] = &changed;
    let changed = vec![(file.file.clone(), file.text.clone())];
    plan(&layout, &files, changed, &[mirrored])
}

/// One change of `update_value`.
pub struct ValueChange<'a> {
    pub name: &'a str,
    value: &'a str,
    /// The theme whose declaration changes; nothing for `:root`.
    theme: Option<&'a str>,
}

pub fn changes_of(input: &Json) -> Vec<ValueChange<'_>> {
    let changes = input["changes"].as_array().into_iter().flatten();
    let changes = changes.map(|one| ValueChange {
        name: one["name"].as_str().unwrap_or_default(),
        value: one["value"].as_str().unwrap_or_default(),
        theme: one["theme"].as_str(),
    });
    changes.collect()
}

/// The declaration a change is made at: the one that holds, under the root or the named theme.
fn declaration_of<'b, 'a>(
    values: &'b [Value<'a>],
    change: &ValueChange,
) -> Result<(&'b Value<'a>, Found<'a>), Refusal> {
    let name = change.name;
    let found = values.iter().find(|one| one.name == name);
    let found = found.ok_or_else(|| no_value(name))?;
    let at = match change.theme {
        None => found.at_root.last(),
        Some(theme) => {
            let mut themes = found.at_themes.iter();
            themes
                .find(|(one, _)| *one == theme)
                .and_then(|(_, all)| all.last())
        }
    };
    if let Some(at) = at {
        return Ok((found, *at));
    }
    let themes: Vec<String> = found
        .at_themes
        .iter()
        .map(|(one, _)| (*one).into())
        .collect();
    let named = themes.join("; ");
    let message = match change.theme {
        None => {
            format!("{name} is declared under themes only; say which with `theme`: {named}.")
        }
        Some(theme) => {
            let under = if themes.is_empty() {
                String::new()
            } else {
                format!("; it is under: {named}")
            };
            format!("{name} is not declared under the theme \"{theme}\"{under}.")
        }
    };
    Err(refuse_all("value_not_found", message, themes))
}

/// The change of `update_value`.
pub fn update(root: &str, changes: &[ValueChange]) -> Result<Plan, Refusal> {
    let (layout, files) = read_for_write(root)?;
    let before = read_values(&files);
    let mut edits: Vec<(&str, Vec<Edit>)> = Vec::new();
    let mut seen = HashSet::new();
    for change in changes {
        if !seen.insert((change.name, change.theme)) {
            let message = format!("{} is changed twice.", change.name);
            return Err(invalid(change.name, message, "twice"));
        }
        let (_, (file, at)) = declaration_of(&before, change)?;
        check_text(change.name, change.value)?;
        let edit = Edit::new(at.value_at.clone(), trim(change.value));
        match edits.iter_mut().find(|(one, _)| *one == file) {
            Some((_, all)) => all.push(edit),
            None => edits.push((file, vec![edit])),
        }
    }
    let mut changed = Vec::new();
    for (file, edits) in edits {
        let own = files.iter().find(|one| one.file == file);
        let own = own.expect("a declaration's file is one of them");
        changed.push(ValueFile::new(file.into(), apply_edits(&own.text, edits))?);
    }
    let after = read_values(replaced(&files, &changed));
    let now_of = |name: &str| {
        let now = after.iter().find(|one| one.name == name);
        now.expect("a changed value stays")
    };
    for change in changes {
        let (found, _) = declaration_of(&before, change)?;
        let now = now_of(change.name);
        check_references(&after, now, change.theme)?;
        let comes_to = |one: &Value| match change.theme {
            None => one.resolved.clone().unwrap_or_default(),
            Some(theme) => {
                let own = one.themes.get(theme);
                own.map(|own| own.resolved.clone()).unwrap_or_default()
            }
        };
        let (now, before) = (comes_to(now), comes_to(found));
        check_form(change.name, found.group, change.value, &now, Some(&before))?;
    }
    let mut names: Vec<&str> = Vec::new();
    for change in changes {
        if !names.contains(&change.name) {
            names.push(change.name);
        }
    }
    let also = changed_with(&after, &names);
    let touched: HashSet<&str> = names.iter().chain(&also).copied().collect();
    let parts = read_parts(&layout)?;
    let parts = parts.into_iter().filter(|part| {
        let mut values = part.values.iter();
        values.any(|value| touched.contains(&**value))
    });
    // at the root only: the mirror has no themes
    let was = before.iter().map(|one| (one.name, &one.resolved));
    let was: HashMap<&str, &Option<String>> = was.collect();
    let mirrored = after.iter().filter(|one| {
        touched.contains(one.name)
            && one.resolved.is_some()
            && was.get(one.name) != Some(&&one.resolved)
    });
    let mirrored = mirrored.map(|one| MirrorChange {
        name: one.name,
        resolved: one.resolved.clone(),
        add: names.contains(&one.name),
    });
    let mirrored: Vec<MirrorChange> = mirrored.collect();
    let texts = changed
        .iter()
        .map(|one| (one.file.clone(), one.text.clone()));
    Ok(Plan {
        also: Also {
            values: also.into_iter().map(str::to_owned).collect(),
            parts: parts.map(|part| part.id).collect(),
        },
        ..plan(&layout, &files, texts.collect(), &mirrored)?
    })
}

/// The change of `delete_value`: every declaration of it, also those under themes.
pub fn deletion(root: &str, name: &str) -> Result<Plan, Refusal> {
    let (layout, files) = read_for_write(root)?;
    let values = read_values(&files);
    let found = values.iter().find(|one| one.name == name);
    let found = found.ok_or_else(|| no_value(name))?;
    let users = uses_of(&layout, &files, &values, name)?;
    if !users.is_empty() {
        let message = format!("{name} is used by: {}.", users.join(", "));
        return Err(refuse_all("in_use", message, users));
    }
    let mut changed = Vec::new();
    for ValueFile { file, text, .. } in &files {
        let own = found.declarations().filter(|(at, _)| at == file);
        let edits: Vec<Edit> = own.map(|(_, one)| removal(text, &one.at)).collect();
        if !edits.is_empty() {
            changed.push((file.clone(), apply_edits(text, edits)));
        }
    }
    let gone = MirrorChange {
        name,
        resolved: None,
        add: false,
    };
    plan(&layout, &files, changed, &[gone])
}
