//! The linked projects, kept in the program's own folder on this PC, never in a repository.

use super::files::is_folder;
use super::git::branch_of;
use super::layout::detect_layout;
use super::link::check_not_linked;
use super::repository::git_folder;
use crate::errors::{Refusal, failed, refuse};
use crate::js::json;
use regex::Regex;
use serde::Serialize;
use serde_json::{Value, json};
use std::fs;
use std::io::ErrorKind;
use std::path::{Path, PathBuf};
use std::sync::{LazyLock, Mutex, PoisonError};

/// A project as the program remembers it.
#[derive(Serialize)]
pub struct LinkedProject {
    pub id: String,
    pub name: String,
    pub root: String,
}

impl LinkedProject {
    /// What a person took out of the file by hand is empty: a root of no name is a folder that is gone, and the other
    /// projects go on.
    fn of(record: &Value) -> Self {
        let text = |key| record[key].as_str().unwrap_or_default().to_owned();
        LinkedProject {
            id: text("id"),
            name: text("name"),
            root: text("root"),
        }
    }
}

pub struct ProjectList {
    file: PathBuf,
    /// Held while the list is read to be written again: two may ask at the same time.
    changing: Mutex<()>,
}

impl ProjectList {
    pub fn new(folder: &Path) -> Self {
        ProjectList {
            file: folder.join("projects.json"),
            changing: Mutex::new(()),
        }
    }

    pub fn all(&self) -> Result<Vec<LinkedProject>, Refusal> {
        Ok(self.records()?.iter().map(LinkedProject::of).collect())
    }

    /// The projects as the file has them: what is written again keeps what the program does not know.
    fn records(&self) -> Result<Vec<Value>, Refusal> {
        let bytes = match fs::read(&self.file) {
            Err(error) if error.kind() == ErrorKind::NotFound => return Ok(Vec::new()),
            read => read?,
        };
        let text = String::from_utf8_lossy(&bytes);
        let mut read =
            json::parse(&text).map_err(|at| failed(format!("projects.json is no JSON at {at}")))?;
        serde_json::from_value(read["projects"].take()).map_err(failed)
    }

    fn save(&self, projects: &[Value]) -> Result<(), Refusal> {
        if let Some(folder) = self.file.parent() {
            fs::create_dir_all(folder)?;
        }
        let file = json!({ "version": 1, "projects": projects });
        let next = self.file.with_extension("json.next");
        fs::write(
            &next,
            serde_json::to_string_pretty(&file).map_err(failed)? + "\n",
        )?;
        Ok(fs::rename(&next, &self.file)?)
    }

    pub fn get(&self, id: &str) -> Result<LinkedProject, Refusal> {
        let not_found = || {
            let message = format!("No project with the id \"{id}\" is linked.");
            refuse("project_not_found", message)
        };
        self.all()?
            .into_iter()
            .find(|one| one.id == id)
            .ok_or_else(not_found)
    }

    /// Links a root that is not linked yet. Its id is made from the name and never of another project's.
    pub fn add(&self, name: String, root: String) -> Result<LinkedProject, Refusal> {
        static BETWEEN: LazyLock<Regex> =
            LazyLock::new(|| Regex::new(r"[^\p{L}\p{N}]+").expect("a pattern"));
        let _alone = self.changing.lock().unwrap_or_else(PoisonError::into_inner);
        let mut records = self.records()?;
        let projects: Vec<_> = records.iter().map(LinkedProject::of).collect();
        check_not_linked(&projects, &root)?;
        let small = name.to_lowercase();
        let words: Vec<&str> = BETWEEN
            .split(&small)
            .filter(|word| !word.is_empty())
            .collect();
        let slug = if words.is_empty() {
            "project".into()
        } else {
            words.join("-")
        };
        let taken = |id: &str| projects.iter().any(|one| one.id == id);
        let mut id = slug.clone();
        let mut next = 2;
        while taken(&id) {
            id = format!("{slug}-{next}");
            next += 1;
        }
        let project = LinkedProject { id, name, root };
        records.push(json!(project));
        self.save(&records)?;
        Ok(project)
    }

    pub fn remove(&self, id: &str) -> Result<(), Refusal> {
        let _alone = self.changing.lock().unwrap_or_else(PoisonError::into_inner);
        self.get(id)?;
        let mut records = self.records()?;
        records.retain(|one| one["id"] != id);
        self.save(&records)
    }

    /// A linked project whose root is there, ready to be read.
    pub fn open(&self, id: &str) -> Result<LinkedProject, Refusal> {
        let project = self.get(id)?;
        let LinkedProject { name, root, .. } = &project;
        if !is_folder(root)? {
            let message = format!("The folder of {name} is gone: {root}.");
            return Err(refuse("root_missing", message));
        }
        if git_folder(root)?.is_none() {
            let message = format!("{root} is no longer inside a git working folder.");
            return Err(refuse("not_a_repository", message));
        }
        Ok(project)
    }
}

/// A project as `list_projects` gives it: one that cannot be read is listed all the same.
pub fn describe(project: &LinkedProject) -> Result<Value, Refusal> {
    let LinkedProject { id, name, root } = project;
    if !is_folder(root)? || git_folder(root)?.is_none() {
        return Ok(json!({
            "id": id, "name": name, "root": root, "layout": "none", "design_system": false,
            "branch": null, "missing": true,
        }));
    }
    let branch = branch_of(root)?;
    let known = |layout: &Value, design_system: bool| {
        json!({
            "id": id, "name": name, "root": root, "branch": branch, "missing": false,
            "layout": layout, "design_system": design_system,
        })
    };
    Ok(match detect_layout(root) {
        Ok(layout) => known(&json!(layout.layout), layout.design_system),
        Err(problem) => {
            let mut known = known(&json!("none"), false);
            known["problem"] = json!(problem);
            known
        }
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::fixture::Site;

    #[test]
    fn a_record_without_a_root_is_a_folder_that_is_gone_and_the_others_go_on() {
        let there = Site::new(&[("a.css", "")]);
        let settings = there.beside("settings");
        let good = json!({ "id": "good", "name": "Good", "root": there.root, "note": 1 });
        let file = json!({ "projects": [{ "id": "bad", "name": "Bad" }, good] });
        fs::write(settings.join("projects.json"), file.to_string()).unwrap();
        let list = ProjectList::new(&settings);
        assert_eq!(list.open("good").ok().unwrap().root, there.root);
        assert_eq!(list.open("bad").err().unwrap().code, "root_missing");
        let told: Vec<Value> = list
            .all()
            .unwrap()
            .iter()
            .map(|one| describe(one).unwrap())
            .collect();
        assert_eq!(
            (&told[0]["missing"], &told[1]["missing"]),
            (&json!(true), &json!(false))
        );
        // it can be taken out, and what the file holds besides stays
        list.remove("bad").unwrap();
        let left = fs::read_to_string(settings.join("projects.json")).unwrap();
        assert_eq!(json::parse(&left).unwrap()["projects"], json!([good]));
    }
}
