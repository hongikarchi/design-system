//! The presets the program holds (docs/SPEC.md, "Presets"): a preset is a folder with a map, read like a project.

use crate::errors::{Refusal, failed, refuse, refuse_all};
use crate::js::json::Object;
use crate::js::path::{join, name_of};
use crate::program::alone;
use crate::project::files::{Kind, below, files_under, is_under, kind_of, read_json};
use crate::project::git::{commit_of, has_commit, packed_version};
use crate::project::layout::{
    MAP_FILE, MapEntries, ProjectLayout, WEB_FONTS, detect_layout, web_place,
};
use crate::project::parts::{PartFiles, part_files};
use crate::resources;
use serde_json::Value;
use std::collections::{HashMap, HashSet};
use std::sync::{LazyLock, Mutex};

/// Where a preset lies and what it is called.
pub struct PresetFolder {
    pub id: &'static str,
    pub name: &'static str,
    pub root: String,
    /// Its catalogue, when it carries one.
    pub catalog: Option<&'static str>,
}

/// The presets installed with the program: this repository's own system.
pub fn built_in() -> Vec<PresetFolder> {
    vec![PresetFolder {
        id: "office",
        name: "사무실 기본",
        root: resources::preset(),
        catalog: Some("src/lib/catalog/catalog.json"),
    }]
}

/// One file of a preset: where it lies there, and where it lands in a web project.
pub struct Sent {
    pub kind: &'static str,
    pub from: String,
    pub to: String,
}

impl Sent {
    pub fn is_value_file(&self) -> bool {
        self.kind == "tokens" && self.to.ends_with(".css")
    }

    pub fn is_font_css(&self) -> bool {
        self.kind == "fonts" && self.to.ends_with(".css")
    }

    /// Whether a page loads this stylesheet of fonts itself. One in a family's own folder is brought in by it.
    pub fn is_font_sheet(&self) -> bool {
        self.is_font_css() && !below(WEB_FONTS, &self.to).contains('/')
    }

    /// The address a page finds it at.
    pub fn served(&self) -> &str {
        self.to.strip_prefix("public").unwrap_or(&self.to)
    }
}

#[derive(Clone)]
pub struct PresetPart {
    pub id: String,
    /// The folder it lands in.
    pub path: String,
    /// By their places among the preset's files.
    pub files: Vec<usize>,
    /// Whether it can be asked for; one that cannot only comes with the parts that import it.
    pub offered: bool,
}

pub struct OpenPreset<'a> {
    pub folder: &'a PresetFolder,
    pub layout: ProjectLayout,
    pub files: Vec<Sent>,
    pub parts: Vec<PresetPart>,
}

impl OpenPreset<'_> {
    pub fn root(&self) -> &str {
        &self.layout.root
    }

    pub fn map(&self) -> &MapEntries {
        self.layout.map.as_ref().expect("a preset has a map")
    }
}

/// The places of a preset's files by where they lie in it.
pub fn by_origin(files: &[Sent]) -> HashMap<&str, usize> {
    let files = files.iter().enumerate();
    files.map(|(at, file)| (&*file.from, at)).collect()
}

pub fn find_preset<'a>(presets: &'a [PresetFolder], id: &str) -> Result<&'a PresetFolder, Refusal> {
    let preset = presets.iter().find(|one| one.id == id);
    preset.ok_or_else(|| {
        let message = format!("There is no preset \"{id}\".");
        refuse_all("preset_not_found", message, vec![id.into()])
    })
}

/// A preset's version: the commit its folder is at. A folder without git has none to tell.
pub fn version_of(preset: &PresetFolder) -> Result<String, Refusal> {
    let version = match packed_version(&preset.root) {
        None => commit_of(&preset.root)?,
        packed => packed,
    };
    Ok(version.unwrap_or_else(|| "unknown".into()))
}

/// Refuses when a preset that is packed with the program does not give what its versions held. Without that an update
/// would take everything in doubt for the project's, and say nothing of why (issue #284).
pub fn need_history(preset: &PresetFolder) -> Result<(), Refusal> {
    static READABLE: LazyLock<Mutex<HashSet<String>>> = LazyLock::new(Mutex::default);
    let version = packed_version(&preset.root).filter(|version| !version.is_empty());
    let Some(version) = version else {
        return Ok(());
    };
    if alone(&READABLE).contains(&preset.root) {
        return Ok(());
    }
    if !has_commit(&preset.root, &version)? {
        let message = format!(
            "This copy of the program is damaged: it cannot read what its preset \"{}\" held in earlier versions, so it cannot tell what is new or what the project changed. Install the program again from its releases page.",
            preset.id
        );
        return Err(refuse_all(
            "preset_unreadable",
            message,
            vec![preset.id.into()],
        ));
    }
    alone(&READABLE).insert(preset.root.clone());
    Ok(())
}

/// The preset a version is of. A source without a preset id is identified by its commit alone.
pub fn preset_of<'a>(
    presets: &'a [PresetFolder],
    version: &str,
    id: Option<&str>,
) -> Result<Option<&'a PresetFolder>, Refusal> {
    let id = id.filter(|id| !id.is_empty());
    for preset in presets {
        if id.is_some_and(|id| preset.id != id) {
            continue;
        }
        need_history(preset)?;
        if version_of(preset)? == version || has_commit(&preset.root, version)? {
            return Ok(Some(preset));
        }
    }
    Ok(None)
}

/// Every file the map sends, as code-manager's `design-system add` lays them out.
fn sent_files(root: &str, map: &MapEntries) -> Result<Vec<Sent>, Refusal> {
    let mut files = Vec::new();
    for (kind, entries) in map.kinds() {
        for (from, to) in entries.iter() {
            let place = join(web_place(kind), to);
            let Some(at) = kind_of(root, from)? else {
                let message = format!("{MAP_FILE} names {from}, which is not there.");
                return Err(refuse("unreadable_file", message));
            };
            if at == Kind::File {
                let name = if to == "." { name_of(from) } else { "" };
                files.push(Sent {
                    kind,
                    from: from.clone(),
                    to: join(&place, name),
                });
                continue;
            }
            files.extend(files_under(root, from)?.into_iter().map(|file| Sent {
                kind,
                to: join(&place, below(from, &file)),
                from: file,
            }));
        }
    }
    Ok(files)
}

pub fn open_preset(folder: &PresetFolder) -> Result<OpenPreset<'_>, Refusal> {
    let layout = detect_layout(&folder.root)?;
    let Some(map) = &layout.map else {
        return Err(failed(format!(
            "the preset {} has no {MAP_FILE}",
            folder.id
        )));
    };
    let files = sent_files(&folder.root, map)?;
    let parts = parts_in(&layout, map, &files)?;
    Ok(OpenPreset {
        folder,
        layout,
        files,
        parts,
    })
}

fn parts_in(
    layout: &ProjectLayout,
    map: &MapEntries,
    files: &[Sent],
) -> Result<Vec<PresetPart>, Refusal> {
    let root = &layout.root;
    let kinds = map.kinds();
    let sent = by_origin(files);
    let part = |part: PartFiles| {
        let own = part.files.iter().map(|file| sent.get(&**file).copied());
        let own: Option<Vec<usize>> = own.collect();
        let own = own.filter(|own| !own.is_empty());
        let own = own.ok_or_else(|| failed(format!("the preset sends no {}", part.id)))?;
        let kind = files[own[0]].kind;
        // a map names single files where only those of a folder are of use elsewhere: not a part on its own
        let entries = kinds.iter().find(|(one, _)| *one == kind);
        let entries = entries.into_iter().flat_map(|(_, entries)| entries.keys());
        let mut whole = false;
        for from in entries.filter(|from| is_under(&part.files[0], from)) {
            whole = whole || kind_of(root, from)? == Some(Kind::Folder);
        }
        let name = part.id.strip_prefix("lib/").unwrap_or(&part.id);
        Ok(PresetPart {
            path: join(web_place(kind), name),
            files: own,
            offered: kind == "components" || whole,
            id: part.id,
        })
    };
    part_files(layout)?.into_iter().map(part).collect()
}

/// Per item of the preset's catalogue, the part that brings it: its own component, or the system it belongs to.
pub fn items_of(preset: &OpenPreset) -> Result<Object<String>, Refusal> {
    let mut parts = Object::default();
    let Some(catalog) = preset.folder.catalog else {
        return Ok(parts);
    };
    let catalog = read_json(preset.root(), catalog)?.unwrap_or_default();
    let offered = preset.parts.iter().filter(|part| part.offered);
    let offered: HashSet<&str> = offered.map(|part| &*part.id).collect();
    let all = |value: &Value| value.as_array().cloned().unwrap_or_default();
    let text = |value: &Value| value.as_str().unwrap_or_default().to_owned();
    for topic in all(catalog.get("topics").unwrap_or(&Value::Null)) {
        for item in all(&topic["items"]) {
            let class = text(&item["html"]["class"]);
            let own = class.strip_prefix("ui-").unwrap_or(&class);
            let part = if offered.contains(own) {
                own.to_owned()
            } else if item["kind"] == "template" {
                "lib/templates".into()
            } else {
                format!("lib/{}", text(&topic["system"]))
            };
            parts.set(text(&item["id"]), part);
        }
    }
    Ok(parts)
}
