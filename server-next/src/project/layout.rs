//! Where a project keeps its values, parts and fonts (docs/SPEC.md, "Layouts"). Everything here takes a folder, not a
//! linked project, so that a preset's folder is read the same way. Nothing is kept between calls.

use super::css::read_css;
use super::files::{
    Kind, files_under, is_under, kind_of, line_of, read_json, read_text, stays_inside,
};
use crate::errors::{Refusal, unreadable};
use crate::js::json::{self, Object};
use crate::js::pattern::{any_case, pattern};
use crate::js::{path, text};
use regex::Regex;
use serde::Serialize;
use serde_json::{Map, Value};
use std::collections::HashSet;
use std::sync::LazyLock;

pub const MAP_FILE: &str = "design-system.map.json";
/// What came from a preset, in code-manager's format.
pub const RECORD_FILE: &str = "design-system.json";
pub const WEB_VALUES: &str = "src/tokens/tokens.css";
pub const WEB_MIRROR: &str = "src/tokens/tokens.ts";
// where the web template keeps each
pub const WEB_TOKENS: &str = "src/tokens";
pub const WEB_COMPONENTS: &str = "src/components";
pub const WEB_LIB: &str = "src/lib";
pub const WEB_FONTS: &str = "public/fonts";

/// A project's map: per kind, a path of the project and where it goes.
#[derive(Default, Serialize)]
pub struct MapEntries {
    pub tokens: Object<String>,
    pub components: Object<String>,
    pub lib: Object<String>,
    pub fonts: Object<String>,
    pub images: Object<String>,
    pub public: Object<String>,
}

impl MapEntries {
    fn of(&mut self, kind: &str) -> Option<&mut Object<String>> {
        Some(match kind {
            "tokens" => &mut self.tokens,
            "components" => &mut self.components,
            "lib" => &mut self.lib,
            "fonts" => &mut self.fonts,
            "images" => &mut self.images,
            "public" => &mut self.public,
            _ => return None,
        })
    }
}

#[derive(Clone, Copy, PartialEq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum Layout {
    Web,
    Mapped,
    None,
}

pub struct ProjectLayout {
    pub root: String,
    pub layout: Layout,
    /// Whether it has a design system: a layout, and not the web template's placeholders only.
    pub design_system: bool,
    /// The project's map, every kind filled in.
    pub map: Option<MapEntries>,
    /// The value files in the order a page applies them: an imported file before the one that imports it.
    pub value_files: Vec<String>,
}

/// The map of a folder, checked; nothing when it has none.
fn read_map(root: &str) -> Result<Option<MapEntries>, Refusal> {
    let Some(json) = read_json(root, MAP_FILE)? else {
        return Ok(None);
    };
    match check_map(&json) {
        Ok(map) => Ok(Some(map)),
        Err((what, word)) => {
            let text = read_text(root, MAP_FILE)?.unwrap_or_default();
            let line = line_of(&text, text.find(&json::text(&word)).unwrap_or(0));
            Err(unreadable(format!("{MAP_FILE}:{line}"), what))
        }
    }
}

/// Checks a map's form, every kind filled in: the kinds code-manager knows, and paths that stay inside. An error is what
/// is wrong and the word it is wrong at.
fn check_map(json: &Map<String, Value>) -> Result<MapEntries, (String, String)> {
    let mut map = MapEntries::default();
    for (kind, entries) in json {
        let Some(of_kind) = map.of(kind) else {
            let what = format!(
                "names the kind \"{kind}\"; the map takes only tokens, components, lib, fonts, images, public."
            );
            return Err((what, kind.clone()));
        };
        let Value::Object(entries) = entries else {
            let what = format!("gives \"{kind}\" something else than an object of paths.");
            return Err((what, kind.clone()));
        };
        for (from, to) in entries {
            match to {
                Value::String(to) if stays_inside(from) && stays_inside(to) => {
                    of_kind.set(tidy(from), tidy(to));
                }
                _ => {
                    let to = text::written(to);
                    let what = format!(
                        "sends \"{from}\" to \"{to}\": both must be paths that stay inside their folder."
                    );
                    return Err((what, from.clone()));
                }
            }
        }
    }
    Ok(map)
}

fn tidy(file: &str) -> String {
    let tidied = path::normalize(&file.replace('\\', "/"));
    tidied.strip_suffix('/').unwrap_or(&tidied).into()
}

/// An address without what stands behind the file it names.
pub fn file_named(address: &str) -> &str {
    address.split(['?', '#']).next().unwrap_or_default()
}

/// The value files that the given CSS files and their local imports are, in the order they apply.
fn with_imports(root: &str, entries: &[String]) -> Result<Vec<String>, Refusal> {
    // a file that another one imports takes its place from that import, so the files nobody imports lead
    let first = Visits::of(root, entries.iter())?;
    let roots: Vec<&String> = entries
        .iter()
        .filter(|file| !first.imported.contains(*file))
        .collect();
    if roots.is_empty() || roots.len() == entries.len() {
        return Ok(first.order);
    }
    Ok(Visits::of(root, roots.into_iter().chain(entries))?.order)
}

#[derive(Default)]
struct Visits {
    order: Vec<String>,
    seen: HashSet<String>,
    imported: HashSet<String>,
}

impl Visits {
    fn of<'a>(root: &str, files: impl Iterator<Item = &'a String>) -> Result<Self, Refusal> {
        let mut visits = Visits::default();
        for file in files {
            visits.visit(root, file)?;
        }
        Ok(visits)
    }

    fn visit(&mut self, root: &str, file: &str) -> Result<(), Refusal> {
        static ELSEWHERE: LazyLock<Regex> = LazyLock::new(|| any_case(r"^([a-z]+:)?\/\/"));
        if !self.seen.insert(file.into()) {
            return Ok(());
        }
        let Some(text) = read_text(root, file)? else {
            return Ok(());
        };
        for import in read_css(&text, file)?.imports {
            let to = &import.path;
            if ELSEWHERE.is_match(to) || to.starts_with('/') {
                continue; // another site's file, or a served one
            }
            let at = path::join(path::folder_of(file), file_named(to));
            if at.starts_with("..") {
                continue; // outside the project
            }
            if kind_of(root, &at)? == Some(Kind::File) {
                if at.ends_with(".css") {
                    self.visit(root, &at)?;
                    self.imported.insert(at);
                }
            } else if to.starts_with('.') {
                let place = format!("{file}:{}", import.line);
                return Err(unreadable(
                    place,
                    format!("imports {to}, which is not there."),
                ));
            }
        }
        self.order.push(file.into());
        Ok(())
    }
}

/// Reads a folder's layout from disk.
pub fn detect_layout(root: &str) -> Result<ProjectLayout, Refusal> {
    static NOT_SET: LazyLock<Regex> =
        LazyLock::new(|| pattern(r"^\uFEFF?\s*\/\*\s*Design system: not set\b"));
    let known = |layout, design_system, map, value_files| ProjectLayout {
        root: root.into(),
        layout,
        design_system,
        map,
        value_files,
    };
    if let Some(map) = read_map(root)? {
        let mut entries = Vec::new();
        for from in map.tokens.keys() {
            match kind_of(root, from)? {
                Some(Kind::Folder) => entries.extend(files_under(root, from)?),
                _ => entries.push(from.clone()),
            }
        }
        entries.retain(|file| file.ends_with(".css"));
        let value_files = with_imports(root, &entries)?;
        return Ok(known(Layout::Mapped, true, Some(map), value_files));
    }
    let Some(css) = read_text(root, WEB_VALUES)? else {
        return Ok(known(Layout::None, false, None, Vec::new()));
    };
    let value_files = with_imports(root, &[WEB_VALUES.into()])?;
    Ok(known(
        Layout::Web,
        !NOT_SET.is_match(&css),
        None,
        value_files,
    ))
}

/// The folders of `src/lib/` that the record says were brought from a preset.
pub fn brought_lib(root: &str) -> Result<Vec<String>, Refusal> {
    let record = read_json(root, RECORD_FILE)?.unwrap_or_default();
    let Some(Value::Object(files)) = record.get("files") else {
        return Ok(Vec::new());
    };
    let of_folder = |file: &String| -> Option<String> {
        let parts: Vec<&str> = file.split('/').collect();
        (is_under(file, WEB_LIB) && parts.len() > 3).then(|| parts[..3].join("/"))
    };
    Ok(text::sorted_once(
        files.keys().filter_map(of_folder).collect(),
    ))
}
