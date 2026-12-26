//! What a preset held at the version a project took (docs/SPEC.md, "A newer version of a preset"). It tells a value the
//! project changed from one the preset changed since. Read from the history of the preset's repository, or from what the
//! packed program brings of it; without either nothing is known, and everything in doubt stays the project's.

use super::presets::PresetFolder;
use super::taking::sha;
use crate::errors::Refusal;
use crate::js::json;
use crate::js::path::{extension, name_of};
use crate::js::pattern::pattern;
use crate::project::css::{Declaration, read_css};
use crate::project::files::text_of;
use crate::project::git::{content_at, files_at};
use crate::project::layout::{MAP_FILE, MapEntries, check_map};
use crate::project::record::RecordedFile;
use regex::Regex;
use serde_json::Value;
use std::collections::{HashMap, HashSet};
use std::sync::LazyLock;

pub struct Old {
    /// The value files, by path from the preset's root.
    pub texts: HashMap<String, String>,
    /// Every declaration of theirs: `key` and its value, `plain`.
    pub values: HashMap<String, String>,
    pub names: HashSet<String>,
}

pub fn key(declaration: &Declaration) -> String {
    format!("{}\n{}", declaration.name, declaration.selector)
}

/// A value as written, whatever lines it was put on.
pub fn plain(value: &str) -> String {
    static OPEN: LazyLock<Regex> = LazyLock::new(|| pattern(r"\(\s+"));
    static CLOSE: LazyLock<Regex> = LazyLock::new(|| pattern(r"\s+\)"));
    let value = OPEN.replace_all(value, "(");
    CLOSE.replace_all(&value, ")").into_owned()
}

/// The parts a map names, by the folder each entry goes to (project/parts.rs reads the same from the files).
fn parts_of(map: &MapEntries) -> HashSet<String> {
    let mut ids = HashSet::new();
    for (entries, before) in [(&map.components, ""), (&map.lib, "lib/")] {
        for (from, to) in entries.iter() {
            let at = if to == "." { name_of(from) } else { to };
            let folder = at.split(['/', '.']).next().unwrap_or_default();
            ids.insert(format!("{before}{folder}"));
        }
    }
    ids
}

fn map_at(preset: &PresetFolder, commit: &str) -> Result<Option<MapEntries>, Refusal> {
    let Some(map) = content_at(&preset.root, commit, MAP_FILE)? else {
        return Ok(None);
    };
    Ok(match json::parse(&String::from_utf8_lossy(&map)) {
        Ok(Value::Object(map)) => check_map(&map).ok(),
        _ => None,
    })
}

/// The parts a preset had at a commit of its repository, by their ids; nothing when the commit is not there.
pub fn parts_at(preset: &PresetFolder, commit: &str) -> Result<Option<HashSet<String>>, Refusal> {
    Ok(map_at(preset, commit)?.as_ref().map(parts_of))
}

/// The value files of a preset at a commit of its repository, and what they declared; nothing when the commit is not
/// there.
pub fn values_at(preset: &PresetFolder, commit: &str) -> Result<Option<Old>, Refusal> {
    let Some(map) = map_at(preset, commit)? else {
        return Ok(None);
    };
    let entries: Vec<&str> = map.tokens.keys().map(String::as_str).collect();
    let mut old = Old {
        texts: HashMap::new(),
        values: HashMap::new(),
        names: HashSet::new(),
    };
    for file in files_at(&preset.root, commit, &entries)? {
        if extension(name_of(&file)) != ".css" {
            continue;
        }
        let text = content_at(&preset.root, commit, &file)?.and_then(text_of);
        let Some(text) = text.filter(|text| !text.is_empty()) else {
            continue;
        };
        for one in read_css(&text, &file)?.declarations {
            old.values.insert(key(&one), plain(&one.value));
            old.names.insert(one.name);
        }
        old.texts.insert(file, text);
    }
    Ok(Some(old))
}

/// The text of a file as the project took it, or nothing when the history does not have it as the record says.
pub fn content_of_old(
    preset: &PresetFolder,
    commit: &str,
    file: &RecordedFile,
) -> Result<Option<String>, Refusal> {
    let bytes = content_at(&preset.root, commit, file.from)?;
    let bytes = bytes.filter(|bytes| sha(bytes) == file.sha256);
    Ok(bytes.and_then(text_of))
}
