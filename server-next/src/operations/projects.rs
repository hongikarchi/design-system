use crate::errors::{Refusal, not_there};
use crate::js::json;
use crate::program::{Program, Source};
use crate::project::files::{each, read_json};
use crate::project::git::project_files;
use crate::project::layout::{Layout, RECORD_FILE, WEB_FONTS, detect_layout};
use crate::project::link::{fonts_of, root_of};
use crate::project::parts::read_parts;
use crate::project::project_list::describe;
use crate::project::values::{Group, read_value_files, read_values};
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
    let values = Group::ALL.map(|group| (json!(group), json!(count(group))));
    let values = values.map(|(group, count)| (group.as_str().unwrap_or_default().into(), count));
    let parts = read_parts(&layout)?;
    let places: Vec<&str> = match &layout.map {
        Some(map) => map.fonts.keys().map(String::as_str).collect(),
        None if layout.layout == Layout::Web => vec![WEB_FONTS],
        None => Vec::new(),
    };
    let record = read_json(&project.root, RECORD_FILE)?.unwrap_or_default();
    if record
        .get("source")
        .is_some_and(|source| source["commit"].is_string())
    {
        return Err(not_there("the preset a project came from"));
    }
    let mut answer = describe(&project)?;
    answer["value_files"] = json!(layout.value_files);
    answer["values"] = Value::Object(Map::from_iter(values));
    let used = parts.iter().filter(|part| !part.used_by.is_empty()).count();
    answer["parts"] = json!({ "total": parts.len(), "used": used });
    answer["fonts"] = json!(fonts_of(&places, &project_files(&project.root)?.all));
    answer["preset"] = Value::Null;
    answer["map"] = json!(layout.map);
    Ok(json::text(&answer))
}

pub fn delete(program: &Program, source: Source, id: &str) -> Result<String, Refusal> {
    program.projects.remove(id)?;
    program.listed(id, source);
    Ok("null".into())
}
