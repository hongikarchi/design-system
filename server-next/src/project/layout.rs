//! Where a project keeps its values, parts and fonts (docs/SPEC.md, "Layouts"). Everything here takes a folder, not a
//! linked project, so that a preset's folder is read the same way. Nothing is kept between calls.

use super::css::{Import, read_css};
use super::files::{
    Kind, files_under, is_under, kind_of, line_of, read_json, read_text, stays_inside,
};
use crate::errors::{Refusal, refuse, unreadable};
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

/// Where the web template keeps what each kind of a map names.
pub const WEB_PLACES: [(&str, &str); 6] = [
    ("tokens", WEB_TOKENS),
    ("components", WEB_COMPONENTS),
    ("lib", WEB_LIB),
    ("fonts", WEB_FONTS),
    ("images", "public/images"),
    ("public", "public"),
];

/// Where the web template keeps a kind; the project's own folder for one it does not know.
pub fn web_place(kind: &str) -> &'static str {
    let place = WEB_PLACES.iter().find(|(one, _)| *one == kind);
    place.map_or("", |(_, at)| at)
}

impl MapEntries {
    /// Every kind, in its order.
    pub fn kinds(&self) -> [(&'static str, &Object<String>); 6] {
        [
            ("tokens", &self.tokens),
            ("components", &self.components),
            ("lib", &self.lib),
            ("fonts", &self.fonts),
            ("images", &self.images),
            ("public", &self.public),
        ]
    }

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

impl ProjectLayout {
    /// The files and folders of the project that a write may touch.
    pub fn places(&self) -> Vec<String> {
        let mut places: Vec<String> = match (&self.map, self.layout) {
            (Some(map), _) => map
                .kinds()
                .iter()
                .flat_map(|(_, own)| own.keys().cloned())
                .collect(),
            (None, Layout::Web) => WEB_PLACES
                .iter()
                .map(|(_, place)| (*place).into())
                .collect(),
            _ => return Vec::new(),
        };
        places.extend(self.value_files.iter().cloned());
        if self.map.is_some() {
            places.push(WEB_MIRROR.into());
        }
        let mut seen = HashSet::new();
        places.retain(|place| seen.insert(place.clone()));
        places
    }

    /// Refuses a write on a project that has no design system to change.
    pub fn need_design_system(&self) -> Result<(), Refusal> {
        if self.design_system {
            return Ok(());
        }
        // a web project starts with a design system; one whose values lie elsewhere may take a map instead
        if self.layout == Layout::Web {
            let message =
                "The project has the web template's placeholder values only, not a design system.";
            return Err(refuse("no_layout", message).then(&["create_design_system"]));
        }
        let message = format!(
            "The project has no design system the program can find: neither {MAP_FILE} nor {WEB_VALUES}."
        );
        Err(refuse("no_layout", message))
    }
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
pub fn check_map(json: &Map<String, Value>) -> Result<MapEntries, (String, String)> {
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

/// A file on the way, and those of its imports that are still to be followed.
struct Open {
    file: String,
    imports: std::vec::IntoIter<Import>,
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

    /// A file whose imports are to be followed; nothing when it was visited already or is not there.
    fn open(&mut self, root: &str, file: &str) -> Result<Option<Open>, Refusal> {
        if !self.seen.insert(file.into()) {
            return Ok(None);
        }
        let Some(text) = read_text(root, file)? else {
            return Ok(None);
        };
        Ok(Some(Open {
            file: file.into(),
            imports: read_css(&text, file)?.imports.into_iter(),
        }))
    }

    /// The files on the way are kept in a list, not on the stack: a chain of imports may be of any length.
    fn visit(&mut self, root: &str, file: &str) -> Result<(), Refusal> {
        static ELSEWHERE: LazyLock<Regex> = LazyLock::new(|| any_case(r"^([a-z]+:)?\/\/"));
        let mut way: Vec<Open> = self.open(root, file)?.into_iter().collect();
        while let Some(Open { file, imports }) = way.last_mut() {
            let Some(import) = imports.next() else {
                self.order.push(std::mem::take(file));
                way.pop();
                continue;
            };
            let to = &import.path;
            if ELSEWHERE.is_match(to) || to.starts_with('/') {
                continue; // another site's file, or a served one
            }
            let at = path::join(path::folder_of(file), file_named(to));
            if !stays_inside(&at) {
                continue; // outside the project
            }
            if kind_of(root, &at)? == Some(Kind::File) {
                if at.ends_with(".css") {
                    way.extend(self.open(root, &at)?);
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
        (stays_inside(file) && is_under(file, WEB_LIB) && parts.len() > 3)
            .then(|| parts[..3].join("/"))
    };
    Ok(text::sorted_once(
        files.keys().filter_map(of_folder).collect(),
    ))
}
