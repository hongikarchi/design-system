//! The linked projects, kept in the program's own folder on this PC, never in a repository.

use crate::errors::{Refusal, failed, refuse};
use crate::js::json;
use serde::{Deserialize, Serialize};
use serde_json::json;
use std::fs;
use std::io::ErrorKind;
use std::path::{Path, PathBuf};
use std::sync::{Mutex, PoisonError};

/// A project as the program remembers it.
#[derive(Deserialize, Serialize)]
pub struct LinkedProject {
    pub id: String,
    pub name: String,
    pub root: String,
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
        let bytes = match fs::read(&self.file) {
            Err(error) if error.kind() == ErrorKind::NotFound => return Ok(Vec::new()),
            read => read?,
        };
        let text = String::from_utf8_lossy(&bytes);
        let mut read =
            json::parse(&text).map_err(|at| failed(format!("projects.json is no JSON at {at}")))?;
        serde_json::from_value(read["projects"].take()).map_err(failed)
    }

    fn save(&self, projects: &[LinkedProject]) -> Result<(), Refusal> {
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

    pub fn remove(&self, id: &str) -> Result<(), Refusal> {
        let _alone = self.changing.lock().unwrap_or_else(PoisonError::into_inner);
        let mut projects = self.all()?;
        if !projects.iter().any(|one| one.id == id) {
            let message = format!("No project with the id \"{id}\" is linked.");
            return Err(refuse("project_not_found", message));
        }
        projects.retain(|one| one.id != id);
        self.save(&projects)
    }
}
