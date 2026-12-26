//! Taking a part out of a project.

use crate::errors::{Refusal, refuse_all};
use crate::project::files::read_bytes;
use crate::project::git::project_files;
use crate::project::layout::{MAP_FILE, RECORD_FILE, detect_layout};
use crate::project::parts::read_parts;
use crate::project::record::{map_without, record_without};
use crate::write::writes::{Change, Note, Plan};
use std::collections::HashSet;

/// The change of `delete_part`: its files, and what is recorded of it.
pub fn deletion(root: &str, id: &str) -> Result<Plan, Refusal> {
    let layout = detect_layout(root)?;
    layout.need_design_system()?;
    let parts = read_parts(&layout)?;
    let Some(part) = parts.iter().find(|one| one.id == id) else {
        let message = format!("The project has no part {id}.");
        return Err(refuse_all("part_not_found", message, vec![id.into()]));
    };
    if !part.used_by.is_empty() {
        let message = format!("{id} is used by: {}.", part.used_by.join(", "));
        return Err(refuse_all("in_use", message, part.used_by.clone()));
    }
    let gone = |path: &String| Change {
        path: path.clone(),
        after: None,
        read: None,
    };
    let mut changes: Vec<Change> = part.files.iter().map(gone).collect();
    let (record_read, map_read) = (read_bytes(root, RECORD_FILE)?, read_bytes(root, MAP_FILE)?);
    let others = parts.iter().filter(|one| one.id != id);
    let left: Vec<&String> = others.flat_map(|one| &one.files).collect();
    let record = record_without(root, &part.files, &part.path)?;
    let map = map_without(root, &part.files, &left)?;
    for (file, after, read) in [
        (RECORD_FILE, record, record_read),
        (MAP_FILE, map, map_read),
    ] {
        if let Some(after) = after {
            changes.push(Change {
                path: file.into(),
                after: Some(after.into()),
                read: Some(read.unwrap_or_default()),
            });
        }
    }
    let listing = project_files(root)?;
    let known: HashSet<&String> = listing.all.iter().collect();
    let unknown = part.files.iter().filter(|file| !known.contains(file));
    let unknown: Vec<String> = unknown.cloned().collect();
    let mut notes = Vec::new();
    if !unknown.is_empty() {
        notes.push(Note {
            code: "not_in_git",
            message: format!(
                "Git ignores these files, so it cannot bring them back: {}.",
                unknown.join(", ")
            ),
            list: unknown,
        });
    }
    Ok(Plan {
        changes,
        places: layout.places(),
        notes,
        ..Plan::default()
    })
}
