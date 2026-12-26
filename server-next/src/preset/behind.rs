//! Whether a project is behind its preset (docs/SPEC.md, "A newer version of a preset").

use super::history::{content_of_old, parts_at};
use super::merge_values::merge_values;
use super::presets::{OpenPreset, Sent, by_origin};
use super::taking::{is_own, sha};
use crate::errors::Refusal;
use crate::project::contents::Facts;
use crate::project::files::{Kind, each, files_under, is_under, kind_of, read_bytes, text_of};
use crate::project::record::{DesignRecord, RecordedFile, read_record};
use serde_json::{Map, Value as Json};
use std::collections::HashSet;
use std::io;
use std::sync::Arc;

/// What of a preset a project takes. It can take a selection across several folders. Its own layout map describes where
/// it keeps files, not what it wants from a future version.
pub struct Selection {
    pub partial: bool,
    /// Where the files it has lie in the preset.
    present: HashSet<String>,
    folders: Vec<String>,
}

impl Selection {
    pub fn of(root: &str, record: &DesignRecord, preset: &OpenPreset) -> io::Result<Self> {
        let mut present = HashSet::new();
        for (to, file) in &record.files {
            if kind_of(root, to)? == Some(Kind::File) {
                present.insert(RecordedFile::of(file).from.to_owned());
            }
        }
        let entries = record.map.values().filter_map(Json::as_object);
        let entries: Vec<&String> = entries.flat_map(Map::keys).collect();
        let kinds = preset.map().kinds();
        let sources = || kinds.iter().flat_map(|(_, entries)| entries.keys());
        let is_within = |entry: &str| {
            let mut sources = sources();
            sources.any(|source| entry != source && is_under(entry, source))
        };
        let partial = entries.is_empty() || entries.iter().any(|entry| is_within(entry));
        let holds = |entry: &str| {
            let mut present = present.iter();
            present.any(|from| from != entry && is_under(from, entry))
        };
        let folders = entries.into_iter().filter(|entry| !partial && holds(entry));
        let folders = folders.cloned().collect();
        Ok(Selection {
            partial,
            present,
            folders,
        })
    }

    pub fn has(&self, file: &Sent) -> bool {
        let mut folders = self.folders.iter();
        self.present.contains(&file.from) || folders.any(|entry| is_under(&file.from, entry))
    }
}

/// The SHA-256 of many files, in their order; nothing for one that is not there. Worked out once for as long as a file
/// stays the same.
fn sums<'a>(
    root: &str,
    files: impl Iterator<Item = &'a String>,
) -> io::Result<Vec<Option<Arc<String>>>> {
    static SUMS: Facts<String> = Facts::new();
    let files: Vec<&String> = files.collect();
    let sum = |file: &&String| SUMS.read(root, file, || Ok(read_bytes(root, file)?.map(sha)));
    each(&files, sum).into_iter().collect()
}

/// Whether the preset now holds other content than the project took of it.
pub fn is_behind(root: &str, preset: &OpenPreset) -> Result<bool, Refusal> {
    let Some(record) = read_record(root)? else {
        return Ok(false);
    };
    let now = by_origin(&preset.files);
    let theirs = sums(preset.root(), preset.files.iter().map(|file| &file.from))?;
    let own = sums(root, record.files.keys())?;
    let recorded: Vec<(&String, RecordedFile, Option<Arc<String>>)> = record
        .files
        .iter()
        .zip(own)
        .map(|((to, file), own)| (to, RecordedFile::of(file), own))
        .collect();
    let is_older = |file: &RecordedFile| file.commit.is_some_and(|commit| commit != record.commit);
    let is_as_taken = |file: &RecordedFile, own: &Option<Arc<String>>| {
        own.as_ref().is_some_and(|own| **own == file.sha256)
    };
    // a value file left whole by an update that could not read what the preset held (0.1.0 to 0.2.1, installed on
    // Windows): where only its values were changed, the newer version goes in around them
    for (to, one, own) in recorded.iter().filter(|(_, one, _)| is_older(one)) {
        let Some(&at) = now.get(one.from) else {
            continue;
        };
        let file = &preset.files[at];
        let is_same = theirs[at].as_ref().is_some_and(|sum| **sum == one.sha256);
        if !file.is_value_file() || own.is_none() || is_same {
            continue;
        }
        let next = read_bytes(preset.root(), &file.from)?.and_then(text_of);
        let base = content_of_old(preset.folder, one.commit.unwrap_or_default(), one)?;
        if let Some(next) = next.filter(|next| !next.is_empty())
            && let Some(base) = base.filter(|base| !base.is_empty())
        {
            let mine = read_bytes(root, to)?.and_then(text_of).unwrap_or_default();
            if merge_values(to, &base, &mine, &next, |_| false)?.is_some() {
                return Ok(true);
            }
        }
    }
    let selection = Selection::of(root, &record, preset)?;
    let known: HashSet<&str> = recorded.iter().map(|(_, file, _)| file.from).collect();
    for file in &preset.files {
        if !known.contains(&*file.from)
            && selection.has(file)
            && kind_of(root, &file.to)? != Some(Kind::File)
        {
            return Ok(true);
        }
    }
    Ok(recorded.iter().any(|(to, one, own)| {
        // what the project changed or took out was looked at when the update before left it
        if is_older(one) && !is_as_taken(one, own) {
            return false;
        }
        match now.get(one.from) {
            None => is_as_taken(one, own) && one.commit.is_none(),
            Some(&at) => {
                let is_same = theirs[at].as_ref().is_some_and(|sum| **sum == one.sha256);
                preset.files[at].to != **to || !is_same
            }
        }
    }))
}

/// The parts the preset offers now that it did not at the version the project took, and that the project does not have.
/// Where that version is not at hand nothing is said: which are new is not known.
pub fn new_parts(root: &str, preset: &OpenPreset) -> Result<Vec<String>, Refusal> {
    let Some(record) = read_record(root)? else {
        return Ok(Vec::new());
    };
    let Some(old) = parts_at(preset.folder, &record.commit)? else {
        return Ok(Vec::new());
    };
    let mut new = Vec::new();
    'parts: for part in &preset.parts {
        if !part.offered || old.contains(&part.id) {
            continue;
        }
        for file in files_under(root, &part.path)? {
            if is_own(root, &file)? {
                continue 'parts;
            }
        }
        new.push(part.id.clone());
    }
    Ok(new)
}
