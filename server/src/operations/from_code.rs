//! `create_values_from_code` (docs/SPEC.md, "Building a design system back from code"): the chosen literals become
//! values, and their uses in the code take the values' names, in one preview and one write. The one operation that writes
//! into a project's own code ("Writing"): only the literals it found and the one line that loads the values.

use super::values::{css_only, value_file_for};
use crate::code::code_files::{is_page, is_script};
use crate::code::code_values::{CodeEntry, Place, Used as Use, read_code_entries};
use crate::code::edit_code::{links_of, place_of, with_link};
use crate::code::packed::raw_place;
use crate::errors::{Refusal, refuse_all};
use crate::js::text::{compare, trim};
use crate::preset::plans::plan_empty;
use crate::project::edit_css::{Edit, add_declaration, apply_edits};
use crate::project::files::{read_text, text_of};
use crate::project::git::project_files;
use crate::project::layout::{ProjectLayout, WEB_MIRROR, WEB_VALUES, detect_layout};
use crate::project::mirror::{MirrorChange, change_mirror};
use crate::project::value_form::{
    check_form, check_group, check_name, check_references, check_text,
};
use crate::project::values::{ValueFile, read_value_files, read_values};
use crate::write::writes::{Change, FromCode, Left, Note, Plan, Shift, Used};
use serde_json::Value as Json;
use std::cmp::Reverse;
use std::collections::{HashMap, HashSet};

/// What is asked for.
pub struct Wanted<'a> {
    values: Vec<New<'a>>,
    leave_out: Vec<&'a str>,
    file: Option<&'a str>,
}

/// A value to be, and the entry of the code it takes its uses from.
struct New<'a> {
    kind: &'a str,
    value: &'a str,
    name: &'a str,
    group: &'a str,
    /// Values of entries of the same kind whose uses take it too.
    merge: Vec<&'a str>,
}

impl<'a> Wanted<'a> {
    pub fn of(input: &'a Json) -> Self {
        fn texts(all: &Json) -> Vec<&str> {
            let all = all.as_array().into_iter().flatten();
            all.filter_map(Json::as_str).collect()
        }
        let values = input["values"].as_array().into_iter().flatten();
        let new = |one: &'a Json| {
            let text = |key: &str| one[key].as_str().unwrap_or_default();
            New {
                kind: text("kind"),
                value: text("value"),
                name: text("name"),
                group: text("group"),
                merge: texts(&one["merge"]),
            }
        };
        Wanted {
            values: values.map(new).collect(),
            leave_out: texts(&input["leave_out"]),
            file: input["file"].as_str(),
        }
    }

    pub fn names(&self) -> String {
        let names = self.values.iter().map(|one| one.name);
        names.collect::<Vec<_>>().join(", ")
    }
}

/// The changes of the value file and the mirror, and the places of a design system.
fn with_values(
    layout: &ProjectLayout,
    wanted: &Wanted,
    plan: &mut Plan,
) -> Result<String, Refusal> {
    let mirror_read = read_text(&layout.root, WEB_MIRROR)?;
    let mut mirror = mirror_read.clone();
    let mut files;
    let value_file;
    let values_read;
    if layout.design_system {
        files = read_value_files(layout)?;
        value_file = value_file_for(layout, wanted.file, "the values go")?;
        let own = files.iter().find(|file| file.file == value_file);
        values_read = own.map(|own| own.text.clone().into());
        plan.places = layout.places();
    } else {
        // the design system comes in the same change, as `create_design_system` without a preset gives it
        let empty = plan_empty(layout)?;
        value_file = WEB_VALUES.to_owned();
        files = Vec::new();
        let mut read = None;
        for change in empty.changes {
            let after = change.after.unwrap_or_default();
            let after = String::from_utf8_lossy(&after).into_owned();
            if change.path == WEB_MIRROR {
                mirror = Some(after);
            } else {
                read = change.read;
                files.push(ValueFile::new(change.path, after)?);
            }
        }
        values_read = read;
        plan.places = empty.places;
        plan.notes = empty.notes;
    }
    let at = files.iter().position(|file| file.file == value_file);
    let at = at.expect("the value file is one of them");

    let mut mirrored = Vec::new();
    for one in &wanted.values {
        let name = one.name;
        check_name(name)?;
        check_text(name, one.value)?;
        if read_values(&files).iter().any(|value| value.name == name) {
            let message = format!("The project already has {name}.");
            return Err(refuse_all("value_exists", message, vec![name.into()]));
        }
        let after = add_declaration(&files[at], name, trim(one.value));
        files[at] = ValueFile::new(value_file.clone(), after)?;
        let values = read_values(&files);
        let made = values.iter().find(|value| value.name == name);
        let made = made.expect("the value was added");
        check_references(&values, made, None)?;
        let resolved = made.resolved.clone().unwrap_or_default();
        check_group(name, one.group, one.value, &resolved)?;
        check_form(name, made.group, one.value, &resolved, None)?;
        mirrored.push(MirrorChange {
            name,
            resolved: Some(resolved),
            add: true,
        });
    }
    plan.changes.push(Change {
        path: value_file.clone(),
        after: Some(files.swap_remove(at).text.into()),
        read: values_read,
    });
    if let Some((after, left)) = mirror.and_then(|mirror| change_mirror(&mirror, &mirrored)) {
        plan.changes.push(Change {
            path: WEB_MIRROR.into(),
            after: Some(after.into()),
            read: Some(mirror_read.unwrap_or_default().into()),
        });
        plan.notes.extend(css_only(left));
    }
    Ok(value_file)
}

/// An entry whose uses take a value's name.
struct Taken<'a> {
    entry: &'a CodeEntry,
    name: &'a str,
    /// The value it takes, when that is not its own.
    host: Option<&'a str>,
}

/// Which entry each value takes its uses from.
fn taken_from<'a>(
    entries: &'a [CodeEntry],
    wanted: &Wanted<'a>,
) -> Result<Vec<Taken<'a>>, Refusal> {
    let find = |kind: &str, value: &str| {
        let mut entries = entries.iter();
        let entry = entries.find(|one| one.kind.name() == kind && one.value == value);
        entry.ok_or_else(|| {
            let message = format!("The code has no {kind} {value}; call list_code_values again.");
            refuse_all("invalid_input", message, vec![value.into()])
        })
    };
    let mut taken: Vec<Taken> = Vec::new();
    for one in &wanted.values {
        let own = std::iter::once((one.value, None));
        let merged = one.merge.iter().map(|value| (*value, Some(one.value)));
        for (value, host) in own.chain(merged) {
            let entry = find(one.kind, value)?;
            if taken.iter().any(|other| std::ptr::eq(other.entry, entry)) {
                let message = format!(
                    "{value} is given twice: once as a value, once to merge, or merged twice."
                );
                return Err(refuse_all("invalid_input", message, vec![value.into()]));
            }
            let name = one.name;
            taken.push(Taken { entry, name, host });
        }
    }
    Ok(taken)
}

/// The change of `create_values_from_code`.
pub fn plan(root: &str, wanted: &Wanted) -> Result<Plan, Refusal> {
    let layout = detect_layout(root)?;
    let mut plan = Plan::default();
    let value_file = with_values(&layout, wanted, &mut plan)?;
    let (entries, _) = read_code_entries(&layout)?;
    let taken = taken_from(&entries, wanted)?;

    // the uses, file by file
    let leave_out: HashSet<&str> = wanted.leave_out.iter().copied().collect();
    let mut from_code = FromCode {
        shifts: Vec::new(),
        files: Vec::new(),
        left: Vec::new(),
    };
    let mut by_file: Vec<(&str, Vec<(&Use, &Taken)>)> = Vec::new();
    let mut place_of_file = HashMap::new();
    for one in &taken {
        if let Some(host) = one.host {
            from_code.shifts.push(Shift {
                from: one.entry.value.clone(),
                to: host.into(),
                name: one.name.into(),
                uses: one.entry.uses.len(),
            });
        }
        for used in &one.entry.uses {
            let why = match used.place {
                _ if leave_out.contains(&*used.file) => "left_out",
                Place::Script => "in_script",
                Place::Attribute => "attribute",
                Place::Style if used.built => "built",
                Place::Style => {
                    let at = *place_of_file.entry(&*used.file).or_insert_with(|| {
                        by_file.push((&used.file, Vec::new()));
                        by_file.len() - 1
                    });
                    by_file[at].1.push((used, one));
                    continue;
                }
            };
            from_code.left.push(Left {
                at: format!("{}:{}", used.file, used.line),
                value: one.entry.value.clone(),
                why,
            });
        }
    }
    let mut code_files: Vec<String> = Vec::new();
    for (file, uses) in by_file {
        let raw = read_text(root, file)?.ok_or_else(|| {
            let message = format!("{file} is gone since it was read.");
            refuse_all("preview_stale", message, vec![file.into()])
        })?;
        let to_raw = raw_place(&raw);
        let mut edits = Vec::new();
        for (used, one) in &uses {
            let place = place_of(&raw, to_raw(used.at), file, &used.text);
            let (at, needs_quotes) = place.ok_or_else(|| {
                let message = format!(
                    "{file}:{} no longer holds {}; read the code again.",
                    used.line, used.text
                );
                refuse_all("preview_stale", message, vec![file.into()])
            })?;
            let quote = if needs_quotes { "'" } else { "" };
            edits.push(Edit::new(at, format!("{quote}var({}){quote}", one.name)));
        }
        plan.changes.push(Change {
            path: file.into(),
            after: Some(apply_edits(&raw, edits).into()),
            read: Some(raw.into()),
        });
        code_files.push(file.into());
        from_code.files.push(Used {
            path: file.into(),
            uses: uses.len(),
            shifted: uses.iter().filter(|(_, one)| one.host.is_some()).count(),
        });
    }
    load_values(
        root,
        &value_file,
        &leave_out,
        &mut plan,
        &mut from_code,
        &mut code_files,
    )?;
    from_code.files.sort_by(|a, b| {
        let rank = |one: &Used| (Reverse(one.shifted), Reverse(one.uses));
        rank(a)
            .cmp(&rank(b))
            .then_with(|| compare(&a.path, &b.path))
    });
    plan.places.extend(code_files);
    plan.from_code = Some(from_code);
    Ok(plan)
}

/// The pages that use the values load the value file.
fn load_values(
    root: &str,
    value_file: &str,
    leave_out: &HashSet<&str>,
    plan: &mut Plan,
    from_code: &mut FromCode,
    code_files: &mut Vec<String>,
) -> Result<(), Refusal> {
    let changed: HashSet<String> = code_files.iter().cloned().collect();
    let mut loaded: HashSet<String> = HashSet::new();
    let (mut without_head, mut excluded) = (Vec::new(), Vec::new());
    let listing = project_files(root)?;
    for page in listing.tracked().filter(|file| is_page(file)) {
        let at = plan.changes.iter().position(|one| one.path == page);
        let text = match at {
            Some(at) => plan.changes[at].after.clone().and_then(text_of),
            None => read_text(root, page)?,
        };
        let Some(text) = text else {
            continue;
        };
        let links = links_of(page, &text);
        if !changed.contains(page) && !links.iter().any(|link| changed.contains(link)) {
            continue;
        }
        let loads = links.iter().any(|link| link == value_file);
        // a page left as it is that loads a changed stylesheet would lose those values: it is named
        if leave_out.contains(page) {
            if !loads {
                excluded.push(page.to_owned());
            }
            continue;
        }
        let after = if loads {
            None
        } else if let Some(after) = with_link(page, &text, value_file) {
            Some(after)
        } else {
            without_head.push(page.to_owned());
            continue;
        };
        loaded.extend(links);
        loaded.insert(page.into());
        let Some(after) = after else {
            continue;
        };
        if let Some(at) = at {
            plan.changes[at].after = Some(after.into());
            continue;
        }
        plan.changes.push(Change {
            path: page.into(),
            after: Some(after.into()),
            read: Some(text.into()),
        });
        code_files.push(page.into());
        from_code.files.push(Used {
            path: page.into(),
            uses: 0,
            shifted: 0,
        });
    }
    if !without_head.is_empty() {
        let pages = without_head.join(", ");
        let message = format!("No head found for a link to {value_file} in: {pages}.");
        return Err(refuse_all("page_needs_values", message, without_head));
    }
    if !excluded.is_empty() {
        let pages = excluded.join(", ");
        let message = format!("Include these pages so they can load {value_file}: {pages}.");
        return Err(refuse_all("page_excluded", message, excluded));
    }
    // a script takes the values from the page it runs in
    let is_loaded =
        |file: &&String| loaded.contains(*file) || (is_script(file) && !loaded.is_empty());
    let left: Vec<String> = code_files
        .iter()
        .filter(|file| !is_loaded(file))
        .cloned()
        .collect();
    if !left.is_empty() {
        plan.notes.push(Note {
            code: "values_not_loaded",
            message: format!(
                "No page of the change loads {value_file} for these files; the project's entry has to import it: {}.",
                left.join(", ")
            ),
            list: left,
        });
    }
    Ok(())
}
