//! What is written down about a project's parts: `design-system.json`, what came from a preset, in the format of
//! code-manager's `design-system add`, and `design-system.map.json`.

use super::files::{is_under, read_json};
use super::layout::{MAP_FILE, RECORD_FILE, WEB_PLACES};
use crate::errors::{Refusal, failed};
use crate::js::{json, path};
use serde_json::{Map, Value};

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
            let place = WEB_PLACES.iter().find(|(one, _)| *one == kind);
            // where the entry lands in a web project
            Ok(!is_gone(&path::join(place.map_or("", |(_, at)| at), to)))
        })?;
    }
    Ok(if_changed(&next, &record))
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
