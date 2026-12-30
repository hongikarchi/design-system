//! What is written down about a project's parts: `design-system.json`, what came from a preset, in the format of
//! code-manager's `design-system add`, and `design-system.map.json`.

use super::files::{is_under, read_json, stays_inside};
use super::layout::{MAP_FILE, RECORD_FILE, web_place};
use crate::errors::{Refusal, failed};
use crate::js::{json, path, text};
use serde_json::{Map, Value, json};

/// A JSON file as code-manager writes it.
pub fn json_text(json: &impl serde::Serialize) -> String {
    json::pretty(json) + "\n"
}

/// The JSON after a change; nothing when it is the same.
fn if_changed(next: &Map<String, Value>, before: &Map<String, Value>) -> Option<String> {
    (json::text(next) != json::text(before)).then(|| json_text(next))
}

/// Of each kind of a map the entries that stay.
fn entries_kept(
    map: &Map<String, Value>,
    stays: impl Fn(&str, &str, &Value) -> Result<bool, Refusal>,
) -> Result<Map<String, Value>, Refusal> {
    let mut kept = Map::new();
    for (kind, entries) in map {
        let mut own = Map::new();
        for (from, to) in json::spread(Some(entries)) {
            if stays(kind, &from, &to)? {
                own.insert(from, to);
            }
        }
        kept.insert(kind.clone(), own.into());
    }
    Ok(kept)
}

/// The record without a part's files and the entries of its mapping that brought them; nothing when it does not change.
pub fn record_without(
    root: &str,
    files: &[String],
    folder: &str,
) -> Result<Option<String>, Refusal> {
    let Some(record) = read_json(root, RECORD_FILE)? else {
        return Ok(None);
    };
    let is_gone = |file: &str| files.iter().any(|one| one == file) || is_under(file, folder);
    let mut next = record.clone();
    if let Some(Value::Object(files)) = next.get_mut("files") {
        files.retain(|file, _| !is_gone(file));
    }
    if let Some(Value::Object(map)) = next.get_mut("map") {
        *map = entries_kept(map, |kind, _, to| {
            let to = to
                .as_str()
                .ok_or_else(|| failed("a place of the record is no text"))?;
            // where the entry lands in a web project
            Ok(!is_gone(&path::join(web_place(kind), to)))
        })?;
    }
    Ok(if_changed(&next, &record))
}

/// Entries put into a map, each kind's after those it has.
fn merged(map: Option<&Value>, added: &Map<String, Value>) -> Map<String, Value> {
    let mut next = json::spread(map);
    for (kind, entries) in added {
        let mut own = json::spread(next.get(kind));
        own.extend(json::spread(Some(entries)));
        next.insert(kind.clone(), own.into());
    }
    next
}

/// Files in the order the record lists them.
pub fn listed(files: Map<String, Value>) -> Map<String, Value> {
    let mut files: Vec<(String, Value)> = files.into_iter().collect();
    files.sort_by(|(a, _), (b, _)| text::compare(a, b));
    files.into_iter().collect()
}

/// What is taken from a preset.
pub struct Taken<'a> {
    pub preset: &'a str,
    pub commit: &'a str,
    /// Whether a file was taken as it stood, not as that commit has it.
    pub uncommitted: bool,
    pub map: &'a Map<String, Value>,
    /// By where each lies in the project: where it lies in the preset, and its SHA-256.
    pub files: Map<String, Value>,
}

/// The record with what was taken from a preset added. The version a file was taken at is the record's own, or the
/// file's when the record has an older one.
pub fn record_with(root: &str, taken: Taken) -> Result<String, Refusal> {
    let record = read_json(root, RECORD_FILE)?.unwrap_or_default();
    let mut version = Map::from_iter([("commit".into(), json!(taken.commit))]);
    if taken.uncommitted {
        version.insert("uncommitted".into(), json!(true));
    }
    let mut now = version.clone();
    now.insert("preset".into(), json!(taken.preset));
    let mut source = match record.get("source") {
        None | Some(Value::Null) => now.clone(),
        source => json::spread(source),
    };
    let is_same = source.get("commit").and_then(Value::as_str) == Some(taken.commit);
    if is_same {
        source.extend(now);
    }
    let mut files = json::spread(record.get("files"));
    for (to, file) in taken.files {
        let mut file = json::spread(Some(&file));
        if !is_same {
            file.extend(version.clone());
        }
        files.insert(to, file.into());
    }
    let mut next = Map::from_iter([("version".into(), json!(1))]);
    let map = merged(record.get("map"), taken.map);
    next.extend(record);
    next.insert("source".into(), source.into());
    next.insert("map".into(), map.into());
    next.insert("files".into(), listed(files).into());
    Ok(json_text(&next))
}

/// One file the record tells of.
pub struct RecordedFile<'a> {
    pub from: &'a str,
    pub sha256: &'a str,
    /// Of the version it was taken at, when that is not the record's.
    pub commit: Option<&'a str>,
}

impl<'a> RecordedFile<'a> {
    pub fn of(file: &'a Value) -> Self {
        let text = |key: &str| file[key].as_str();
        RecordedFile {
            from: text("from").unwrap_or_default(),
            sha256: text("sha256").unwrap_or_default(),
            commit: text("commit").filter(|commit| !commit.is_empty()),
        }
    }
}

/// What a project took from a preset.
pub struct DesignRecord {
    /// As it is on disk.
    pub json: Map<String, Value>,
    pub commit: String,
    pub uncommitted: bool,
    pub map: Map<String, Value>,
    pub files: Map<String, Value>,
}

/// Nothing when the project took nothing, or the record does not say what. A file it places outside the project is none
/// of the project's.
pub fn read_record(root: &str) -> Result<Option<DesignRecord>, Refusal> {
    let json = read_json(root, RECORD_FILE)?.unwrap_or_default();
    let source = json.get("source");
    let commit = source.and_then(|source| source["commit"].as_str());
    let files = json.get("files").and_then(Value::as_object);
    let (Some(commit), Some(files)) = (commit, files) else {
        return Ok(None);
    };
    let mut files = files.clone();
    files.retain(|to, _| stays_inside(to));
    if commit.is_empty() || files.is_empty() {
        return Ok(None);
    }
    Ok(Some(DesignRecord {
        commit: commit.into(),
        uncommitted: source.is_some_and(|source| source["uncommitted"] == true),
        map: json::spread(json.get("map")),
        files,
        json,
    }))
}

/// The project's own map with entries added.
pub fn map_with(root: &str, added: &Map<String, Value>) -> Result<String, Refusal> {
    let map = read_json(root, MAP_FILE)?.map(Value::Object);
    Ok(json_text(&merged(map.as_ref(), added)))
}

/// The project's own map without the entries that name a part's files only; nothing when it does not change. A map that
/// went on naming them would name what is not there.
pub fn map_without(
    root: &str,
    files: &[String],
    left: &[&String],
) -> Result<Option<String>, Refusal> {
    let Some(map) = read_json(root, MAP_FILE)? else {
        return Ok(None);
    };
    let next = entries_kept(&map, |_, from, _| {
        let from = path::normalize(from);
        let from = from.strip_suffix('/').unwrap_or(&from);
        let of_part = files.iter().any(|file| is_under(file, from));
        Ok(!of_part || left.iter().any(|file| is_under(file, from)))
    })?;
    Ok(if_changed(&next, &map))
}
