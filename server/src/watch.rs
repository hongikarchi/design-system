//! Tells when a linked project changed on disk (docs/SPEC.md, "Watching projects"). It looks once a second instead of
//! asking the system to tell: an open watch keeps a person on Windows from renaming or deleting the folder, and network
//! drives do not always tell.

use crate::errors::{Refusal, log};
use crate::js::path;
use crate::project::files::{Kind, files_under, if_there, is_folder, kind_of, walk};
use crate::project::git::git_folder;
use crate::project::layout::{
    MAP_FILE, ProjectLayout, RECORD_FILE, WEB_COMPONENTS, WEB_LIB, WEB_TOKENS, detect_layout,
};
use crate::project::parts::part_files;
use crate::project::project_list::{LinkedProject, ProjectList};
use crate::project::values::{read_value_files, read_values};
use std::collections::{HashMap, HashSet};
use std::fs::{self, Metadata};
use std::hash::{DefaultHasher, Hash, Hasher};
use std::io;

/// What is known of the linked projects since the last look.
#[derive(Default)]
pub struct Looks {
    /// By their ids.
    known: HashMap<String, Look>,
    /// Whether the last look asked every file itself.
    asked: bool,
}

/// Whose word is taken for when a file was last written and how large it is.
#[derive(Clone, Copy, PartialEq)]
enum Word {
    /// The file itself.
    File,
    /// Its folder, at no cost beside the listing. On Windows it can be behind: for a file that is still open, for one
    /// written through another hard link, on a network drive.
    Folder,
}

struct Look {
    /// The folders and files that are watched.
    paths: Vec<String>,
    /// Where the repository says what is checked out.
    head: Option<String>,
    /// Of every watched file with its time and size, and of the branch; nothing while the root is missing.
    signature: Option<u64>,
    /// The same as the folders say it. When it changes the project is looked at anew; what changed is never told by it.
    listed: Option<u64>,
    /// Each value and part by name, with what tells one state from another.
    things: Vec<(String, u64)>,
}

fn hash(of: impl Hash) -> u64 {
    let mut hasher = DefaultHasher::new();
    of.hash(&mut hasher);
    hasher.finish()
}

/// A file with its time and size.
fn stamp(root: &str, file: &str, to: &mut DefaultHasher) -> io::Result<()> {
    let there = if_there(fs::metadata(path::at(root, file)))?;
    (file, there.map(state)).hash(to);
    Ok(())
}

fn state(there: Metadata) -> impl Hash {
    (there.modified().ok(), there.len())
}

fn signature(
    root: &str,
    paths: &[String],
    head: Option<&str>,
    word: Word,
) -> io::Result<Option<u64>> {
    let Some(head) = head.filter(|_| is_folder(root).unwrap_or(false)) else {
        return Ok(None);
    };
    let Ok(branch) = fs::read(path::at(head, "HEAD")) else {
        return Ok(None);
    };
    let mut hasher = DefaultHasher::new();
    branch.hash(&mut hasher);
    for at in paths {
        if kind_of(root, at)? != Some(Kind::Folder) {
            stamp(root, at, &mut hasher)?;
        } else if word == Word::Folder {
            walk(root, at, &mut |file, entry| {
                (file, state(entry.metadata()?)).hash(&mut hasher);
                Ok(())
            })?;
        } else {
            for file in files_under(root, at)? {
                stamp(root, &file, &mut hasher)?;
            }
        }
    }
    Ok(Some(hasher.finish()))
}

/// What the folders say, and what the files do. The folders come first: a change between the two is then seen at the
/// next look. Only on Windows does it cost less to ask them.
fn signatures(
    root: &str,
    paths: &[String],
    head: Option<&str>,
) -> io::Result<(Option<u64>, Option<u64>)> {
    let listed = if cfg!(windows) {
        signature(root, paths, head, Word::Folder)?
    } else {
        None
    };
    Ok((listed, signature(root, paths, head, Word::File)?))
}

/// What is watched of a project of this layout.
fn watched(layout: &ProjectLayout) -> Vec<String> {
    let mut paths: Vec<&str> = vec![MAP_FILE, RECORD_FILE, WEB_TOKENS];
    match &layout.map {
        Some(map) => {
            let own = map
                .tokens
                .keys()
                .chain(map.components.keys())
                .chain(map.lib.keys());
            paths.extend(own.map(String::as_str));
        }
        None => paths.extend([WEB_COMPONENTS, WEB_LIB]),
    }
    paths.extend(layout.value_files.iter().map(String::as_str));
    let mut seen = HashSet::new();
    paths.retain(|path| seen.insert(*path));
    paths.into_iter().map(str::to_owned).collect()
}

fn things(layout: &ProjectLayout) -> Result<Vec<(String, u64)>, Refusal> {
    let files = read_value_files(layout)?;
    let mut things: Vec<(String, u64)> = Vec::new();
    for value in read_values(&files) {
        let themes = value
            .themes
            .iter()
            .map(|(theme, declared)| (theme, declared.value));
        let state = hash((value.value, &value.resolved, themes.collect::<Vec<_>>()));
        things.push((value.name.into(), state));
    }
    for part in part_files(layout)? {
        let mut hasher = DefaultHasher::new();
        for file in &part.files {
            stamp(&layout.root, file, &mut hasher)?;
        }
        things.push((part.id, hasher.finish()));
    }
    Ok(things)
}

fn look(root: &str, before: Option<&Look>) -> io::Result<Look> {
    let head = if is_folder(root)? {
        git_folder(root)?
    } else {
        None
    };
    let always = [MAP_FILE, RECORD_FILE, WEB_TOKENS, WEB_COMPONENTS, WEB_LIB];
    let mut paths = always.map(str::to_owned).to_vec();
    // taken first: a change made while the files are read is then seen at the next look
    let first = before.map_or(&paths, |before| &before.paths);
    let early = signatures(root, first, head.as_deref())?;
    let mut now = None;
    if early.1.is_some()
        && let Ok(layout) = detect_layout(root)
    {
        paths = watched(&layout);
        now = things(&layout).ok();
    }
    // a file that cannot be read now: what was known of the values stays until it can
    let known = || {
        before
            .map(|before| before.things.clone())
            .unwrap_or_default()
    };
    let same = before.is_some_and(|before| before.paths == paths);
    let (listed, signature) = if same {
        early
    } else {
        signatures(root, &paths, head.as_deref())?
    };
    Ok(Look {
        signature,
        listed,
        things: now.unwrap_or_else(known),
        paths,
        head,
    })
}

fn changed_names(before: &[(String, u64)], now: &[(String, u64)]) -> Vec<String> {
    let of = |all: &[(String, u64)]| all.iter().cloned().collect::<HashMap<_, _>>();
    let (was, is) = (of(before), of(now));
    let changed = before
        .iter()
        .map(|(name, _)| name)
        .filter(|name| was.get(*name) != is.get(*name));
    let new = now
        .iter()
        .map(|(name, _)| name)
        .filter(|name| !was.contains_key(*name));
    changed.chain(new).cloned().collect()
}

impl Looks {
    /// Looks at every linked project, and tells of each that changed since the last look its id and the values and parts
    /// that did. On Windows every second look asks only the folders; one right after a write of the program's own never
    /// does.
    pub fn look(
        &mut self,
        projects: &ProjectList,
        after_a_write: bool,
        tell: impl Fn(&str, Vec<String>),
    ) {
        let word = if cfg!(windows) && self.asked && !after_a_write {
            Word::Folder
        } else {
            Word::File
        };
        self.asked = word == Word::File;
        let projects = projects.all().unwrap_or_default(); // why it cannot be read is in the log
        self.known
            .retain(|id, _| projects.iter().any(|project| project.id == *id));
        for LinkedProject { id, root, .. } in &projects {
            match self.look_at(id, root, word) {
                Ok(Some(names)) => tell(id, names),
                Ok(None) => {}
                Err(error) => log(error), // the watch goes on
            }
        }
    }

    fn look_at(&mut self, id: &str, root: &str, word: Word) -> io::Result<Option<Vec<String>>> {
        let before = self.known.get(id);
        if let Some(before) = before {
            let was = match word {
                Word::File => before.signature,
                Word::Folder => before.listed,
            };
            let same = if before.signature.is_some() {
                signature(root, &before.paths, before.head.as_deref(), word)? == was
            } else {
                kind_of(root, "")?.is_none()
            };
            if same {
                return Ok(None);
            }
        }
        let now = look(root, before)?;
        let changed = before.filter(|before| before.signature != now.signature);
        let names = changed.map(|before| changed_names(&before.things, &now.things));
        self.known.insert(id.into(), now);
        Ok(names)
    }

    /// A project was just linked: its state now is what its first change is compared with. The next look can be a second
    /// away, and would take a change made until then for the state it always had. One just unlinked is forgotten: another
    /// folder can be linked under its id before the next look.
    pub fn linked(&mut self, projects: &ProjectList, id: &str) {
        let Ok(project) = projects.get(id) else {
            self.known.remove(id);
            return;
        };
        if self.known.contains_key(id) {
            return;
        }
        match look(&project.root, None) {
            Ok(look) => drop(self.known.insert(id.into(), look)),
            Err(error) => log(error), // the project is linked all the same; the next look reads it
        }
    }

    /// The next listener reads everything anew.
    pub fn forget(&mut self) {
        *self = Self::default();
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::fixture::Site;
    use std::cell::RefCell;

    const VALUES: &str = "src/tokens/tokens.css";

    struct Watched {
        site: Site,
        projects: ProjectList,
        looks: Looks,
    }

    impl Watched {
        fn new() -> Self {
            let site = Site::new(&[(VALUES, ":root { --a: 1px; }"), ("src/lib/one.ts", "1")]);
            let projects = ProjectList::new(&site.beside("settings"));
            projects.add("site".into(), site.root.clone()).unwrap();
            let mut watched = Watched {
                site,
                projects,
                looks: Looks::default(),
            };
            assert_eq!(watched.look(), None);
            watched
        }

        /// What a look tells of the project; nothing when it did not change.
        fn look(&mut self) -> Option<Vec<String>> {
            let told = RefCell::new(None);
            self.looks.look(&self.projects, false, |_, names| {
                assert!(told.replace(Some(names)).is_none());
            });
            told.into_inner()
        }
    }

    #[test]
    fn a_change_is_told_once_and_by_the_next_look_whoever_is_asked() {
        let mut watched = Watched::new();
        for many in 2..8 {
            let value = format!(":root {{ --a: {}px; }}", "1".repeat(many));
            watched.site.write(&[(VALUES, &value)]);
            assert_eq!(watched.look(), Some(vec!["--a".into()]), "{many}");
            for _ in 0..many {
                assert_eq!(watched.look(), None, "{many}");
            }
        }
        watched.site.write(&[("src/lib/two.ts", "2")]);
        assert!(watched.look().is_some());
        fs::remove_file(watched.site.at("src/lib/two.ts")).unwrap();
        assert!(watched.look().is_some());
        assert_eq!(watched.look(), None);
    }

    /// Its folder may go on saying what the file was.
    #[test]
    fn a_change_through_another_hard_link_is_told_by_the_second_look() {
        let mut watched = Watched::new();
        let other = watched.site.beside("other").join("tokens.css");
        fs::hard_link(watched.site.at(VALUES), &other).unwrap();
        while watched.look().is_some() {} // the link itself changes no time and no size
        for many in 2..6 {
            fs::write(&other, format!(":root {{ --a: {}px; }}", "1".repeat(many))).unwrap();
            let told = [watched.look(), watched.look()];
            let told: Vec<_> = told.into_iter().flatten().collect();
            assert_eq!(told, [["--a"]], "{many}");
            assert_eq!([watched.look(), watched.look()], [None, None], "{many}");
            if many % 2 == 0 {
                watched.look(); // the next change comes at the other turn
            }
        }
    }
}
