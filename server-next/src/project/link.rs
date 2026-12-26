//! What a folder is linked as (docs/SPEC.md, "Projects").

use super::files::{below, ends_in, is_folder, is_under, read_json, stays_inside};
use super::git::top_folder;
use super::project_list::LinkedProject;
use crate::errors::{Refusal, refuse, refuse_all};
use crate::js::path::{self, name_of};
use crate::js::text::written;
use serde::Serialize;
use serde_json::Value;

/// Whether two paths are the same folder on disk, however each is written.
fn same_folder(a: &str, b: &str) -> bool {
    let real = |at: &str| path::real_on_disk(at).unwrap_or_else(|_| path::resolve("", at));
    path::relative(&real(a), &real(b)).is_empty() // compares without case on Windows
}

fn tidy(folder: &str) -> String {
    let tidied = path::normalize(folder);
    tidied.strip_suffix('/').unwrap_or(&tidied).into()
}

/// The web parts a repository's structure.json names, as folders from its top.
fn web_parts(top: &str) -> Result<Vec<String>, Refusal> {
    let read = read_json(top, "structure.json")?.unwrap_or_default();
    let parts = read
        .get("parts")
        .and_then(Value::as_array)
        .into_iter()
        .flatten();
    let parts = parts
        .filter(|part| part["template"] == "web")
        .map(|part| match &part["root"] {
            Value::Null => ".".into(),
            root => tidy(&written(root)),
        });
    Ok(parts.filter(|folder| stays_inside(folder)).collect())
}

/// The root a given folder stands for, and the project's name.
pub fn root_of(given: &str, part: Option<&str>) -> Result<(String, String), Refusal> {
    let no_repository = |message: String| Err(refuse("not_a_repository", message));
    if !path::is_whole(given) {
        return no_repository(format!("\"{given}\" is not the whole path of a folder."));
    }
    if !is_folder(given)? {
        return no_repository(format!("There is no folder at {given}."));
    }
    let folder = path::real(given)?;
    let Some(top) = top_folder(&folder)? else {
        return no_repository(format!("{given} is not inside a git working folder."));
    };
    let mut root = folder.clone();
    if same_folder(&folder, &top) {
        let parts = web_parts(&folder)?;
        let chosen = match part {
            Some(part) => Some(tidy(part)),
            None if parts.len() == 1 => Some(parts[0].clone()),
            None => None,
        };
        let wrong = match &chosen {
            Some(chosen) => !parts.contains(chosen),
            None => parts.len() > 1,
        };
        if wrong {
            let message = if parts.is_empty() {
                let part = part.unwrap_or_default();
                format!("The repository has no web part \"{part}\": leave `part` out.")
            } else {
                format!(
                    "The repository has several web parts; say which with `part`: {}.",
                    parts.join(", ")
                )
            };
            return Err(refuse_all("part_required", message, parts));
        }
        if let Some(chosen) = chosen {
            root = path::resolve(&folder, &chosen);
            if !is_folder(&root)? {
                return no_repository(format!(
                    "structure.json names {chosen}, which is not there."
                ));
            }
        }
        root = path::real(&root)?;
    }
    let within = path::relative(&path::real_on_disk(&top)?, &path::real_on_disk(&root)?);
    let repository = name_of(&top);
    let name = if within.is_empty() {
        repository.into()
    } else {
        format!("{repository}/{within}")
    };
    Ok((root, name))
}

/// Refuses a root that is linked already.
pub fn check_not_linked(projects: &[LinkedProject], root: &str) -> Result<(), Refusal> {
    match projects
        .iter()
        .find(|project| !project.root.is_empty() && same_folder(&project.root, root))
    {
        None => Ok(()),
        Some(LinkedProject { id, name, .. }) => {
            let message = format!("This folder is linked already, as {name}.");
            Err(refuse_all("already_linked", message, vec![id.clone()]))
        }
    }
}

#[derive(Serialize)]
pub struct Font {
    name: String,
    path: String,
}

/// The fonts of a project: a folder per family, or a font file lying loose.
pub fn fonts_of(places: &[&str], files: &[String]) -> Vec<Font> {
    const ENDINGS: [&str; 4] = ["woff", "woff2", "ttf", "otf"];
    let mut fonts: Vec<Font> = Vec::new();
    for file in files.iter().filter(|file| ends_in(file, &ENDINGS)) {
        let Some(place) = places.iter().find(|place| is_under(file, place)) else {
            continue;
        };
        let at = match below(place, file).split_once('/') {
            Some((first, _)) => path::join(place, first),
            None => file.clone(),
        };
        if fonts.iter().all(|font| font.path != at) {
            let name = name_of(&at);
            let is_file = ends_in(name, &ENDINGS);
            let bare = name
                .rsplit_once('.')
                .filter(|_| is_file)
                .map_or(name, |(bare, _)| bare);
            fonts.push(Font {
                name: bare.into(),
                path: at,
            });
        }
    }
    fonts
}
