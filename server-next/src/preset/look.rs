//! What `update_look` writes (docs/SPEC.md, "The look of a project"): the look's name on the <html> tag of the project's
//! page, and the look's file where the project lacks it or has it as an older version brought it.

use super::closure::follow_refs;
use super::load_fonts::with_import;
use super::plans::add_values;
use super::presets::{OpenPreset, PresetFolder, Sent, open_preset, preset_of};
use super::taking::{Taking, need_value_file, recorded_hash, sha, value_file_for};
use crate::errors::{Refusal, refuse, refuse_all};
use crate::js::path::{folder_of, relative};
use crate::js::pattern::{any_case, pattern};
use crate::project::css::without_comments;
use crate::project::edit_css::{Edit, apply_edits};
use crate::project::files::{each, ends_in, is_under, read_bytes, read_text};
use crate::project::git::project_files;
use crate::project::imports::Imports;
use crate::project::layout::{ProjectLayout, web_place};
use crate::project::record::read_record;
use crate::project::values::{read_value_files, read_values, refs_of};
use crate::write::writes::{Change, Plan};
use regex::Regex;
use serde_json::{Map, Value, json};
use std::collections::HashSet;
use std::ops::Range;
use std::sync::LazyLock;

/// The one page the program writes into, and only the one attribute of its <html> tag.
const PAGE: &str = "index.html";
/// The look without a file of its own: the page then names none.
const DEFAULT_LOOK: &str = "default";

/// The looks a preset can dress a project in, each by its name. `sample` is for a check of the parts alone.
fn looks_of<'a>(preset: &'a OpenPreset) -> Vec<(&'a str, usize)> {
    static FILE: LazyLock<Regex> =
        LazyLock::new(|| pattern(r"^src\/tokens\/ui\/themes\/([\w-]+)\.css$"));
    let named = preset.files.iter().enumerate().filter_map(|(at, file)| {
        let name = FILE.captures(&file.to)?.get(1)?.as_str();
        (name != "sample").then_some((name, at))
    });
    named.collect()
}

fn by_hand(reason: &'static str, message: String) -> Refusal {
    Refusal {
        reason: Some(reason),
        ..refuse_all("page_by_hand", message, vec![PAGE.into()])
    }
}

/// The attribute of the tag that names a look.
struct Named {
    at: Range<usize>,
    /// Between its quotes; nothing when it has no value at all.
    value: Option<Range<usize>>,
}

/// The <html> tag of a page.
struct Page {
    /// `default` when it names none.
    look: String,
    named: Option<Named>,
    /// Where another attribute goes.
    end: usize,
}

impl Page {
    /// The edit that names another look; nothing when the page says so already.
    fn to_name(&self, look: &str) -> Option<Edit> {
        if look == self.look {
            return None;
        }
        Some(match &self.named {
            Some(named) if look == DEFAULT_LOOK => Edit::new(named.at.clone(), ""),
            Some(Named {
                value: Some(value), ..
            }) => Edit::new(value.clone(), look),
            Some(Named { at, value: None }) => Edit::new(at.end..at.end, format!("=\"{look}\"")),
            None => Edit::new(self.end..self.end, format!(" data-theme=\"{look}\"")),
        })
    }
}

/// Reads the <html> tag of a page. Refuses where the program could not be sure of what it writes.
fn read_page(text: Option<&str>, looks: &[(&str, usize)]) -> Result<Page, Refusal> {
    // what is read over before the tag is looked for, and the tag itself
    static PIECE: LazyLock<Regex> = LazyLock::new(|| {
        any_case(
            r"<!--[\s\S]*?(?:-->|$)|<script\b[\s\S]*?(?:<\/script|$)|<style\b[\s\S]*?(?:<\/style|$)|<title\b[\s\S]*?(?:<\/title|$)|<textarea\b[\s\S]*?(?:<\/textarea|$)|<html[\s\/>]",
        )
    });
    static ATTRIBUTE: LazyLock<Regex> = LazyLock::new(|| {
        pattern(r#"^\s+([^\s"'<>\/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?"#)
    });
    // a mark of what fills a page in before it is sent: the tag may then be another one than it reads here
    static TEMPLATE: LazyLock<Regex> = LazyLock::new(|| pattern(r"[{}]|<[%?]|%\w+%"));
    static CLOSE: LazyLock<Regex> = LazyLock::new(|| pattern(r"^\s*>"));
    let text =
        text.ok_or_else(|| by_hand("no_page", format!("The project has no {PAGE} at its root.")))?;
    let mut tags = Vec::new();
    let mut before = String::new();
    let mut from = 0;
    for found in PIECE.find_iter(text) {
        if tags.is_empty() {
            before.push_str(&text[from..found.start()]);
        }
        from = found.end();
        if found.as_str().as_bytes()[1].eq_ignore_ascii_case(&b'h') {
            tags.push(found.start());
        }
    }
    let start = match tags[..] {
        [] => return Err(by_hand("no_tag", format!("{PAGE} has no <html> tag."))),
        [start] => start,
        _ => {
            let message = format!("{PAGE} has several <html> tags.");
            return Err(by_hand("several_tags", message));
        }
    };
    let close = text[start..].find('>');
    let close = close.map_or(text.len(), |close| start + close + 1);
    if TEMPLATE.is_match(&(before + &text[start..close])) {
        let message = format!("The <html> tag of {PAGE} is filled in by a template.");
        return Err(by_hand("templated", message));
    }
    let mut page = Page {
        look: DEFAULT_LOOK.into(),
        named: None,
        end: start + "<html".len(),
    };
    while let Some(one) = ATTRIBUTE.captures(&text[page.end..]) {
        let at = page.end..page.end + one[0].len();
        let name = one[1].to_lowercase();
        let other = || {
            let said = crate::js::text::trim(&one[0]);
            let message =
                format!("The <html> tag of {PAGE} says {said}, which is none of the looks.");
            by_hand("other_value", message)
        };
        if name == "data-mode" {
            return Err(other());
        }
        if name == "data-theme" {
            let value = one.iter().skip(2).flatten().next();
            let look = value.map_or("", |value| value.as_str());
            let is_known =
                ["", DEFAULT_LOOK].contains(&look) || looks.iter().any(|(name, _)| *name == look);
            if page.named.is_some() || !is_known {
                return Err(other());
            }
            if !look.is_empty() {
                page.look = look.into();
            }
            page.named = Some(Named {
                at: at.clone(),
                value: value.map(|value| at.start + value.start()..at.start + value.end()),
            });
        }
        page.end = at.end;
    }
    if !CLOSE.is_match(&text[page.end..]) {
        let message = format!("The <html> tag of {PAGE} cannot be read.");
        return Err(by_hand("no_tag", message));
    }
    Ok(page)
}

/// The look a project's page names, or why the program cannot tell.
pub fn look_of(root: &str, preset: &OpenPreset) -> Value {
    let page = read_text(root, PAGE).and_then(|text| read_page(text.as_deref(), &looks_of(preset)));
    match page {
        Ok(page) => json!({ "id": page.look }),
        Err(problem) => json!({ "id": null, "problem": problem }),
    }
}

pub fn plan_look(
    project: &ProjectLayout,
    presets: &[PresetFolder],
    look: &str,
    value_file: Option<&str>,
) -> Result<Plan, Refusal> {
    project.need_design_system()?;
    let root = &*project.root;
    let record = read_record(root)?.ok_or_else(|| {
        let message = "The project took nothing from a preset: no design-system.json says so.";
        refuse("not_from_preset", message)
    })?;
    let id = record.json["source"]["preset"].as_str();
    let folder = preset_of(presets, &record.commit, id)?.ok_or_else(|| {
        let message = "The recorded commit is not in the installed preset history. The program cannot tell which looks fit the project.";
        refuse_all("preset_version_unknown", message, vec![record.commit.clone()])
    })?;
    let preset = open_preset(folder)?;
    let looks = looks_of(&preset);
    let sent = looks.iter().find(|(name, _)| *name == look);
    if sent.is_none() && look != DEFAULT_LOOK {
        let names = looks.iter().map(|(name, _)| (*name).to_owned());
        let names: Vec<String> = std::iter::once(DEFAULT_LOOK.into()).chain(names).collect();
        let message = format!("There is no look \"{look}\": {}.", names.join(", "));
        return Err(refuse_all("look_not_found", message, names));
    }

    let text = read_text(root, PAGE)?;
    let edit = read_page(text.as_deref(), &looks)?.to_name(look);
    let mut taking = Taking::new(root, &preset);
    if let (Some(edit), Some(text)) = (edit, text) {
        let after = apply_edits(&text, vec![edit]);
        taking.changes.set(change(PAGE, after, text));
    }
    let mut places = project.places();
    places.push(PAGE.into());
    let mut notes = Vec::new();
    if let Some(&(_, at)) = sent {
        let sent = &preset.files[at];
        places.push(sent.to.clone());
        let there = read_bytes(root, &sent.to)?;
        let recorded = recorded_hash(root, &sent.to)?;
        let as_taken = there.is_some_and(|there| recorded == Some(sha(there)));
        let replace = [&*sent.to];
        taking.put(&[at], if as_taken { &replace } else { &[] })?;
        if taking.changes.get(&sent.to).is_some() {
            taking.record(&entry_of(record.map.get("tokens"), sent))?;
        }
        notes.extend(taking.kept_note());

        let files = read_value_files(project)?;
        let file = value_file_for(project, &files, value_file);
        let listing = project_files(root)?;
        let all = listing.all.iter().map(String::as_str);
        let imports = Imports::sure(root, all.chain([&*sent.to]).collect())?;
        // Only a stylesheet loads it for the page: a test that names the whole folder reads the file too.
        let is_style = |one: &&String| ends_in(one, &["css", "scss", "sass", "less"]);
        let all: Vec<&String> = listing.all.iter().filter(is_style).collect();
        let imported: Result<Vec<bool>, Refusal> =
            each(&all, |one| Ok(imports.of(one)?.contains(&&*sent.to)))
                .into_iter()
                .collect();
        let is_imported = imported?.contains(&true);
        static DECLARED: LazyLock<Regex> = LazyLock::new(|| pattern(r"(--[\w-]+)\s*:"));
        let css = read_text(preset.root(), &sent.from)?.unwrap_or_default();
        let css = without_comments(&css);
        let own = read_values(&files);
        let mut has: HashSet<&str> = own.iter().map(|value| value.name).collect();
        let declared = DECLARED.captures_iter(&css);
        has.extend(declared.filter_map(|one| Some(one.get(1)?.as_str())));
        let named: HashSet<&str> = refs_of(&css).into_iter().collect();
        let preset_files = read_value_files(&preset.layout)?;
        let values = read_values(&preset_files);
        let lacking = values.iter();
        let mut lacking = lacking
            .filter(|value| named.contains(value.name) && !has.contains(value.name))
            .collect();
        follow_refs(&values, &mut lacking, &|name| has.contains(name));
        if !lacking.is_empty() || !is_imported {
            let file = file.ok_or_else(|| need_value_file(project, "update_look"))?;
            if !lacking.is_empty() {
                notes.extend(add_values(
                    root,
                    &files,
                    file,
                    &preset_files,
                    &lacking,
                    &mut taking.changes,
                )?);
            }
            if !is_imported {
                let now = taking.changes.text_of(file);
                let address = relative(folder_of(&file.file), &sent.to);
                let address = if address.starts_with('.') {
                    address
                } else {
                    format!("./{address}")
                };
                let after = with_import(&now, &address);
                taking
                    .changes
                    .set(change(&file.file, after, file.text.clone()));
            }
        }
    }
    Ok(Plan {
        changes: taking.changes.into_all(),
        places,
        notes,
        ..Plan::default()
    })
}

fn change(path: &str, after: String, read: String) -> Change {
    Change {
        path: path.into(),
        after: Some(after.into()),
        read: Some(read.into()),
    }
}

/// The entry of the record's map that brings the look's file, when none there does: a newer version brings it then.
fn entry_of(tokens: Option<&Value>, Sent { from, to, .. }: &Sent) -> Map<String, Value> {
    let mut entries = Map::new();
    let tokens = tokens.and_then(Value::as_object);
    if !tokens.is_some_and(|tokens| tokens.keys().any(|one| is_under(from, one))) {
        let to = relative(web_place("tokens"), to);
        entries.insert("tokens".into(), json!({ from.as_str(): to }));
    }
    entries
}
