//! A project's parts (docs/SPEC.md, "Values and parts").

use super::contents::Facts;
use super::css::without_comments;
use super::files::{Kind, below, each, ends_in, files_under, is_read, is_under, kind_of};
use super::git::project_files;
use super::imports::Imports;
use super::layout::{Layout, ProjectLayout, WEB_COMPONENTS, brought_lib};
use super::values::refs_of;
use crate::errors::Refusal;
use crate::js::json::Object;
use crate::js::path::{folder_of, join, name_of};
use crate::js::text::{compare, sorted_once};
use serde::Serialize;
use std::collections::{HashMap, HashSet};
use std::io;
use std::sync::Arc;

/// A part's files, before what they use and who uses them is known.
pub struct PartFiles {
    /// The name every list uses: a component by its folder, a part of `lib` with `lib/` before it.
    pub id: String,
    pub path: String,
    pub files: Vec<String>,
}

/// A part as `list_parts` gives it.
#[derive(Serialize)]
pub struct Part {
    pub id: String,
    pub path: String,
    pub files: Vec<String>,
    /// The values its files name with `var(--…)`.
    pub values: Vec<String>,
    /// The files that import from it.
    pub used_by: Vec<String>,
}

/// A file's name up to its first point.
fn stem(file: &str) -> &str {
    name_of(file).split('.').next().unwrap_or_default()
}

/// The parts a map names under one kind: one per destination folder, with every file sent to it.
fn mapped_parts(
    root: &str,
    entries: &Object<String>,
    before: &str,
) -> Result<Vec<PartFiles>, Refusal> {
    let mut parts: Vec<(String, PartFiles)> = Vec::new();
    let mut add = |folder: &str, at: &str, files: Vec<String>| match parts
        .iter_mut()
        .find(|(one, _)| one == folder)
    {
        Some((_, part)) => part.files.extend(files),
        None => {
            let part = PartFiles {
                id: format!("{before}{folder}"),
                path: at.into(),
                files,
            };
            parts.push((folder.into(), part));
        }
    };
    for (from, to) in entries.iter() {
        if kind_of(root, from)? == Some(Kind::File) {
            // a file sent to the place itself is a part of its own name: name.ts and name.css are one
            let sent = if to == "." { from } else { to };
            let folder = if to == "." { "." } else { folder_of(to) };
            let folder = if folder == "." { stem(sent) } else { folder };
            add(folder, from, vec![from.clone()]);
            continue;
        }
        let files = files_under(root, from)?;
        if to != "." {
            if !files.is_empty() {
                add(to, from, files);
            }
            continue;
        }
        // a folder whose content is sent to the place itself: each folder in it is a part
        for file in files {
            match below(from, &file).split_once('/') {
                Some((first, _)) => add(first, &join(from, first), vec![file.clone()]),
                None => add(stem(&file), &file, vec![file.clone()]),
            }
        }
    }
    // a folder sent into another part's folder is of that part
    let mut at = 0;
    while let Some((folder, _)) = parts.get(at) {
        let holds = |(other, _): &(String, PartFiles)| other != folder && is_under(folder, other);
        let Some(holder) = parts.iter().position(holds) else {
            at += 1;
            continue;
        };
        let files = std::mem::take(&mut parts[at].1.files);
        parts[holder].1.files.extend(files);
        parts.remove(at);
    }
    Ok(parts.into_iter().map(|(_, part)| part).collect())
}

fn web_parts(root: &str) -> Result<Vec<PartFiles>, Refusal> {
    let mut parts: Vec<PartFiles> = Vec::new();
    // sorted, so that a folder's files follow each other
    for file in files_under(root, WEB_COMPONENTS)? {
        let Some((folder, _)) = below(WEB_COMPONENTS, &file).split_once('/') else {
            continue;
        };
        match parts.last_mut().filter(|part| part.id == folder) {
            Some(part) => part.files.push(file),
            None => parts.push(PartFiles {
                id: folder.into(),
                path: format!("{WEB_COMPONENTS}/{folder}"),
                files: vec![file],
            }),
        }
    }
    for folder in brought_lib(root)? {
        let files = files_under(root, &folder)?;
        if !files.is_empty() {
            parts.push(PartFiles {
                id: format!("lib/{}", name_of(&folder)),
                path: folder,
                files,
            });
        }
    }
    Ok(parts)
}

/// Every part of a project with its files only.
pub fn part_files(project: &ProjectLayout) -> Result<Vec<PartFiles>, Refusal> {
    let root = &project.root;
    if let Some(map) = &project.map {
        let mut parts = mapped_parts(root, &map.components, "")?;
        parts.extend(mapped_parts(root, &map.lib, "lib/")?);
        return Ok(parts);
    }
    match project.layout {
        Layout::Web => web_parts(root),
        _ => Ok(Vec::new()),
    }
}

/// The values a file of a part names with `var(--…)`.
fn values_in(root: &str, file: &str) -> io::Result<Option<Arc<Vec<String>>>> {
    static VALUES: Facts<Vec<String>> = Facts::new();
    if !is_read(file) {
        return Ok(None);
    }
    let own = |text: &str| refs_of(text).into_iter().map(str::to_owned).collect();
    VALUES.of(root, file, |text| {
        if ends_in(file, &["css", "scss", "less"]) {
            own(&without_comments(&text))
        } else {
            own(&text)
        }
    })
}

/// Every part of a project, with the values each names and the files that import from it.
pub fn read_parts(project: &ProjectLayout) -> Result<Vec<Part>, Refusal> {
    let root = &project.root;
    let parts = part_files(project)?;
    if parts.is_empty() {
        return Ok(Vec::new());
    }
    let mut owner: HashMap<&str, &str> = HashMap::new();
    for part in &parts {
        owner.extend(part.files.iter().map(|file| (&**file, &*part.id)));
    }
    let listing = project_files(root)?;
    let files: Vec<&str> = listing
        .all
        .iter()
        .map(String::as_str)
        .filter(|file| is_read(file))
        .collect();
    let listed: HashSet<&str> = files.iter().copied().collect();
    let of_parts = parts
        .iter()
        .flat_map(|part| &part.files)
        .map(String::as_str);
    let mut known = files.clone();
    known.extend(of_parts.filter(|file| !listed.contains(file)));
    let imports = Imports::new(root, known)?;
    let mut used_by: HashMap<&str, Vec<String>> = HashMap::new();
    for (file, targets) in files.iter().zip(each(&files, |file| imports.of(file))) {
        for id in targets?.into_iter().filter_map(|target| owner.get(target)) {
            if owner.get(file) != Some(id) {
                used_by.entry(id).or_default().push((*file).into());
            }
        }
    }
    let of_parts: Vec<&String> = parts.iter().flat_map(|part| &part.files).collect();
    let mut values = each(&of_parts, |file| values_in(root, file)).into_iter();
    let mut all = Vec::new();
    for part in &parts {
        let mut named: Vec<String> = Vec::new();
        for values in values.by_ref().take(part.files.len()) {
            named.extend(values?.iter().flat_map(|values| values.iter().cloned()));
        }
        all.push(Part {
            id: part.id.clone(),
            path: part.path.clone(),
            files: sorted_once(part.files.clone()),
            values: sorted_once(named),
            used_by: sorted_once(used_by.get(&*part.id).cloned().unwrap_or_default()),
        });
    }
    all.sort_by(|a, b| compare(&a.id, &b.id));
    Ok(all)
}
