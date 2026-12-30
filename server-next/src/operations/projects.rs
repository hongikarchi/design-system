use crate::errors::{Refusal, refuse, refuse_all};
use crate::js::json;
use crate::preset::behind::{is_behind, new_parts};
use crate::preset::look::look_of;
use crate::preset::presets::{open_preset, preset_of};
use crate::program::{Program, Source};
use crate::project::files::{each, kind_of, read_json};
use crate::project::git::project_files;
use crate::project::layout::{Layout, MAP_FILE, RECORD_FILE, WEB_FONTS, check_map, detect_layout};
use crate::project::link::{fonts_of, root_of};
use crate::project::parts::read_parts;
use crate::project::project_list::describe;
use crate::project::record::json_text;
use crate::project::values::{Group, read_value_files, read_values};
use crate::write::writes::{Change, Plan};
use serde_json::{Map, Value, json};

pub fn list(program: &Program) -> Result<String, Refusal> {
    let all: Result<Vec<Value>, Refusal> = each(&program.projects.all()?, describe)
        .into_iter()
        .collect();
    Ok(json::text(&all?))
}

pub fn create(
    program: &Program,
    source: Source,
    path: &str,
    part: Option<&str>,
) -> Result<String, Refusal> {
    let (root, name) = root_of(path, part)?;
    let linked = program.projects.add(name, root)?;
    program.listed(&linked.id, source);
    Ok(json::text(&describe(&linked)?))
}

pub fn get(program: &Program, id: &str) -> Result<String, Refusal> {
    let project = program.projects.open(id)?;
    let layout = detect_layout(&project.root)?;
    let files = read_value_files(&layout)?;
    let values = read_values(&files);
    let count = |group: Group| values.iter().filter(|one| one.group == group).count();
    let values = Group::ALL.map(|group| (group.name().into(), json!(count(group))));
    let parts = read_parts(&layout)?;
    let places: Vec<&str> = match &layout.map {
        Some(map) => map.fonts.keys().map(String::as_str).collect(),
        None if layout.layout == Layout::Web => vec![WEB_FONTS],
        None => Vec::new(),
    };
    let record = read_json(&project.root, RECORD_FILE)?.unwrap_or_default();
    let source = record.get("source").unwrap_or(&Value::Null);
    let (preset, look) = match source["commit"].as_str() {
        Some(version) => came_from(program, &project.root, version, source["preset"].as_str())?,
        None => (Value::Null, Value::Null),
    };
    let mut answer = describe(&project)?;
    answer["value_files"] = json!(layout.value_files);
    answer["values"] = Value::Object(Map::from_iter(values));
    let used = parts.iter().filter(|part| !part.used_by.is_empty()).count();
    answer["parts"] = json!({ "total": parts.len(), "used": used });
    answer["fonts"] = json!(fonts_of(&places, &project_files(&project.root)?.all));
    answer["preset"] = preset;
    answer["look"] = look;
    answer["map"] = json!(layout.map);
    Ok(json::text(&answer))
}

/// The preset version a project came from, whether the preset has other content now, and the look the project wears.
fn came_from(
    program: &Program,
    root: &str,
    version: &str,
    id: Option<&str>,
) -> Result<(Value, Value), Refusal> {
    let (from, problem) = match preset_of(&program.presets, version, id) {
        Ok(None) => {
            let message = "The recorded commit is not in the installed preset history. The program cannot tell whether an update is available.";
            let list = vec![version.into()];
            (
                None,
                Some(refuse_all("preset_version_unknown", message, list)),
            )
        }
        // the rest of the project is read all the same
        Err(refusal) if refusal.code == "preset_unreadable" => (None, Some(refusal)),
        from => (from?, None),
    };
    let preset = from.map(open_preset).transpose()?;
    let (mut update, mut new) = (false, Vec::new());
    if let Some(preset) = &preset
        && is_behind(root, preset)?
    {
        update = true;
        new = new_parts(root, preset)?;
    }
    let mut answer = json!({
        "id": from.map(|from| from.id),
        "name": from.map(|from| from.name),
        "version": version,
        "update": update,
        "new_parts": new,
    });
    if let Some(problem) = problem {
        answer["problem"] = json!(problem);
    }
    let look = preset.map_or(Value::Null, |preset| look_of(root, &preset));
    Ok((answer, look))
}

/// The change of `update_project_map`: the whole map is given and replaces the one there.
pub fn map_plan(root: &str, map: &Value) -> Result<Plan, Refusal> {
    let empty = Map::new();
    let map = check_map(map.as_object().unwrap_or(&empty))
        .map_err(|(what, _)| refuse("invalid_input", format!("The map {what}")))?;
    let kinds = map.kinds();
    let mut missing = Vec::new();
    for from in kinds.iter().flat_map(|(_, entries)| entries.keys()) {
        if kind_of(root, from)?.is_none() {
            missing.push(from.clone());
        }
    }
    if !missing.is_empty() {
        let message = format!("The project does not have: {}.", missing.join(", "));
        return Err(refuse_all("invalid_input", message, missing));
    }
    let filled = kinds
        .into_iter()
        .filter(|(_, entries)| entries.keys().next().is_some());
    let filled: Map<String, Value> = filled
        .map(|(kind, entries)| (kind.into(), json!(entries)))
        .collect();
    Ok(Plan {
        changes: vec![Change {
            path: MAP_FILE.into(),
            after: Some(json_text(&filled).into()),
            read: None,
        }],
        ..Plan::default()
    })
}

pub fn delete(program: &Program, source: Source, id: &str) -> Result<String, Refusal> {
    program.projects.remove(id)?;
    program.listed(id, source);
    Ok("null".into())
}
