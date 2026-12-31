//! Where the files of a project really lie, and which of them the program may write.

use crate::errors::{Refusal, refuse_all};
use crate::js::path;
use crate::project::files::{if_there, is_under, stays_inside};
use crate::project::layout::{MAP_FILE, RECORD_FILE};
use std::collections::HashMap;
use std::fs;

/// Where a path really leads.
struct Real {
    whole: String,
    /// The same with its names as the disk has them: Windows knows a folder by a short name too.
    on_disk: String,
}

impl Real {
    fn below(&self, rest: &str) -> Self {
        Real {
            whole: path::resolve(&self.whole, rest),
            on_disk: path::resolve(&self.on_disk, rest),
        }
    }
}

/// The links on the way followed, of a file that is not there yet those of the folders that are. A link that leads
/// nowhere is not followed, so it is refused.
fn real_path(whole: &str) -> Option<Real> {
    let mut here = whole.to_owned();
    let mut missing = Vec::new();
    loop {
        let there = if_there(fs::symlink_metadata(path::at(&here, ""))).ok()?;
        if there.is_some() {
            let real = Real {
                whole: path::real(&here).ok()?,
                on_disk: path::real_on_disk(&here).ok()?,
            };
            missing.reverse();
            return Some(real.below(&missing.join("/")));
        }
        let above = path::resolve(&here, "..");
        if above == here {
            return None;
        }
        missing.push(path::relative(&above, &here));
        here = above;
    }
}

/// Where folders really lead, as found for the files of one change: many lie in the same.
#[derive(Default)]
struct Folders(HashMap<String, Option<Real>>);

impl Folders {
    /// As `real_path`, of a file.
    fn real_path_of(&mut self, whole: &str) -> Option<Real> {
        let there = if_there(fs::symlink_metadata(path::at(whole, ""))).ok()?;
        let folder = path::resolve(whole, "..");
        let name = path::relative(&folder, whole);
        // every short name has a `~` in it
        if there.is_some_and(|held| held.file_type().is_symlink() || name.contains('~')) {
            return real_path(whole);
        }
        let known = self.0.entry(folder);
        let real = known.or_insert_with_key(|folder| real_path(folder));
        Some(real.as_ref()?.below(&name))
    }
}

/// The files on disk that a change of `files` writes. Refuses a path that leaves the project's root, by `..`, by a
/// drive or by a link, one in git's own folder, and one outside the places the project's layout names. Asked at the
/// preview and again right before the write.
pub fn targets_of<'a>(
    root: &str,
    places: &[String],
    files: impl Iterator<Item = &'a str>,
) -> Result<Vec<String>, Refusal> {
    let real_root = real_path(root);
    let mut folders = Folders::default();
    files
        .map(|file| {
            target_of(root, real_root.as_ref(), &mut folders, places, file).map_err(|why| {
                let message = format!("{file} is not written: {why}.");
                refuse_all("outside_project", message, vec![file.into()])
            })
        })
        .collect()
}

fn target_of(
    root: &str,
    real_root: Option<&Real>,
    folders: &mut Folders,
    places: &[String],
    file: &str,
) -> Result<String, &'static str> {
    if !stays_inside(file) {
        return Err("it is not a path inside the project's root");
    }
    let name = path::normalize(&file.replace('\\', "/"));
    let is_named = places.iter().any(|place| is_under(&name, place));
    if name != MAP_FILE && name != RECORD_FILE && !is_named {
        return Err("it is not one of the places the project's layout names");
    }
    let real = folders.real_path_of(&path::resolve(root, &name));
    inside(real_root, real)
}

/// Where a file of the project really lies, or nothing when a link on its way leads out of the project's root or into
/// git's own folder.
pub fn real_file(root: &str, file: &str) -> Option<String> {
    let real = real_path(&path::resolve(root, file));
    inside(real_path(root).as_ref(), real).ok()
}

fn inside(real_root: Option<&Real>, real: Option<Real>) -> Result<String, &'static str> {
    let (Some(real_root), Some(real)) = (real_root, real) else {
        return Err("a link on its way leads nowhere");
    };
    let within = path::relative(&real_root.whole, &real.whole);
    if within.is_empty() || path::is_whole(&within) || within.split('/').next() == Some("..") {
        return Err("a link on its way leads out of the project's root");
    }
    let named = path::relative(&real_root.on_disk, &real.on_disk);
    if named.split('/').any(|part| part.to_lowercase() == ".git") {
        return Err("it lies in git's own folder");
    }
    Ok(real.whole)
}
