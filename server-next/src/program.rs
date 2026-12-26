use crate::project::project_list::ProjectList;
use std::path::Path;

/// What the operations work on.
pub struct Program {
    pub projects: ProjectList,
}

impl Program {
    /// `folder` is where the program keeps its own settings.
    pub fn new(folder: &Path) -> Self {
        Program {
            projects: ProjectList::new(folder),
        }
    }
}
