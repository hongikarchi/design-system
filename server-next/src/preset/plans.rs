//! What `create_part` and `create_design_system` write (docs/SPEC.md, "Presets").

use super::bring_values::{add_rules, holding};
use super::closure::{needs_of, text_at};
use super::load_fonts::{names, uses_vite, with_import};
use super::presets::{OpenPreset, PresetPart};
use super::taking::{
    Taking, css_only, entries_of, fonts_twice, is_own, landed, link_fonts, need_value_file,
    not_brought, note, recorded_hash, sha, value_file_for,
};
use crate::errors::{Refusal, refuse, refuse_all};
use crate::js::pattern::pattern;
use crate::project::files::{Kind, files_under, kind_of, read_bytes, read_text};
use crate::project::layout::{Layout, MAP_FILE, ProjectLayout, WEB_MIRROR, WEB_PLACES, WEB_VALUES};
use crate::project::mirror::{MirrorChange, change_mirror};
use crate::project::parts::part_files;
use crate::project::record::map_with;
use crate::project::values::{Found, Value, ValueFile, read_value_files, read_values};
use crate::write::writes::{Change, Note, Plan};
use regex::Regex;
use serde_json::json;
use std::collections::{HashMap, HashSet};
use std::sync::LazyLock;

const WEB_MIRROR_TEST: &str = "src/tokens/tokens.test.ts";

/// The files of the project that a preset's part reads in one it has already, and that are not the preset's.
struct Differing {
    /// As the project took them.
    as_taken: Vec<String>,
    own: Vec<String>,
}

/// Adds one part with what it needs and the project lacks.
pub fn plan_part(
    project: &ProjectLayout,
    preset: &OpenPreset,
    part_id: &str,
    value_file: Option<&str>,
) -> Result<Plan, Refusal> {
    project.need_design_system()?;
    let root = &*project.root;
    let asked = preset.parts.iter();
    let asked = asked
        .into_iter()
        .find(|part| part.id == part_id && part.offered);
    let asked = asked.ok_or_else(|| {
        let message = format!("The preset has no part {part_id}.");
        refuse_all("part_not_found", message, vec![part_id.into()]).then(&["get_preset"])
    })?;
    let own = part_files(project)?.into_iter();
    let own: HashMap<String, Vec<String>> = own.map(|part| (part.id, part.files)).collect();
    // a part is there with a file the project lists for it, or one lying where it would land
    let has_part = |part: &PresetPart| -> Result<bool, Refusal> {
        let mut files = own.get(&part.id).cloned().unwrap_or_default();
        files.extend(files_under(root, &part.path)?);
        for file in files.iter().filter(|file| !file.ends_with("/.gitkeep")) {
            if is_own(root, file)? {
                return Ok(true);
            }
        }
        Ok(false)
    };
    if has_part(asked)? {
        let message = format!("The project already has the part {part_id}.");
        return Err(refuse_all("part_exists", message, vec![part_id.into()]));
    }

    let files = read_value_files(project)?;
    let before = read_values(&files);
    let known: HashMap<&str, &Value> = before.iter().map(|value| (value.name, value)).collect();
    let preset_files = read_value_files(&preset.layout)?;
    let preset_values = read_values(&preset_files);
    let needs = needs_of(
        preset,
        &preset_values,
        vec![asked.clone()],
        &has_part,
        &|name| known.contains_key(name),
        &|file| text_at(preset.root(), &preset.files[file].from),
    )?;

    let mut taking = Taking::new(root, preset);
    let of_parts = needs.parts.iter().flat_map(|part| &part.files);
    let of_values = needs.files.iter().map(|(file, _)| file);
    let sent: Vec<usize> = of_parts.chain(of_values).copied().collect();
    taking.put(&sent, &[])?;
    taking.clear()?;
    let mut notes = Vec::new();
    let others: Vec<String> = needs.parts[1..]
        .iter()
        .map(|part| part.id.clone())
        .collect();
    if !others.is_empty() {
        let named = others.join(", ");
        let message = format!("It needs these parts, which come with it: {named}.");
        notes.push(note("comes_with", message, others));
    }
    // every part the project has that is read on the way, not only those the new one imports itself
    let brought: HashSet<&str> = needs.parts.iter().map(|part| &*part.id).collect();
    for part in preset
        .parts
        .iter()
        .filter(|part| !brought.contains(&*part.id))
    {
        let read = part.files.iter().map(|&file| &preset.files[file]);
        let read = read.filter(|file| needs.read.contains(&*file.from));
        let mut differing = Differing {
            as_taken: Vec::new(),
            own: Vec::new(),
        };
        for file in read {
            let there = read_bytes(root, &file.to)?;
            if there == read_bytes(preset.root(), &file.from)? {
                continue;
            }
            let recorded = recorded_hash(root, &file.to)?;
            let is_as_taken = there.is_some_and(|there| recorded == Some(sha(there)));
            let differing = if is_as_taken {
                &mut differing.as_taken
            } else {
                &mut differing.own
            };
            differing.push(file.to.clone());
        }
        let Differing { as_taken, own } = differing;
        if !own.is_empty() {
            let (id, named) = (&part.id, own.join(", "));
            let message = format!(
                "It reads these files of {id}. The project's own are kept, and they are not the same as the preset's: {named}."
            );
            notes.push(note("kept", message, own));
        }
        if !as_taken.is_empty() {
            let named = as_taken.join(", ");
            let message = format!(
                "The preset is at another version than the one the project took, and {part_id} reads files that differ: {named}. Bring the preset's version first, then add the part."
            );
            return Err(refuse_all("older_version", message, as_taken));
        }
    }

    let mut places = project.places();
    let file = value_file_for(project, &files, value_file);
    if !needs.values.is_empty() {
        let file = file.ok_or_else(|| need_value_file(project, "create_part"))?;
        let found: Vec<Found> = needs
            .values
            .iter()
            .flat_map(|value| holding(value))
            .collect();
        let (text, left) = add_rules(file, &|from| text_in(&preset_files, from), &found)?;
        let changed = ValueFile::new(file.file.clone(), text)?;
        taking
            .changes
            .set(change(&file.file, &changed.text, Some(file.text.clone())));
        notes.extend(not_brought(left));
        let now = files.iter().map(|one| {
            if one.file == changed.file {
                &changed
            } else {
                one
            }
        });
        let names: HashSet<&str> = needs.values.iter().map(|value| value.name).collect();
        let after = read_values(now);
        let mirrored = after.iter();
        let mirrored = mirrored.filter(|one| names.contains(one.name) && one.resolved.is_some());
        let mirrored: Vec<MirrorChange> = mirrored.map(added).collect();
        if let Some(mirror) = read_text(root, WEB_MIRROR)?
            && let Some((text, left)) = change_mirror(&mirror, &mirrored)
        {
            taking.changes.set(change(WEB_MIRROR, &text, Some(mirror)));
            notes.extend(css_only(left, WEB_MIRROR));
        }
    }
    let fonts = taking.unloaded_fonts()?;
    let has_fonts = !fonts.is_empty();
    match file {
        Some(file) if has_fonts && uses_vite(root)? => {
            let now = taking.changes.get(&file.file);
            let now = now.and_then(|change| change.after.clone());
            let now = now.map(|now| String::from_utf8_lossy(&now).into_owned());
            let now = now.unwrap_or_else(|| file.text.clone());
            let after = fonts
                .iter()
                .fold(now, |text, sheet| with_import(&text, sheet));
            taking
                .changes
                .set(change(&file.file, &after, Some(file.text.clone())));
        }
        _ => notes.extend(link_fonts(fonts)),
    }
    let different = needs.known.iter().filter_map(|value| {
        let own = &known[value.name].resolved;
        let said = |resolved: &Option<String>| resolved.clone().unwrap_or_else(|| "null".into());
        (*own != value.resolved).then(|| {
            let (own, theirs) = (said(own), said(&value.resolved));
            let said = format!("{} ({own}; the preset's is {theirs})", value.name);
            (said, value.name.to_owned())
        })
    });
    let (different, names): (Vec<String>, Vec<String>) = different.unzip();
    if !names.is_empty() {
        let different = different.join(", ");
        let message = format!("Values the project has already are kept as they are: {different}.");
        notes.push(note("kept", message, names));
    }

    let entries = entries_of(preset, taking.taken.iter().map(|(file, _)| *file));
    taking.record(&entries)?;
    if project.layout == Layout::Mapped {
        // the parts land where the web template has them, so that they find each other, and the map names them there
        places.extend(web_places());
        let read = read_text(root, MAP_FILE)?;
        let after = map_with(root, &landed(&entries))?;
        taking.changes.set(change(MAP_FILE, &after, read));
    }
    notes.extend(taking.kept_note());
    if has_fonts {
        notes.extend(fonts_twice(root, preset, &taking.changes)?);
    }
    Ok(Plan {
        changes: taking.changes.into_all(),
        places,
        notes,
        ..Plan::default()
    })
}

fn change(path: &str, after: &str, read: Option<String>) -> Change {
    Change {
        path: path.into(),
        after: Some(after.into()),
        read: Some(read.unwrap_or_default().into()),
    }
}

/// What a value comes to, put into the mirror when it is not there.
pub fn added<'a>(value: &'a Value) -> MirrorChange<'a> {
    MirrorChange {
        name: value.name,
        resolved: value.resolved.clone(),
        add: true,
    }
}

pub fn web_places() -> impl Iterator<Item = String> {
    WEB_PLACES.iter().map(|(_, place)| (*place).into())
}

/// The text of one of these files.
pub fn text_in<'a>(files: &'a [ValueFile], file: &str) -> &'a str {
    let one = files.iter().find(|one| one.file == file);
    one.map_or("", |one| &one.text)
}

const EMPTY_VALUES: &str = "/* The values of the project. A value is added under :root; tokens.ts holds the same values for code. */
:root {
}
";
const EMPTY_MIRROR: &str =
    "// The same values as tokens.css, for code that needs them as numbers or strings.
export const tokens = {} as const;

export type Tokens = typeof tokens;
";

/// What the program writes nowhere but a person should: outside the places of a design system.
fn to_do(root: &str, what: &str) -> Result<Option<Note>, Refusal> {
    // `^` of a line, as JavaScript tells one
    static NOT_SET: LazyLock<Regex> =
        LazyLock::new(|| pattern(r"(?:^|[\n\r\u2028\u2029])Design system: not set\b"));
    let file = "docs/DESIGN.md";
    let text = read_text(root, file)?.unwrap_or_default();
    Ok(NOT_SET.is_match(&text).then(|| Note {
        code: "design_doc",
        message: format!("{file} still says \"Design system: not set\": {what}."),
        list: vec![file.into()],
    }))
}

fn need_no_design_system(project: &ProjectLayout) -> Result<(), Refusal> {
    if project.design_system {
        let message = "The project has a design system already.";
        return Err(refuse("has_design_system", message));
    }
    Ok(())
}

/// Whether a mirror is none, or the web template's placeholder.
fn is_placeholder(mirror: Option<&String>) -> bool {
    mirror.is_none_or(|text| text.starts_with("// Design system: not set"))
}

/// The web template's places with no values in them yet, ready for `create_value` and `create_part`.
pub fn plan_empty(project: &ProjectLayout) -> Result<Plan, Refusal> {
    need_no_design_system(project)?;
    let root = &project.root;
    let values = read_text(root, WEB_VALUES)?;
    let mut changes = vec![change(WEB_VALUES, EMPTY_VALUES, values)];
    let mirror = read_text(root, WEB_MIRROR)?;
    if is_placeholder(mirror.as_ref()) && kind_of(root, "tsconfig.json")? == Some(Kind::File) {
        changes.push(change(WEB_MIRROR, EMPTY_MIRROR, mirror));
    }
    let mut notes = Vec::new();
    if project.layout == Layout::Web {
        notes.push(Note {
            code: "placeholders_go",
            message: "The web template's placeholder values go; what uses them shows without them until values of the same names are added.".into(),
            list: vec![WEB_VALUES.into()],
        });
    }
    notes.extend(to_do(root, "say there that the project has its own")?);
    Ok(Plan {
        changes,
        places: web_places().collect(),
        notes,
        ..Plan::default()
    })
}

/// The whole preset.
pub fn plan_whole(project: &ProjectLayout, preset: &OpenPreset) -> Result<Plan, Refusal> {
    need_no_design_system(project)?;
    let root = &*project.root;
    let is_typed = kind_of(root, "tsconfig.json")? == Some(Kind::File);
    let mirror = read_text(root, WEB_MIRROR)?;
    let placeholders: &[&str] = match project.layout {
        Layout::Web if is_placeholder(mirror.as_ref()) => {
            &[WEB_VALUES, WEB_MIRROR, WEB_MIRROR_TEST]
        }
        Layout::Web => &[WEB_VALUES],
        _ => &[],
    };
    let mut taking = Taking::new(root, preset);
    let fits = |file: &usize| {
        is_typed || ![WEB_MIRROR, WEB_MIRROR_TEST].contains(&&*preset.files[*file].to)
    };
    let sent: Vec<usize> = (0..preset.files.len()).filter(fits).collect();
    taking.put(&sent, placeholders)?;
    taking.clear()?;
    let map = json!(preset.map());
    taking.record(map.as_object().expect("a map is an object"))?;
    let mut unloaded = Vec::new();
    for sheet in taking.unloaded_fonts()? {
        let mut comes = false;
        if uses_vite(root)? {
            for (file, _) in &taking.taken {
                comes = comes || names(preset.root(), &preset.files[*file].from, &sheet)?;
            }
        }
        if !comes {
            unloaded.push(sheet);
        }
    }
    let mut notes = Vec::from_iter(taking.kept_note());
    notes.extend(link_fonts(unloaded));
    notes.extend(fonts_twice(root, preset, &taking.changes)?);
    let what = format!("write the preset's name there, \"{}\"", preset.folder.name);
    notes.extend(to_do(root, &what)?);
    Ok(Plan {
        changes: taking.changes.into_all(),
        places: web_places().collect(),
        notes,
        ..Plan::default()
    })
}
