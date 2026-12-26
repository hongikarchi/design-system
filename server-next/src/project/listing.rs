//! The list of a project's files, asked of git once and kept as long as nothing that could change it has: git's own
//! index, every folder (a folder's time changes when something in it is made, renamed or deleted), and the files that
//! say what git ignores. Looking at those takes milliseconds; starting git takes a tenth of a second and more.

use super::contents::{Stamp, stamp_of};
use super::files::{each, if_there};
use super::repository::git_folder;
use crate::js::path;
use std::collections::HashSet;
use std::fs;
use std::io;
use std::path::PathBuf;
use std::sync::{Arc, Mutex, PoisonError};
use std::time::{Duration, SystemTime};

/// The files git tracks, and those it would.
pub struct Listing {
    pub all: Vec<String>,
    /// Those of them it does not track.
    pub others: HashSet<String>,
}

impl Listing {
    pub fn tracked(&self) -> impl Iterator<Item = &str> {
        let all = self.all.iter().filter(|file| !self.others.contains(*file));
        all.map(String::as_str)
    }
}

#[derive(Clone)]
struct Kept {
    root: String,
    listing: Arc<Listing>,
    /// What the list rests on, each as it was.
    rests: Arc<Vec<(PathBuf, Option<Stamp>)>>,
}

/// The last asked for last.
static KEPT: Mutex<Vec<Kept>> = Mutex::new(Vec::new());
/// The projects whose lists are kept.
const PROJECTS: usize = 12;
/// More empty folders than this are not followed: the list is then asked for every time.
const EMPTY_FOLDERS: usize = 500;
/// A folder that changed this shortly before the list was made may have changed again while it was: not kept.
const SETTLED: Duration = Duration::from_secs(2);
const NEVER_LISTED: [&str; 3] = [".git", "node_modules", "dist"];

fn put(one: Kept) {
    let mut all = KEPT.lock().unwrap_or_else(PoisonError::into_inner);
    all.retain(|other| other.root != one.root);
    all.push(one);
    if all.len() > PROJECTS {
        all.remove(0);
    }
}

/// The kept list, if it still holds.
pub fn kept(root: &str) -> Option<Arc<Listing>> {
    let all = KEPT.lock().unwrap_or_else(PoisonError::into_inner);
    let one = all.iter().find(|one| one.root == root)?.clone();
    drop(all);
    let same = each(&one.rests, |(at, stamp)| {
        stamp_of(at).is_ok_and(|now| now == *stamp)
    });
    if same.contains(&false) {
        return None;
    }
    let listing = one.listing.clone();
    put(one);
    Some(listing)
}

/// Keeps a list that git was asked for at `asked`, when it can be told later whether it still holds.
pub fn keep(root: &str, listing: &Arc<Listing>, asked: SystemTime) -> io::Result<()> {
    let Some(git) = git_folder(root)? else {
        return Ok(());
    };
    let mut known = HashSet::from([String::new()]);
    let mut folders = vec![String::new()];
    for file in &listing.all {
        let mut at = path::folder_of(file);
        while at != "." && !known.contains(at) {
            known.insert(at.into());
            folders.push(at.into());
            at = path::folder_of(at);
        }
    }
    // a folder nothing is listed of: empty, or ignored. A file made in it later has to be noticed too
    let (mut next, mut followed) = (0, 0);
    while let Some(folder) = folders.get(next).cloned() {
        next += 1;
        let Ok(inside) = fs::read_dir(path::at(root, &folder)) else {
            return Ok(());
        };
        for entry in inside {
            let entry = entry?;
            let name = entry.file_name().to_string_lossy().into_owned();
            if !entry.file_type()?.is_dir() || NEVER_LISTED.contains(&name.as_str()) {
                continue;
            }
            let at = path::join(&folder, &name);
            if known.insert(at.clone()) {
                followed += 1;
                if followed > EMPTY_FOLDERS {
                    return Ok(());
                }
                folders.push(at);
            }
        }
    }
    let mut rests: Vec<PathBuf> = folders
        .iter()
        .map(|folder| path::at(root, folder))
        .collect();
    for folder in &rests {
        let there = if_there(fs::metadata(folder))?;
        let changed = there.and_then(|there| there.modified().ok());
        if changed.is_some_and(|changed| changed + SETTLED >= asked) {
            return Ok(());
        }
    }
    rests.push(path::at(&git, "index"));
    rests.push(path::at(&git, "info/exclude"));
    let ignoring = |file: &&String| *file == ".gitignore" || file.ends_with("/.gitignore");
    rests.extend(
        listing
            .all
            .iter()
            .filter(ignoring)
            .map(|file| path::at(root, file)),
    );
    let mut at = path::resolve("", root);
    loop {
        rests.push(path::at(&at, ".gitignore"));
        let above = path::resolve(&at, "..");
        if path::at(&at, ".git").exists() || above == at {
            break;
        }
        at = above;
    }
    let stamps: io::Result<Vec<_>> = each(&rests, |at| stamp_of(at)).into_iter().collect();
    put(Kept {
        root: root.into(),
        listing: listing.clone(),
        rests: Arc::new(rests.into_iter().zip(stamps?).collect()),
    });
    Ok(())
}
