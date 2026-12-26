//! Small projects in the system's temporary folder, each a git repository of its own and gone when its test ends.

use crate::js::random;
use std::fs;
use std::path::PathBuf;
use std::process::Command;

pub struct Site {
    folder: PathBuf,
    pub root: String,
}

impl Site {
    /// A repository with these files, all committed on `main`.
    pub fn new(files: &[(&str, &str)]) -> Self {
        let folder = std::env::temp_dir().join(format!("design-system-{}", random::hex()));
        fs::create_dir_all(folder.join("site")).unwrap();
        // the temporary folder may be named by a short name or a link
        let folder =
            PathBuf::from(crate::js::path::real_on_disk(&folder.to_string_lossy()).unwrap());
        let root = folder.join("site").to_string_lossy().into_owned();
        let site = Site { folder, root };
        site.write(files);
        site.git(&["init", "-q", "-b", "main"]);
        site.git(&["-c", "core.autocrlf=false", "add", "-A"]);
        site.git(&["commit", "-q", "--allow-empty", "-m", "start"]);
        site
    }

    pub fn git(&self, asked: &[&str]) -> String {
        let named = ["-c", "user.name=test", "-c", "user.email=test@example.com"];
        let mut git = Command::new("git");
        let ran = git
            .args(named)
            .arg("-C")
            .arg(&self.root)
            .args(asked)
            .output();
        let ran = ran.unwrap();
        assert!(ran.status.success(), "{asked:?}: {ran:?}");
        String::from_utf8(ran.stdout).unwrap()
    }

    pub fn at(&self, file: &str) -> PathBuf {
        crate::js::path::resolve(&self.root, file).into()
    }

    /// A folder beside the project.
    pub fn beside(&self, name: &str) -> PathBuf {
        let beside = self.folder.join(name);
        fs::create_dir_all(&beside).unwrap();
        beside
    }

    pub fn write(&self, files: &[(&str, &str)]) {
        for (file, content) in files {
            let at = self.at(file);
            fs::create_dir_all(at.parent().unwrap()).unwrap();
            fs::write(at, content).unwrap();
        }
    }

    /// What a file holds; nothing when it is not there.
    pub fn read(&self, file: &str) -> Option<String> {
        fs::read_to_string(self.at(file)).ok()
    }
}

impl Drop for Site {
    fn drop(&mut self) {
        // one held for a moment by another program (a virus scan) stays in the system's temporary folder
        let _ = fs::remove_dir_all(&self.folder);
    }
}
