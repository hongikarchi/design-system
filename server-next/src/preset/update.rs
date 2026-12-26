//! What `update_design_system` writes (docs/SPEC.md, "A newer version of a preset"): everything the project took and did
//! not change moves to the preset's version together; what the project made of it stays.

use super::bring_values::{add_rules, holding};
use super::closure::{Named, Needs, needs_of, text_at};
use super::history::{Old, content_of_old, key, parts_at, plain, values_at};
use super::load_fonts::{is_loaded, uses_vite, with_import};
use super::merge_values::{KeptValue, merge_values};
use super::plans::{added, text_in, web_places};
use super::presets::{OpenPreset, PresetPart, Sent, by_origin, need_history, version_of};
use super::taking::{
    Changes, css_only, entries_of, fonts_twice, is_own, is_scaffold, landed, link_fonts,
    need_value_file, not_brought, note, read_many, sha, value_file_for,
};
use crate::errors::{Refusal, refuse};
use crate::js::pattern::any_case;
use crate::js::text::length;
use crate::project::contents::Facts;
use crate::project::css::{Declaration, read_css, without_comments};
use crate::project::edit_css::{Edit, apply_edits, removal};
use crate::project::files::{
    Kind, below, each, files_under, is_read, is_under, kind_of, read_bytes, read_text,
    text_in as text_of_bytes, text_of,
};
use crate::project::git::{project_files, uncommitted};
use crate::project::imports::Imports;
use crate::project::layout::{Layout, MAP_FILE, ProjectLayout, RECORD_FILE, WEB_MIRROR, web_place};
use crate::project::mirror::{MirrorChange, change_mirror};
use crate::project::record::{DesignRecord, RecordedFile, json_text, listed, read_record};
use crate::project::values::{Found, Value, ValueFile, read_value_files, read_values, refs_of};
use crate::write::writes::{Change, Note, Plan};
use regex::Regex;
use serde_json::{Map, Value as Json, json};
use std::borrow::Cow;
use std::collections::{BTreeMap, HashMap, HashSet};
use std::io;
use std::sync::{Arc, LazyLock};

fn is_value_file(file: &Sent) -> bool {
    file.kind == "tokens" && file.to.ends_with(".css")
}

fn value_files_of(files: Vec<(String, String)>) -> Result<Vec<ValueFile>, Refusal> {
    let files = files.into_iter();
    files
        .map(|(file, text)| ValueFile::new(file, text))
        .collect()
}

/// What of a preset a project takes. It can take a selection across several folders. Its own layout map describes where
/// it keeps files, not what it wants from a future version.
struct Selection {
    partial: bool,
    /// Where the files it has lie in the preset.
    present: HashSet<String>,
    folders: Vec<String>,
}

impl Selection {
    fn of(root: &str, record: &DesignRecord, preset: &OpenPreset) -> io::Result<Self> {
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

    fn has(&self, file: &Sent) -> bool {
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
        if !is_value_file(file) || own.is_none() || is_same {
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

/// What an update starts from.
struct Before<'a> {
    root: &'a str,
    preset: &'a OpenPreset<'a>,
    record: &'a DesignRecord,
    /// The bytes and the SHA-256 of each file of the preset.
    now: Vec<(Vec<u8>, String)>,
    /// What the change may replace or take out, read from the disk at once.
    on_disk: HashMap<&'a str, Option<Vec<u8>>>,
    /// What the record tells of each file, by where it lies in the preset, with where it lies in the project as `to`.
    by_origin: HashMap<String, Map<String, Json>>,
    /// The files taken that are still there.
    is_there: HashSet<&'a str>,
    /// What the preset held at each version a file was taken at.
    olds: HashMap<&'a str, Option<Old>>,
    /// The values the preset declares.
    declares: HashSet<&'a str>,
}

impl<'a> Before<'a> {
    fn there(&self, file: &str) -> io::Result<Option<Cow<'_, [u8]>>> {
        Ok(match self.on_disk.get(file) {
            Some(there) => there.as_deref().map(Cow::Borrowed),
            None => read_bytes(self.root, file)?.map(Cow::Owned),
        })
    }

    fn recorded(&self) -> impl Iterator<Item = (&'a String, RecordedFile<'a>)> {
        let files = self.record.files.iter();
        files.map(|(to, file)| (to, RecordedFile::of(file)))
    }

    fn is_unchanged(&self, to: &str, file: &RecordedFile) -> io::Result<bool> {
        let there = self.there(to)?;
        Ok(there.is_some_and(|there| sha(there) == file.sha256))
    }

    fn commit_of<'b>(&'b self, file: &RecordedFile<'b>) -> &'b str {
        file.commit.unwrap_or(&self.record.commit)
    }

    fn known(&self) -> impl Iterator<Item = &Old> + Clone {
        self.olds.values().flatten()
    }

    fn was_presets(&self, one: &Declaration) -> bool {
        let (key, value) = (key(one), plain(&one.value));
        self.known().any(|old| old.values.get(&key) == Some(&value))
    }
}

/// Places of the preset's files, in the order they were first named.
#[derive(Default)]
struct Picked {
    all: Vec<usize>,
    has: HashSet<usize>,
}

impl Picked {
    fn add(&mut self, file: usize) {
        if self.has.insert(file) {
            self.all.push(file);
        }
    }
}

/// What an update comes to.
struct Update<'a> {
    before: &'a Before<'a>,
    changes: Changes,
    /// What the record tells of each file afterwards.
    files: Map<String, Json>,
    kept: Vec<(String, Vec<u8>)>,
    kept_values: Vec<KeptValue>,
    /// What the project took out.
    removed: Vec<String>,
}

impl Update<'_> {
    fn put(&mut self, path: &str, after: impl Into<Vec<u8>>) {
        self.changes.set(Change {
            path: path.into(),
            after: Some(after.into()),
            read: None,
        });
    }

    /// A file of the project's stays as it is, at the version it was taken at.
    fn stays(&mut self, to: &str, file: &Map<String, Json>) {
        let mut entry = file.clone();
        let commit = entry.shift_remove("commit");
        let commit =
            commit.filter(|commit| commit.as_str().is_some_and(|commit| !commit.is_empty()));
        let is_records = commit.is_none();
        let record = self.before.record;
        entry.insert(
            "commit".into(),
            commit.unwrap_or_else(|| json!(record.commit)),
        );
        if is_records && record.uncommitted {
            entry.insert("uncommitted".into(), json!(true));
        }
        self.files.insert(to.into(), entry.into());
    }

    /// The preset's file goes in, or this text in its place.
    fn write(&mut self, file: usize, after: Option<String>) {
        let sent = &self.before.preset.files[file];
        let (bytes, sum) = &self.before.now[file];
        let entry = json!({ "from": sent.from, "sha256": sum });
        self.files.insert(sent.to.clone(), entry);
        self.put(
            &sent.to,
            after.map_or_else(|| bytes.clone(), String::into_bytes),
        );
    }

    fn bring(&mut self, at: usize, needed: bool) -> Result<(), Refusal> {
        let before = self.before;
        let file = &before.preset.files[at];
        let (bytes, sum) = &before.now[at];
        let Some(mine) = before.there(&file.to)? else {
            if let Some(origin) = before.by_origin.get(&file.from).filter(|_| !needed) {
                let to = origin["to"].as_str().unwrap_or_default();
                // taken out by the project, not moved by the preset
                if !before.is_there.contains(to) {
                    self.removed.push(to.into());
                    self.stays(to, origin);
                    return Ok(());
                }
            }
            self.write(at, None);
            return Ok(());
        };
        if *mine == **bytes {
            self.write(at, None);
            return Ok(());
        }
        let Some(entry) = before.record.files.get(&file.to) else {
            if is_scaffold(&mine) {
                self.write(at, None);
            } else {
                self.kept.push((file.to.clone(), bytes.clone()));
            }
            return Ok(());
        };
        let one = RecordedFile::of(entry);
        if sha(&mine) == one.sha256 {
            self.write(at, None);
            return Ok(());
        }
        let base = if is_value_file(file) {
            content_of_old(before.preset.folder, before.commit_of(&one), &one)?
        } else {
            None
        };
        if let Some(base) = base.filter(|base| !base.is_empty()) {
            let is_elsewhere =
                |one: &Declaration| before.declares.contains(&*one.name) && before.was_presets(one);
            let mine = text_of_bytes(&mine).unwrap_or_default();
            let next = String::from_utf8_lossy(bytes);
            if let Some(merged) = merge_values(&file.to, &base, mine, &next, is_elsewhere)? {
                self.kept_values.extend(merged.kept);
                self.write(at, Some(merged.text));
                return Ok(());
            }
        }
        if *sum == one.sha256 {
            let entry = json!({ "from": file.from, "sha256": one.sha256 });
            self.files.insert(file.to.clone(), entry);
            return Ok(());
        }
        self.kept.push((file.to.clone(), bytes.clone()));
        self.stays(&file.to, &json_map(entry));
        Ok(())
    }

    /// Whether the change puts a file where there is none.
    fn is_new(&self, to: &str) -> io::Result<bool> {
        Ok(self.changes.get(to).is_some() && self.before.there(to)?.is_none())
    }

    /// The project's value files and the preset's among these, as the change leaves them.
    fn value_files(&self, files: &[ValueFile], want: &Picked) -> Result<Vec<ValueFile>, Refusal> {
        let sent = want.all.iter().map(|&file| &self.before.preset.files[file]);
        let sent = sent.filter(|file| is_value_file(file)).map(|file| &file.to);
        let mut seen = HashSet::new();
        let all = files.iter().map(|one| &one.file).chain(sent);
        let all = all.filter(|file| seen.insert(*file));
        let after = all.filter_map(|file| Some((file.clone(), self.text_after(files, file)?)));
        value_files_of(after.collect())
    }

    fn text_after(&self, files: &[ValueFile], file: &str) -> Option<String> {
        match self.changes.get(file) {
            Some(change) => {
                let after = change.after.as_ref()?;
                Some(String::from_utf8_lossy(after).into_owned())
            }
            None => {
                let one = files.iter().find(|one| one.file == file)?;
                Some(one.text.clone())
            }
        }
    }

    /// A value brought one by one into the project's own file: the preset's where the project left it as it came.
    fn update_own_values(
        &mut self,
        own_files: &[&ValueFile],
        own: &HashMap<&str, Vec<Found>>,
        preset_files: &[ValueFile],
        preset_values: &[Value],
    ) -> Result<(), Refusal> {
        let before = self.before;
        let mut edits: HashMap<&str, Vec<Edit>> = HashMap::new();
        let mut add_to: HashMap<&str, Vec<Found>> = HashMap::new();
        for value in preset_values {
            let Some(mine) = own.get(value.name) else {
                continue;
            };
            if !before.known().any(|old| old.names.contains(value.name)) {
                continue;
            }
            let mut next: Vec<(String, Found)> = Vec::new();
            for found in holding(value) {
                let key = key(found.1);
                match next.iter_mut().find(|(one, _)| *one == key) {
                    Some((_, one)) => *one = found,
                    None => next.push((key, found)),
                }
            }
            let in_next = |one: &Declaration| {
                let key = key(one);
                let next = next.iter().find(|(other, _)| *other == key);
                next.map(|(_, found)| *found)
            };
            let is_same = |one: &Declaration| {
                let there = in_next(one).map_or("", |(_, there)| &there.value);
                plain(there) == plain(&one.value)
            };
            let has = |key: &String| mine.iter().any(|(_, one)| self::key(one) == *key);
            if mine.iter().all(|(_, one)| is_same(one)) && next.iter().all(|(key, _)| has(key)) {
                continue;
            }
            if let Some((_, changed)) = mine.iter().find(|(_, one)| !before.was_presets(one)) {
                let is_moved = next.iter().any(|(key, (_, one))| {
                    let value = plain(&one.value);
                    let mut known = before.known();
                    known.all(|old| old.values.get(key) != Some(&value))
                });
                if is_moved && !is_same(changed) {
                    let there = in_next(changed).map(|(_, there)| &*there.value);
                    self.kept_values.push(KeptValue {
                        name: value.name.into(),
                        mine: changed.value.clone(),
                        preset: there.or(value.value).unwrap_or_default().into(),
                    });
                }
                continue;
            }
            for (file, one) in mine {
                let edits = edits.entry(file).or_default();
                match in_next(one) {
                    None => edits.push(removal(text_in_all(own_files, file), &one.at)),
                    Some(_) if is_same(one) => {}
                    Some((from, there)) => {
                        let short = plain(&there.value);
                        let text = if length(&short) < 90 {
                            &*short
                        } else {
                            &text_in(preset_files, from)[there.value_at.clone()]
                        };
                        edits.push(Edit::new(one.value_at.clone(), text));
                    }
                }
            }
            let fresh = next.iter().filter(|(key, _)| !has(key));
            let fresh = fresh.map(|(_, found)| *found);
            add_to.entry(mine[0].0).or_default().extend(fresh);
        }
        for one in own_files {
            let edits = edits.remove(&*one.file).unwrap_or_default();
            let text = apply_edits(&one.text, edits);
            let now = ValueFile::new(one.file.clone(), text)?;
            let added = add_to.remove(&*one.file).unwrap_or_default();
            let (after, _) = add_rules(&now, &|from| text_in(preset_files, from), &added)?;
            if after != one.text {
                self.put(&one.file, after);
            }
        }
        Ok(())
    }
}

fn text_in_all<'a>(files: &[&'a ValueFile], file: &str) -> &'a str {
    let one = files.iter().find(|one| one.file == file);
    one.map_or("", |one| &one.text)
}

fn json_map(value: &Json) -> Map<String, Json> {
    value.as_object().cloned().unwrap_or_default()
}

/// What an update needs of a file: of an individually selected one only what is new, since it can already reference
/// values supplied by its host. Its local declarations and existing references are not new requirements of the preset.
fn new_needs(
    preset: &OpenPreset,
    root: &str,
    file: &Sent,
    partial: bool,
) -> Result<String, Refusal> {
    static FAMILY: LazyLock<Regex> = LazyLock::new(|| any_case(r"font-family\s*:[^;}]+"));
    let text = text_at(preset.root(), &file.from)?;
    if !partial {
        return Ok(text);
    }
    let old = text_at(root, &file.to)?;
    if !file.from.ends_with(".css") {
        return Ok(if text == old { String::new() } else { text });
    }
    let before = refs_of(&old);
    let names = refs_of(&text)
        .into_iter()
        .filter(|name| !before.contains(name));
    let families = FAMILY.find_iter(&text).map(|family| family.as_str());
    let families = families.filter(|family| !old.contains(family));
    Ok(names.chain(families).collect::<Vec<_>>().join(" "))
}

/// A note that names things, when there are any.
fn named(
    code: &'static str,
    list: Vec<String>,
    say: impl FnOnce(String) -> String,
) -> Option<Note> {
    let names = list.join(", ");
    (!list.is_empty()).then(|| note(code, say(names), list))
}

pub fn plan_update(
    project: &ProjectLayout,
    preset: &OpenPreset,
    value_file: Option<&str>,
) -> Result<Plan, Refusal> {
    project.need_design_system()?;
    let root = &*project.root;
    let record_read = read_bytes(root, RECORD_FILE)?;
    let map_read = read_bytes(root, MAP_FILE)?;
    let Some(record) = read_record(root)? else {
        let message = "The project took nothing from a preset: no design-system.json says so.";
        return Err(refuse("not_from_preset", message));
    };
    need_history(preset.folder)?;
    let sent = &preset.files;
    let preset_files = read_value_files(&preset.layout)?;
    let preset_values = read_values(&preset_files);
    let before = before_of(root, preset, &record, &preset_values)?;
    let listing = project_files(root)?;
    let present: Vec<&str> = listing.all.iter().map(String::as_str).collect();

    let selection = Selection::of(root, &record, preset)?;
    let partial = selection.partial;
    let mut want = Picked::default();
    (0..sent.len())
        .filter(|&file| selection.has(&sent[file]))
        .for_each(|file| want.add(file));
    add_moved(&before, partial, &mut want);

    let mut update = Update {
        before: &before,
        changes: Changes::default(),
        files: Map::new(),
        kept: Vec::new(),
        kept_values: Vec::new(),
        removed: Vec::new(),
    };
    for file in want.all.clone() {
        update.bring(file, false)?;
    }
    // each file that comes only now, with what names it
    let mut required: Vec<(usize, String)> = Vec::new();
    if partial {
        follow(&mut update, &mut want, &mut required)?;
    }
    let is_wanted = |part: &&PresetPart| part.files.iter().any(|file| want.has.contains(file));
    let parts: Vec<&PresetPart> = preset.parts.iter().filter(is_wanted).collect();

    // what the preset no longer has goes, unless something of the project's own still uses it
    let lands: HashSet<&str> = sent.iter().map(|file| &*file.to).collect();
    let mut places = project.places();
    places.extend(web_places());
    let mut gone: Vec<&String> = Vec::new();
    let mut going: Vec<&str> = Vec::new();
    for (to, file) in before.recorded() {
        let is_in_place = places.iter().any(|place| is_under(to, place));
        if is_in_place && before.is_there.contains(&**to) && !lands.contains(&**to) {
            gone.push(to);
            if before.is_unchanged(to, &file)? {
                going.push(to);
            }
        }
    }
    let own = present.iter().filter(|file| is_read(file));
    let own = own.filter(|file| update.changes.get(file).is_none() && !going.contains(file));
    let own: Vec<&str> = own.copied().collect();
    // what each of the project's own files names, nothing for one that is not there
    let users = each(&own, |file| {
        let there = before.there(file)?;
        let named = there.map(|there| {
            let text = text_of_bytes(&there).unwrap_or_default();
            let mut named = Named::default();
            if file.ends_with(".css") {
                named.add(&without_comments(text));
            } else {
                named.add(text);
            }
            named
        });
        Ok(named)
    });
    let users: Vec<Option<Named>> = users.into_iter().collect::<io::Result<_>>()?;
    let mut reach: Vec<&str> = Vec::new();
    for (file, users) in own.iter().zip(&users) {
        reach.extend(users.as_ref().map(|_| *file));
    }
    let mut all = present.clone();
    let taken = record.files.keys().map(String::as_str);
    let mut seen: HashSet<&str> = present.iter().copied().collect();
    all.extend(taken.filter(|to| before.is_there.contains(to) && seen.insert(to)));
    if !going.is_empty() {
        let imports = Imports::new(root, all)?;
        while let Some(file) = reach.pop() {
            let targets = if is_read(file) {
                imports.of(file)?
            } else {
                Vec::new()
            };
            for target in targets {
                if let Some(at) = going.iter().position(|one| *one == target) {
                    going.remove(at);
                    reach.push(target);
                }
            }
        }
    }
    for to in &going {
        update.changes.set(Change {
            path: (*to).into(),
            after: None,
            read: None,
        });
    }
    let dropped = gone.into_iter().filter(|to| !going.contains(&to.as_str()));
    let dropped: Vec<String> = dropped.cloned().collect();
    for to in &dropped {
        update.stays(to, &json_map(&record.files[to]));
    }

    // the values
    let before_files = read_value_files(project)?;
    let before_values = read_values(&before_files);
    let own_files = before_files.iter();
    let own_files: Vec<&ValueFile> = own_files
        .filter(|one| !record.files.contains_key(&one.file))
        .collect();
    let mut own_values: HashMap<&str, Vec<Found>> = HashMap::new();
    for one in &own_files {
        for declared in &one.sheet.declarations {
            let found = own_values.entry(&declared.name).or_default();
            found.push((&one.file, declared));
        }
    }
    update.update_own_values(&own_files, &own_values, &preset_files, &preset_values)?;

    // what the parts need that is not in the project yet
    let now = update.value_files(&before_files, &want)?;
    let declared: HashSet<String> = read_values(&now)
        .iter()
        .map(|one| one.name.into())
        .collect();
    let needs = {
        let is_part = |part: &PresetPart| parts.iter().any(|one| one.id == part.id);
        let has_part = |part: &PresetPart| -> Result<bool, Refusal> {
            if partial || is_part(part) {
                return Ok(true);
            }
            for file in files_under(root, &part.path)? {
                if !going.contains(&&*file)
                    && !is_scaffold(&before.there(&file)?.unwrap_or_default())
                {
                    return Ok(true);
                }
            }
            Ok(false)
        };
        let is_brought =
            |file: &usize| want.has.contains(file) && update.changes.get(&sent[*file].to).is_some();
        let mut asked: Vec<PresetPart> = parts.iter().map(|part| (*part).clone()).collect();
        if partial {
            for part in &mut asked {
                part.files.retain(is_brought);
            }
        }
        needs_of(
            preset,
            &preset_values,
            asked,
            &has_part,
            &|name| declared.contains(name),
            &|file| new_needs(preset, root, &sent[file], partial),
        )?
    };
    let Needs {
        values: needed,
        files: needed_files,
        ..
    } = &needs;
    let extra = &needs.parts[parts.len()..];
    let mut wanted: Vec<usize> = want.all.clone();
    for &file in extra.iter().flat_map(|part| &part.files) {
        update.bring(file, true)?;
    }
    for (file, user) in needed_files {
        wanted.push(*file);
        if want.has.contains(file) {
            continue;
        }
        update.bring(*file, false)?;
        if partial && update.is_new(&sent[*file].to)? {
            required.push((*file, user.clone()));
        }
    }
    wanted.extend(extra.iter().flat_map(|part| &part.files));

    // a value the preset no longer has, which the project's own files or values still name, becomes the project's
    let now = update.value_files(&before_files, &want)?;
    let now_values = read_values(&now);
    let needed_names: HashSet<&str> = needed.iter().map(|one| one.name).collect();
    let is_lost = |name: &str| {
        !declared.contains(name) && !needed_names.contains(name) && !own_values.contains_key(name)
    };
    let lost: Vec<&Value> = before_values
        .iter()
        .filter(|one| is_lost(one.name))
        .collect();
    let still = now_values.iter().flat_map(holding);
    let still = still.chain(own_values.values().flatten().copied());
    let referred: HashSet<&str> = still.flat_map(|(_, one)| refs_of(&one.value)).collect();
    let is_named = |name: &str| {
        let mut users = users.iter().flatten();
        referred.contains(name) || users.any(|one| one.has(name))
    };
    let mut carried: Vec<&Value> = Vec::new();
    carried.extend(lost.iter().filter(|one| is_named(one.name)));
    let mut at = 0;
    while let Some(&value) = carried.get(at) {
        for name in holding(value)
            .iter()
            .flat_map(|(_, one)| refs_of(&one.value))
        {
            let other = lost.iter().find(|one| one.name == name);
            if let Some(other) = other
                && carried.iter().all(|one| one.name != name)
            {
                carried.push(other);
            }
        }
        at += 1;
    }

    // fonts that come only now have to be loaded; how those it had are loaded is the project's
    let mut notes: Vec<Note> = Vec::new();
    let why = required
        .iter()
        .map(|(file, user)| format!("{} ({user})", sent[*file].to));
    notes.extend(named("needed_files", why.collect(), |why| {
        format!("These files are required by the files or values in parentheses: {why}.")
    }));
    let mut fonts: Vec<String> = Vec::new();
    let mut seen = HashSet::new();
    for file in wanted.iter().filter(|file| seen.insert(**file)) {
        let sheet = &sent[*file];
        if !sheet.is_font_sheet() || before.there(&sheet.to)?.is_some() {
            continue;
        }
        let served = sheet.served();
        let mut now = now.iter();
        if !is_loaded(root, served)? && !now.any(|one| without_comments(&one.text).contains(served))
        {
            fonts.push(served.into());
        }
    }
    let target = value_file_for(project, &before_files, value_file);
    let is_vite = target.is_some() && uses_vite(root)?;
    if !needed.is_empty() || !carried.is_empty() || !fonts.is_empty() && is_vite {
        let target = target.ok_or_else(|| need_value_file(project, "update_design_system"))?;
        let name = &target.file;
        let text = update.text_after(&before_files, name).unwrap_or_default();
        let found: Vec<Found> = needed.iter().flat_map(|value| holding(value)).collect();
        let now = ValueFile::new(name.clone(), text)?;
        let (text, left) = add_rules(&now, &|from| text_in(&preset_files, from), &found)?;
        notes.extend(not_brought(left));
        let found: Vec<Found> = carried.iter().flat_map(|value| holding(value)).collect();
        let now = ValueFile::new(name.clone(), text)?;
        let (mut text, _) = add_rules(&now, &|from| text_in(&before_files, from), &found)?;
        if is_vite {
            text = fonts
                .iter()
                .fold(text, |text, sheet| with_import(&text, sheet));
        }
        update.put(name, text);
    }
    if !is_vite {
        notes.extend(link_fonts(fonts));
    }

    let after_files = update.value_files(&before_files, &want)?;
    let restored = restored(&before, &before_files, &after_files)?;
    notes.extend(named("restored_values", restored, |names| {
        format!("These values deleted from preset files come back: {names}.")
    }));

    // the mirror holds what each value comes to
    let mirror = read_text(root, WEB_MIRROR)?;
    if let Some(mirror) = mirror
        .as_ref()
        .filter(|_| !record.files.contains_key(WEB_MIRROR))
    {
        let old: HashMap<&str, &Option<String>> = before_values
            .iter()
            .map(|one| (one.name, &one.resolved))
            .collect();
        let after = read_values(&after_files);
        let changed = after.iter().filter(|one| {
            one.resolved.is_some() && old.get(one.name).is_none_or(|old| **old != one.resolved)
        });
        let changed: Vec<MirrorChange> = changed.map(added).collect();
        if let Some((text, left)) = change_mirror(mirror, &changed) {
            if text != *mirror {
                update.put(WEB_MIRROR, text);
            }
            notes.extend(css_only(left, WEB_MIRROR));
        }
    }

    let is_in =
        |id: &str| parts.iter().any(|one| one.id == id) || extra.iter().any(|one| one.id == id);
    let mut fresh = new_parts(root, preset)?;
    fresh.retain(|id| !is_in(id));

    // a part of which nothing is left is out, as if deleted through the program
    let was_taken = |part: &&PresetPart| {
        let mut files = part.files.iter();
        !is_in(&part.id) && files.any(|&file| before.by_origin.contains_key(&sent[file].from))
    };
    let out = preset.parts.iter().filter(was_taken);
    let mut out: Vec<String> = out.map(|part| part.id.clone()).collect();
    let mut seen = HashSet::new();
    out.extend(
        update
            .removed
            .iter()
            .filter(|file| seen.insert(*file))
            .cloned(),
    );
    let come = extra.iter().map(|part| part.id.clone()).collect();
    let come = named("comes_with", come, |names| {
        format!("The newer version needs these parts, which come with it: {names}.")
    });
    if let Some(come) = come {
        notes.insert(0, come);
    }
    let kept = update.kept.iter().map(|(file, _)| file.clone()).collect();
    notes.extend(named("kept", kept, |files| {
        format!("These files the project changed, or has of its own, and they stay: {files}. `kept` shows what the preset has instead.")
    }));
    let kept = &update.kept_values;
    if !kept.is_empty() {
        let said = kept.iter().map(|KeptValue { name, mine, preset }| {
            format!("{name} ({mine}; the preset's is now {preset})")
        });
        let said = said.collect::<Vec<_>>().join(", ");
        let message = format!("These values the project changed, and they stay: {said}.");
        let names = kept.iter().map(|value| value.name.clone()).collect();
        notes.push(note("kept", message, names));
    }
    notes.extend(named("removed", out, |out| {
        format!("The project took these out, and they stay out: {out}.")
    }));
    notes.extend(named("new_parts", fresh, |parts| {
        format!("The newer version has parts this update does not bring: {parts}. Once it is written, create_part adds one of them by its id.")
    }));
    notes.extend(fonts_twice(root, preset, &update.changes)?);
    let still_used = dropped
        .into_iter()
        .chain(carried.iter().map(|value| value.name.into()));
    notes.extend(named("dropped", still_used.collect(), |used| {
        format!("The preset no longer has these. The project uses or changed them, so they stay as the project's: {used}.")
    }));

    let mut changes = written_down(
        project,
        &before,
        update.changes,
        &mut update.files,
        partial,
        &going,
    )?;
    // what the files held when the change was worked out from them
    for change in &mut changes {
        let path = &*change.path;
        let text = |text: Option<&String>| Some(text.cloned().unwrap_or_default().into_bytes());
        change.read = match (path, before.on_disk.get(path)) {
            (RECORD_FILE, _) => Some(record_read.clone().unwrap_or_default()),
            (MAP_FILE, _) => Some(map_read.clone().unwrap_or_default()),
            (_, Some(there)) => Some(there.clone().unwrap_or_default()),
            (WEB_MIRROR, _) => text(mirror.as_ref()),
            _ => {
                let one = before_files.iter().find(|one| one.file == path);
                one.and_then(|one| text(Some(&one.text)))
            }
        };
    }
    Ok(Plan {
        changes,
        places,
        notes,
        kept: Some(update.kept),
        ..Plan::default()
    })
}

fn before_of<'a>(
    root: &'a str,
    preset: &'a OpenPreset,
    record: &'a DesignRecord,
    preset_values: &[Value<'a>],
) -> Result<Before<'a>, Refusal> {
    let files = &preset.files;
    let now = each(files, |file| {
        let bytes = read_bytes(preset.root(), &file.from)?.unwrap_or_default();
        let sum = sha(&bytes);
        Ok((bytes, sum))
    });
    let recorded = record.files.keys().map(String::as_str);
    let on_disk = read_many(root, recorded.chain(files.iter().map(|file| &*file.to)))?;
    let origin = |(to, file): (&String, &Json)| {
        let mut origin = Map::from_iter([("to".into(), json!(to))]);
        origin.extend(json_map(file));
        (RecordedFile::of(file).from.to_owned(), origin)
    };
    let is_there = |to: &&str| on_disk.get(to).is_some_and(Option::is_some);
    let mut before = Before {
        root,
        preset,
        record,
        now: now.into_iter().collect::<io::Result<_>>()?,
        by_origin: record.files.iter().map(origin).collect(),
        is_there: record
            .files
            .keys()
            .map(String::as_str)
            .filter(is_there)
            .collect(),
        on_disk,
        olds: HashMap::new(),
        declares: preset_values.iter().map(|value| value.name).collect(),
    };
    for file in record.files.values() {
        let commit = RecordedFile::of(file).commit.unwrap_or(&record.commit);
        if !before.olds.contains_key(commit) {
            let old = values_at(preset.folder, commit)?;
            before.olds.insert(commit, old);
        }
    }
    Ok(before)
}

/// A moved file brings its new part only when the old one was taken whole.
fn add_moved(before: &Before, partial: bool, want: &mut Picked) {
    let preset = before.preset;
    let now = by_origin(&preset.files);
    let recorded = before.recorded();
    let moved = recorded
        .filter(|(to, file)| before.is_there.contains(&***to) && !now.contains_key(file.from));
    let moved: HashSet<&str> = moved.map(|(_, file)| file.sha256).collect();
    for (at, file) in preset.files.iter().enumerate() {
        if want.has.contains(&at)
            || before.by_origin.contains_key(&file.from)
            || !moved.contains(&*before.now[at].1)
        {
            continue;
        }
        let part = preset.parts.iter().find(|one| one.files.contains(&at));
        match part.filter(|_| !partial) {
            Some(part) => part.files.iter().for_each(|&file| want.add(file)),
            None => want.add(at),
        }
    }
}

/// Follows only definite references from the files that will actually be installed. Whole parts still take their other
/// parts through `needs_of`.
fn follow(
    update: &mut Update,
    want: &mut Picked,
    required: &mut Vec<(usize, String)>,
) -> Result<(), Refusal> {
    let Before { root, preset, .. } = update.before;
    let files = &preset.files;
    let sent = by_origin(files);
    let reads = Imports::sure(
        preset.root(),
        files.iter().map(|file| &*file.from).collect(),
    )?;
    let previous = Imports::sure(root, files.iter().map(|file| &*file.to).collect())?;
    let mut at = 0;
    while let Some(&file) = want.all.get(at) {
        at += 1;
        let file = &files[file];
        if update.changes.get(&file.to).is_none() || !is_read(&file.from) {
            continue;
        }
        let already = previous.of(&file.to)?;
        for target in reads.of(&file.from)? {
            let Some(&needed) = sent.get(target) else {
                continue;
            };
            let to = &*files[needed].to;
            if want.has.contains(&needed) || already.contains(&to) {
                continue;
            }
            want.add(needed);
            update.bring(needed, true)?;
            if update.is_new(to)? {
                required.push((needed, file.to.clone()));
            }
        }
    }
    Ok(())
}

/// The values the project deleted from a file of the preset that the change declares again: a removed declaration can
/// return in its own sheet, or elsewhere as something a part needs.
fn restored(before: &Before, was: &[ValueFile], now: &[ValueFile]) -> Result<Vec<String>, Refusal> {
    let keys = |one: &ValueFile| one.sheet.declarations.iter().map(key).collect();
    let prior: HashMap<&str, HashSet<String>> =
        was.iter().map(|one| (&*one.file, keys(one))).collect();
    let mut added: HashSet<String> = HashSet::new();
    for one in now {
        let prior = prior.get(&*one.file);
        let is_new = |key: &String| prior.is_none_or(|prior| !prior.contains(key));
        added.extend(one.sheet.declarations.iter().map(key).filter(is_new));
    }
    let mut restored: Vec<String> = Vec::new();
    for one in was {
        let Some(entry) = before.record.files.get(&one.file) else {
            continue;
        };
        let entry = RecordedFile::of(entry);
        if sha(&one.text) == entry.sha256 {
            continue;
        }
        let old = before.olds.get(before.commit_of(&entry));
        let base = old.and_then(|old| old.as_ref()?.texts.get(entry.from));
        let Some(base) = base.filter(|base| sha(base) == entry.sha256) else {
            continue;
        };
        for declared in read_css(base, &one.file)?.declarations {
            let key = key(&declared);
            if !prior[&*one.file].contains(&key)
                && added.contains(&key)
                && !restored.contains(&declared.name)
            {
                restored.push(declared.name);
            }
        }
    }
    Ok(restored)
}

/// The changes that change something, and the map and the record with them when there are any.
fn written_down(
    project: &ProjectLayout,
    before: &Before,
    changes: Changes,
    files: &mut Map<String, Json>,
    partial: bool,
    going: &[&str],
) -> Result<Vec<Change>, Refusal> {
    let (preset, record) = (before.preset, before.record);
    let is_held = |file: &&Sent| files.contains_key(&file.to);
    let held: Vec<&Sent> = preset.files.iter().filter(is_held).collect();
    let kinds = preset
        .map()
        .kinds()
        .map(|(kind, _)| (kind.to_owned(), json!({})));
    let mut map = Map::from_iter(kinds);
    let mut enter = |kind: &str, from: &str, to: Json| map[kind][from] = to;
    for (kind, entries) in &record.map {
        for (from, to) in entries.as_object().into_iter().flatten() {
            let mut files = files.values().map(|file| RecordedFile::of(file).from);
            if files.any(|file| is_under(file, from)) {
                enter(kind, from, to.clone());
            }
        }
    }
    if !partial {
        let held = (0..preset.files.len()).filter(|&at| files.contains_key(&preset.files[at].to));
        for (kind, entries) in entries_of(preset, held) {
            for (from, to) in json_map(&entries) {
                enter(&kind, &from, to);
            }
        }
    }
    for file in &held {
        let entries = json_map(&map[file.kind]);
        if !entries.keys().any(|entry| is_under(&file.from, entry)) {
            map[file.kind][&file.from] = json!(below(web_place(file.kind), &file.to));
        }
    }
    let taken = held.iter().filter(|file| changes.get(&file.to).is_some());
    let taken: Vec<&str> = taken.map(|file| &*file.from).collect();
    let commit = version_of(preset.folder)?;
    let mut source = json!({ "commit": commit, "preset": preset.folder.id });
    if !uncommitted(preset.root(), &taken)?.is_empty() {
        source["uncommitted"] = json!(true);
    }
    for file in files.values_mut().filter_map(Json::as_object_mut) {
        if file.get("commit").is_some_and(|of| *of == *commit) {
            file.shift_remove("commit");
        }
    }

    let mut real = Vec::new();
    for change in changes.into_all() {
        if before.there(&change.path)?.as_deref() != change.after.as_deref() {
            real.push(change);
        }
    }
    fn told(files: &Map<String, Json>) -> BTreeMap<&str, [&Json; 3]> {
        let told = files.iter().map(|(to, file)| {
            let told = ["from", "sha256", "commit"].map(|key| &file[key]);
            (&**to, told)
        });
        told.collect()
    }
    if real.is_empty() && told(files) == told(&record.files) {
        return Ok(real);
    }
    let mut next = record.json.clone();
    next.insert("source".into(), source);
    next.insert("map".into(), json!(map));
    next.insert("files".into(), listed(files.clone()).into());
    let mut put = |path: &str, after: String| {
        real.push(Change {
            path: path.into(),
            after: Some(after.into()),
            read: None,
        });
    };
    put(RECORD_FILE, json_text(&next));
    if project.layout == Layout::Mapped
        && let Some(own) = &project.map
    {
        let mut next = landed(&map);
        for (kind, entries) in own.kinds() {
            let kept = next.entry(kind).or_insert_with(|| json!({}));
            let mut kept = json_map(kept);
            kept.retain(|entry, _| !entries.keys().any(|folder| is_under(entry, folder)));
            for (entry, to) in entries.iter() {
                let mut files = before
                    .is_there
                    .iter()
                    .filter(|file| is_under(file, entry))
                    .peekable();
                if files.peek().is_none() || files.any(|file| !going.contains(file)) {
                    kept.insert(entry.clone(), json!(to));
                }
            }
            next.insert(kind.into(), kept.into());
        }
        let text = json_text(&next);
        if text != json_text(own) {
            put(MAP_FILE, text);
        }
    }
    Ok(real)
}
