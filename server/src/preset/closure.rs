//! What a part of a preset needs (docs/SPEC.md, "Presets"): the parts it imports, the values they use, the values those
//! refer to, and the fonts and pictures they name, each followed to the end.

use super::bring_values::holding;
use super::presets::{OpenPreset, PresetPart};
use crate::errors::Refusal;
use crate::js::pattern::pattern;
use crate::js::text::trim;
use crate::project::css::without_comments;
use crate::project::files::{ends_in, is_read, read_bytes, text_of};
use crate::project::imports::Imports;
use crate::project::values::{Value, refs_of};
use regex::Regex;
use std::collections::{HashMap, HashSet};
use std::sync::LazyLock;

pub struct Needs<'a> {
    /// The parts asked for first, then those they need.
    pub parts: Vec<PresetPart>,
    pub values: Vec<&'a Value<'a>>,
    /// The values they use that the project has already, as the preset has them.
    pub known: Vec<&'a Value<'a>>,
    /// Fonts and pictures, each with the part file or value that names it.
    pub files: Vec<(usize, String)>,
    /// Every file of the preset the parts read, also in the parts the project has: from the preset's root.
    pub read: HashSet<&'a str>,
}

/// The text of a file that can name a value, a stylesheet's without its comments; empty for any other.
pub fn text_at(root: &str, file: &str) -> Result<String, Refusal> {
    if !is_read(file) {
        return Ok(String::new());
    }
    let text = read_bytes(root, file)?.and_then(text_of);
    let text = text.unwrap_or_default();
    Ok(if ends_in(file, &["css", "scss", "sass", "less"]) {
        without_comments(&text)
    } else {
        text
    })
}

/// Every custom property a text names, and the beginnings of those a script puts together (`--color-${tone}`).
#[derive(Default)]
pub struct Named {
    names: HashSet<String>,
    starts: Vec<String>,
}

impl Named {
    pub fn add(&mut self, text: &str) {
        static NAME: LazyLock<Regex> = LazyLock::new(|| pattern(r"--[\w-]+"));
        static START: LazyLock<Regex> = LazyLock::new(|| pattern(r"(--[\w-]+)\$\{"));
        let names = NAME.find_iter(text).map(|name| name.as_str().to_owned());
        self.names.extend(names);
        let starts = START.captures_iter(text).map(|start| start[1].to_owned());
        self.starts.extend(starts);
    }

    pub fn has(&self, name: &str) -> bool {
        self.names.contains(name) || self.starts.iter().any(|start| name.starts_with(&**start))
    }
}

/// Adds to `values` those they refer to, to the end, without the ones the project has.
pub fn follow_refs<'a>(
    all: &'a [Value<'a>],
    values: &mut Vec<&'a Value<'a>>,
    has_value: &dyn Fn(&str) -> bool,
) {
    let by_name: HashMap<&str, &Value> = all.iter().map(|value| (value.name, value)).collect();
    let mut brought: HashSet<&str> = values.iter().map(|value| value.name).collect();
    let mut at = 0;
    while let Some(&value) = values.get(at) {
        for name in holding(value)
            .iter()
            .flat_map(|(_, one)| refs_of(&one.value))
        {
            if let Some(other) = by_name.get(name)
                && !has_value(name)
                && brought.insert(other.name)
            {
                values.push(other);
            }
        }
        at += 1;
    }
}

/// `all` is every value of the preset. `has_part` and `has_value` say what the project has already: it is not brought,
/// and not followed further. `part_text` gives the text a file of a part is read for.
pub fn needs_of<'a>(
    preset: &'a OpenPreset<'a>,
    all: &'a [Value<'a>],
    asked: Vec<PresetPart>,
    has_part: &dyn Fn(&PresetPart) -> Result<bool, Refusal>,
    has_value: &dyn Fn(&str) -> bool,
    part_text: &dyn Fn(usize) -> Result<String, Refusal>,
) -> Result<Needs<'a>, Refusal> {
    static FAMILY: LazyLock<Regex> = LazyLock::new(|| pattern(r#"font-family:\s*['"]?([^'";}]+)"#));
    let root = preset.root();
    let files = &preset.files;
    let sent = files.iter().map(|file| &*file.from).collect();
    let imports = Imports::sure(root, sent)?;
    let imports_of = |file: &str| {
        if is_read(file) {
            imports.of(file)
        } else {
            Ok(Vec::new())
        }
    };
    let mut owner: HashMap<&str, &PresetPart> = HashMap::new();
    for part in &preset.parts {
        owner.extend(part.files.iter().map(|&file| (&*files[file].from, part)));
    }
    let mut parts = asked;
    let mut looked_at: HashSet<&str> = HashSet::new();
    let mut at = 0;
    while let Some(part) = parts.get(at) {
        for file in part.files.clone() {
            for target in imports_of(&files[file].from)? {
                let Some(&other) = owner.get(target) else {
                    continue;
                };
                let is_there = parts.iter().any(|part| part.id == other.id);
                if !is_there && looked_at.insert(&other.id) && !has_part(other)? {
                    parts.push(other.clone());
                }
            }
        }
        at += 1;
    }

    let of_parts = parts.iter().flat_map(|part| &part.files);
    let mut reach: Vec<&str> = of_parts.map(|&file| &*files[file].from).collect();
    let mut read: HashSet<&str> = reach.iter().copied().collect();
    while let Some(from) = reach.pop() {
        reach.extend(
            imports_of(from)?
                .into_iter()
                .filter(|file| read.insert(file)),
        );
    }

    let mut sources: Vec<(&str, String)> = Vec::new();
    for &file in parts.iter().flat_map(|part| &part.files) {
        sources.push((&files[file].to, part_text(file)?));
    }
    // any naming of a value counts, also in a script, and one put together there
    let mut named = Named::default();
    for (_, text) in &sources {
        named.add(text);
    }
    let (known, mut values): (Vec<&Value>, Vec<&Value>) = all
        .iter()
        .filter(|value| named.has(value.name))
        .partition(|value| has_value(value.name));
    follow_refs(all, &mut values, has_value);
    let brought: HashSet<&str> = values.iter().map(|value| value.name).collect();

    for value in &values {
        let written = holding(value);
        let written: Vec<&str> = written.iter().map(|(_, one)| &*one.value).collect();
        sources.push((value.name, written.join("\n")));
    }
    let of_kind =
        |kind: &'static str| (0..files.len()).filter(move |&file| files[file].kind == kind);
    let mut families = Vec::new();
    for file in of_kind("fonts").filter(|&file| files[file].from.ends_with(".css")) {
        let text = text_at(root, &files[file].from)?;
        let found = FAMILY.captures_iter(&text);
        families.extend(found.map(|family| trim(&family[1]).to_owned()));
    }
    let mut users = Vec::new();
    let names_one = |(_, text): &&(&str, String)| families.iter().any(|name| text.contains(name));
    if let Some((user, _)) = sources.iter().find(names_one) {
        // the font stylesheet names every file in the set
        users.extend(of_kind("fonts").map(|file| (file, (*user).to_owned())));
    }
    for file in of_kind("images") {
        let to = &files[file].to;
        let address = to.strip_prefix("public/").unwrap_or(to);
        let user = sources.iter().find(|(_, text)| text.contains(address));
        users.extend(user.map(|(user, _)| (file, (*user).to_owned())));
    }
    Ok(Needs {
        values: all
            .iter()
            .filter(|value| brought.contains(value.name))
            .collect(),
        parts,
        known,
        files: users,
        read,
    })
}
