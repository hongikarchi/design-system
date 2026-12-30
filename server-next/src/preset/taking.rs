//! What every write of a preset's content has in common: the files that go into the project and what is written down of
//! them.

use super::load_fonts::{is_loaded, loaded_twice};
use super::presets::{OpenPreset, version_of};
use crate::errors::{Refusal, refuse, refuse_all};
use crate::js::path::{extension, folder_of, join, name_of};
use crate::project::files::{each, files_under, is_under, read_bytes, read_json};
use crate::project::git::uncommitted;
use crate::project::layout::{Layout, ProjectLayout, RECORD_FILE, WEB_VALUES, web_place};
use crate::project::record::{Taken, record_with};
use crate::project::values::ValueFile;
use crate::write::writes::{Change, Note};
use serde_json::{Map, Value, json};
use sha2::{Digest, Sha256};
use std::collections::{HashMap, HashSet};
use std::io;

pub fn note(code: &'static str, message: String, list: Vec<String>) -> Note {
    Note {
        code,
        message,
        list,
    }
}

pub fn sha(data: impl AsRef<[u8]>) -> String {
    let hash = Sha256::digest(data);
    hash.iter().map(|byte| format!("{byte:02x}")).collect()
}

/// The files code-manager's web template starts a project with and a preset has its own of: the button that stands in
/// until a design system comes. By their SHA-256, with LF line ends; one a person changed is theirs.
const SCAFFOLD: [&str; 3] = [
    "794edbca7fc48d4c1d90ef8366d3e29e2bdcc7f8a89bbb260718350a4d6eac14", // Button.css
    "7bd27585405ad4cd9fbc68755384f2a79ede1984f08de84081808abc9f94427d", // Button.tsx
    "548b84ed09931ebb1d56b0aeee320f17523afa6f99e954c92ce6b2bf0d6e336b", // Button.test.tsx
];

pub fn is_scaffold(bytes: &[u8]) -> bool {
    let text = String::from_utf8_lossy(bytes).replace("\r\n", "\n");
    SCAFFOLD.contains(&&*sha(text))
}

/// Whether a file of the project is there and not the web template's.
pub fn is_own(root: &str, file: &str) -> io::Result<bool> {
    let there = read_bytes(root, file)?.unwrap_or_default();
    Ok(!is_scaffold(&there))
}

/// The bytes of many files, by their paths; nothing for one that is not there.
pub fn read_many<'a>(
    root: &str,
    files: impl Iterator<Item = &'a str>,
) -> io::Result<HashMap<&'a str, Option<Vec<u8>>>> {
    let files: Vec<&str> = files.collect();
    let read = each(&files, |file| read_bytes(root, file));
    let pairs = files.into_iter().zip(read);
    pairs.map(|(file, bytes)| Ok((file, bytes?))).collect()
}

/// The files a write changes, in the order they were first named.
#[derive(Default)]
pub struct Changes {
    all: Vec<Change>,
    places: HashMap<String, usize>,
}

impl Changes {
    pub fn set(&mut self, change: Change) {
        match self.places.get(&change.path) {
            Some(&at) => self.all[at] = change,
            None => {
                self.places.insert(change.path.clone(), self.all.len());
                self.all.push(change);
            }
        }
    }

    pub fn get(&self, path: &str) -> Option<&Change> {
        self.places.get(path).map(|&at| &self.all[at])
    }

    /// The text of a value file as the changes leave it.
    pub fn text_of(&self, file: &ValueFile) -> String {
        let now = self.get(&file.file).and_then(|one| one.after.as_deref());
        now.map_or_else(
            || file.text.clone(),
            |now| String::from_utf8_lossy(now).into_owned(),
        )
    }

    pub fn iter(&self) -> impl Iterator<Item = &Change> {
        self.all.iter()
    }

    pub fn into_all(self) -> Vec<Change> {
        self.all
    }
}

/// Collects the files of a preset that go into a project, and says what stays.
pub struct Taking<'a> {
    root: &'a str,
    preset: &'a OpenPreset<'a>,
    pub changes: Changes,
    /// By their places among the preset's files, each with its SHA-256.
    pub taken: Vec<(usize, String)>,
    /// The project's own files where the preset has others.
    kept: Vec<String>,
}

impl<'a> Taking<'a> {
    pub fn new(root: &'a str, preset: &'a OpenPreset) -> Self {
        Taking {
            root,
            preset,
            changes: Changes::default(),
            taken: Vec::new(),
            kept: Vec::new(),
        }
    }

    /// `replace` names files of the project that go for the preset's, whatever they hold.
    pub fn put(&mut self, files: &[usize], replace: &[&str]) -> Result<(), Refusal> {
        let sent = files.iter().map(|&file| &self.preset.files[file]);
        let mut preset = read_many(self.preset.root(), sent.clone().map(|file| &*file.from))?;
        let mut project = read_many(self.root, sent.clone().map(|file| &*file.to))?;
        for (&at, file) in files.iter().zip(sent) {
            let bytes = preset.remove(&*file.from).flatten().unwrap_or_default();
            let there = project.remove(&*file.to).flatten();
            let is_same = there.as_ref() == Some(&bytes);
            let is_kept =
                |there: &Vec<u8>| !is_same && !is_scaffold(there) && !replace.contains(&&*file.to);
            if there.as_ref().is_some_and(is_kept) {
                self.kept.push(file.to.clone());
                continue;
            }
            self.taken.push((at, sha(&bytes)));
            if !is_same {
                self.changes.set(Change {
                    path: file.to.clone(),
                    after: Some(bytes),
                    read: Some(there.unwrap_or_default()),
                });
            }
        }
        Ok(())
    }

    /// Removes what the web template left to hold a place: its empty `.gitkeep`, and the rest of its button.
    pub fn clear(&mut self) -> Result<(), Refusal> {
        let mut folders: Vec<&str> = Vec::new();
        let mut seen = HashSet::new();
        for (file, _) in &self.taken {
            let mut at = folder_of(&self.preset.files[*file].to);
            while at != "." {
                if seen.insert(at) {
                    folders.push(at);
                }
                at = folder_of(at);
            }
        }
        for folder in &folders {
            let path = format!("{folder}/.gitkeep");
            if read_bytes(self.root, &path)?.is_some_and(|there| there.is_empty()) {
                self.changes.set(Change {
                    path,
                    after: None,
                    read: Some(Vec::new()),
                });
            }
        }
        let button = join(web_place("components"), "button");
        if !seen.contains(&*button) {
            return Ok(());
        }
        for path in files_under(self.root, &button)? {
            let there = read_bytes(self.root, &path)?.unwrap_or_default();
            if self.changes.get(&path).is_none() && is_scaffold(&there) {
                self.changes.set(Change {
                    path,
                    after: None,
                    read: Some(there),
                });
            }
        }
        Ok(())
    }

    /// Writes down what was taken. `map` holds the entries of the preset's map that brought it.
    pub fn record(&mut self, map: &Map<String, Value>) -> Result<(), Refusal> {
        let sent = |file: usize| &self.preset.files[file];
        let from: Vec<&str> = self
            .taken
            .iter()
            .map(|(file, _)| &*sent(*file).from)
            .collect();
        let read = read_bytes(self.root, RECORD_FILE)?.unwrap_or_default();
        let entry = |(file, sha256): &(usize, String)| {
            let file = sent(*file);
            let entry = json!({ "from": file.from, "sha256": sha256 });
            (file.to.clone(), entry)
        };
        let taken = Taken {
            preset: self.preset.folder.id,
            commit: &version_of(self.preset.folder)?,
            uncommitted: !uncommitted(self.preset.root(), &from)?.is_empty(),
            map,
            files: self.taken.iter().map(entry).collect(),
        };
        let record = record_with(self.root, taken)?;
        self.changes.set(Change {
            path: RECORD_FILE.into(),
            after: Some(record.into()),
            read: Some(read),
        });
        Ok(())
    }

    pub fn kept_note(&self) -> Option<Note> {
        let kept = self.kept.join(", ");
        (!self.kept.is_empty()).then(|| {
            let message =
                format!("The project's own files are kept; the preset has others there: {kept}.");
            note("kept", message, self.kept.clone())
        })
    }

    /// The served address of the fonts' stylesheet taken, when nothing of the project loads it.
    pub fn unloaded_fonts(&self) -> Result<Vec<String>, Refusal> {
        let taken = self.taken.iter().map(|(file, _)| &self.preset.files[*file]);
        let mut left = Vec::new();
        for sheet in taken.filter(|file| file.is_font_sheet()) {
            if !is_loaded(self.root, sheet.served())? {
                left.push(sheet.served().to_owned());
            }
        }
        Ok(left)
    }
}

pub fn link_fonts(sheets: Vec<String>) -> Option<Note> {
    let named = sheets.join(", ");
    (!sheets.is_empty()).then(|| {
        let message = format!("Nothing loads the fonts yet: link {named} in the page's HTML.");
        note("link_fonts", message, sheets)
    })
}

/// Which line goes is the project's to choose: the program writes no page.
pub fn fonts_twice(
    root: &str,
    preset: &OpenPreset,
    changes: &Changes,
) -> Result<Option<Note>, Refusal> {
    let places = loaded_twice(root, preset, changes)?;
    let named = places.join(", ");
    Ok((!places.is_empty()).then(|| {
        let message = format!(
            "The same fonts are loaded more than once: {named}. Keep one of these lines and take the others out."
        );
        note("fonts_twice", message, places)
    }))
}

/// The names in the CSS that the mirror has no place for.
pub fn css_only(left: Vec<String>, mirror: &str) -> Option<Note> {
    let names = left.join(", ");
    (!left.is_empty()).then(|| {
        let message = format!("In the CSS only, with no place in {mirror}: {names}.");
        note("css_only", message, left)
    })
}

pub fn not_brought(left: Vec<String>) -> Option<Note> {
    let names = left.join(", ");
    (!left.is_empty()).then(|| {
        let message = format!(
            "These values change under a condition in the preset, which is not brought: {names}."
        );
        note("not_brought", message, left)
    })
}

/// The entries of a preset's map that bring these files.
pub fn entries_of(preset: &OpenPreset, files: impl Iterator<Item = usize>) -> Map<String, Value> {
    let files: Vec<_> = files.map(|file| &preset.files[file]).collect();
    let mut kinds = Map::new();
    for (kind, entries) in preset.map().kinds() {
        let of_kind = files.iter().filter(|file| file.kind == kind);
        let brings = |from: &str| of_kind.clone().any(|file| is_under(&file.from, from));
        let entries = entries.iter().filter(|(from, _)| brings(from));
        let entries: Map<String, Value> = entries
            .map(|(from, to)| (from.clone(), json!(to)))
            .collect();
        if !entries.is_empty() {
            kinds.insert(kind.into(), entries.into());
        }
    }
    kinds
}

/// The SHA-256 the project's record has of a file taken from a preset.
pub fn recorded_hash(root: &str, file: &str) -> Result<Option<String>, Refusal> {
    let record = read_json(root, RECORD_FILE)?.unwrap_or_default();
    let files = record.get("files");
    let hash = files.and_then(|files| files[file]["sha256"].as_str());
    Ok(hash.map(str::to_owned))
}

/// Entries of a preset's map as a project's own map names them: by where they landed.
pub fn landed(entries: &Map<String, Value>) -> Map<String, Value> {
    let of_kind = |(kind, entries): (&String, &Value)| {
        let entries = entries.as_object().into_iter().flatten();
        let entries: Map<String, Value> = entries
            .map(|(from, to)| {
                let at = match to.as_str().unwrap_or_default() {
                    "." if !extension(name_of(from)).is_empty() => name_of(from),
                    at => at,
                };
                let place = join(web_place(kind), at);
                let place = place.strip_suffix('/').unwrap_or(&place);
                (place.to_owned(), to.clone())
            })
            .collect();
        (kind.clone(), entries.into())
    };
    entries.iter().map(of_kind).collect()
}

/// The value file a project's new values go into (docs/SPEC.md, "Where a new value goes"); nothing when the project has
/// several and `asked` names none of them.
pub fn value_file_for<'a>(
    project: &ProjectLayout,
    files: &'a [ValueFile],
    asked: Option<&str>,
) -> Option<&'a ValueFile> {
    let choices = match project.layout {
        Layout::Web => &[WEB_VALUES.to_owned()][..],
        _ => &project.value_files,
    };
    let only = choices.first().filter(|_| choices.len() == 1);
    let at = asked.or(only.map(String::as_str))?;
    let mut files = files.iter();
    files.find(|one| one.file == at && choices.contains(&one.file))
}

pub fn need_value_file(project: &ProjectLayout, operation: &'static str) -> Refusal {
    let choices = &project.value_files;
    if choices.is_empty() {
        let message = "The project's map names no CSS file under `tokens`.";
        return refuse("no_layout", message);
    }
    let named = choices.join(", ");
    let message = format!("Say with `file` which value file its values go into: {named}.");
    refuse_all("file_required", message, choices.clone()).then(&[operation])
}
