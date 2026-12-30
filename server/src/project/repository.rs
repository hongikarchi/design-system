//! What a repository says of itself in files that are quick to read: git itself is a program to start, which takes a
//! tenth of a second and more each time. What the files do not say plainly is left open, and git is asked (git.rs).

use super::files::{if_there, stays_inside};
use crate::js::{path, pattern::pattern, text::trim};
use regex::Regex;
use std::fs;
use std::io;
use std::sync::LazyLock;

/// The folder git keeps a working folder's state in, or nothing outside a repository. A worktree's `.git` is a file that
/// names it.
pub fn git_folder(folder: &str) -> io::Result<Option<String>> {
    static NAMED: LazyLock<Regex> = LazyLock::new(|| pattern(r"^gitdir:\s*(.+)"));
    let mut at = path::resolve("", folder);
    loop {
        let here = path::resolve(&at, ".git");
        let found = match if_there(fs::metadata(path::at(&here, "")))? {
            None => None,
            Some(there) if there.is_file() => NAMED
                .captures(&text_at(&here, "").unwrap_or_default())
                .map(|named| trim(&named[1]).to_owned())
                .filter(|named| !named.is_empty())
                .map(|named| path::resolve(&at, &named)),
            Some(_) => Some(here),
        };
        if let Some(found) = found.filter(|found| path::at(found, "HEAD").exists()) {
            return Ok(Some(found));
        }
        let above = path::resolve(&at, "..");
        if above == at {
            return Ok(None);
        }
        at = above;
    }
}

/// The text of one of git's files, or nothing.
fn text_at(folder: &str, file: &str) -> Option<String> {
    let bytes = fs::read(path::at(folder, file)).ok()?;
    Some(String::from_utf8_lossy(&bytes).into_owned())
}

/// The commit that is checked out, or nothing when it is not told here.
pub fn commit_at(folder: &str) -> io::Result<Option<String>> {
    static COMMIT: LazyLock<Regex> = LazyLock::new(|| pattern(r"^([\da-f]{40,64})\s*$"));
    static REF: LazyLock<Regex> = LazyLock::new(|| pattern(r"^ref:\s*(\S+)"));
    let Some(git) = git_folder(folder)? else {
        return Ok(None);
    };
    let commit = |text: Option<String>| Some(COMMIT.captures(&text?)?[1].to_owned());
    let head = text_at(&git, "HEAD").unwrap_or_default();
    let Some(named) = REF.captures(&head).map(|named| named[1].to_owned()) else {
        return Ok(commit(Some(head)));
    };
    if !stays_inside(&named) {
        return Ok(None); // no name of a branch
    }
    // a worktree shares its branches with the repository it belongs to
    let shared = text_at(&git, "commondir").unwrap_or_default();
    let shared = path::resolve(&git, trim(&shared));
    Ok(commit(text_at(&shared, &named)).or_else(|| {
        let packed = text_at(&shared, "packed-refs")?;
        let end = format!(" {named}");
        let line = packed.split('\n').find(|line| line.ends_with(&end))?;
        line.split(' ').next().map(str::to_owned)
    }))
}

pub enum CheckedOut {
    Branch(String),
    /// A commit instead of a branch.
    Commit,
    NotTold,
}

/// What is checked out, as the files say it.
pub fn checked_out(folder: &str) -> io::Result<CheckedOut> {
    static COMMIT: LazyLock<Regex> = LazyLock::new(|| pattern(r"^[\da-f]{40,64}\s*$"));
    static REF: LazyLock<Regex> = LazyLock::new(|| pattern(r"^ref:\s*refs/heads/(\S+)"));
    let Some(git) = git_folder(folder)? else {
        return Ok(CheckedOut::NotTold);
    };
    let head = text_at(&git, "HEAD").unwrap_or_default();
    if COMMIT.is_match(&head) {
        return Ok(CheckedOut::Commit);
    }
    Ok(match REF.captures(&head) {
        // another way of keeping branches leaves a name here that is none
        Some(branch) if &branch[1] != ".invalid" => CheckedOut::Branch(branch[1].into()),
        _ => CheckedOut::NotTold,
    })
}
