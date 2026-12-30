//! Git is only read here: the program does not create branches, commit or push (docs/SPEC.md, "Writing").

use super::files::stays_inside;
use super::listing::{self, Listing};
pub use super::repository::git_folder;
use super::repository::{CheckedOut, checked_out, commit_at};
use crate::errors::{Refusal, failed, refuse};
use crate::js::path;
use crate::js::text::{sorted_once, trim};
use std::collections::HashSet;
use std::io::{self, ErrorKind, Read};
use std::panic::resume_unwind;
use std::process::{Command, Stdio};
use std::sync::Arc;
use std::sync::mpsc::channel;
use std::thread;
use std::time::{Duration, SystemTime};
use std::{env, fs};

/// A git that has not answered by then never will: it waits for something nobody gives it.
const LONGEST: Duration = Duration::from_secs(30);

/// What every question to git begins with. No optional locks: a read must not disturb the person's own git. And a read
/// is git's own work alone, without hooks and a file monitor.
const READING: [&str; 6] = [
    "--no-optional-locks",
    "--no-pager",
    "-c",
    "core.fsmonitor=false",
    "-c",
    "core.hooksPath=/dev/null",
];

/// What git prints, or nothing when it fails.
fn git(folder: &str, asked: &[&str]) -> Result<Option<Vec<u8>>, Refusal> {
    #[cfg(test)]
    crate::fixture::note(folder, crate::fixture::GIT);
    let mut command = Command::new("git");
    command
        .args(READING)
        .arg("-C")
        .arg(folder)
        .args(asked)
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::null());
    // without git's own variables: a program started from a git hook would else answer for that repository
    for (name, _) in env::vars_os() {
        let start = name.to_string_lossy().chars().take(4).collect::<String>();
        if start.eq_ignore_ascii_case("GIT_") {
            command.env_remove(name);
        }
    }
    // an object that is not on this PC is not fetched
    command.env("GIT_NO_LAZY_FETCH", "1");
    command.env("GIT_ALLOW_PROTOCOL", "none");
    #[cfg(windows)]
    std::os::windows::process::CommandExt::creation_flags(&mut command, 0x0800_0000); // no window
    let mut running = match command.spawn() {
        Err(error) if error.kind() == ErrorKind::NotFound => {
            let message = "Git is not on this PC, or not where programs are looked for.";
            return Err(refuse("git_missing", message));
        }
        running => running?,
    };
    let mut output = running.stdout.take().expect("its output is piped");
    let (tell, told) = channel::<io::Result<Vec<u8>>>();
    thread::spawn(move || {
        let mut all = Vec::new();
        let _ = tell.send(output.read_to_end(&mut all).map(|_| all));
    });
    let Ok(printed) = told.recv_timeout(LONGEST) else {
        running.kill()?;
        running.wait()?;
        return Ok(None);
    };
    let printed = printed?;
    Ok(running.wait()?.success().then_some(printed))
}

/// The one line git prints, or nothing.
fn line(folder: &str, asked: &[&str]) -> Result<Option<String>, Refusal> {
    let printed = git(folder, asked)?.unwrap_or_default();
    let line = trim(&String::from_utf8_lossy(&printed)).to_owned();
    Ok(Some(line).filter(|line| !line.is_empty()))
}

/// The top folder of the repository that holds a folder, or nothing outside a repository's working folder.
pub fn top_folder(folder: &str) -> Result<Option<String>, Refusal> {
    line(folder, &["rev-parse", "--show-toplevel"])
}

/// The checked-out branch, or nothing when a commit is checked out instead.
pub fn branch_of(folder: &str) -> Result<Option<String>, Refusal> {
    match checked_out(folder)? {
        CheckedOut::Branch(branch) => Ok(Some(branch)),
        CheckedOut::Commit => Ok(None),
        CheckedOut::NotTold => line(folder, &["symbolic-ref", "--quiet", "--short", "HEAD"]),
    }
}

/// The commit a folder's repository is at, or nothing without one.
pub fn commit_of(folder: &str) -> Result<Option<String>, Refusal> {
    match commit_at(folder)? {
        None => line(folder, &["rev-parse", "--verify", "HEAD"]),
        commit => Ok(commit),
    }
}

/// The version a preset packed with the program is at, or nothing for any other folder. Such a preset is a repository
/// without the commits it was made from: what each held lies there as `refs/versions/<commit>`
/// (scripts/program/pack-preset.ts).
pub fn packed_version(folder: &str) -> Option<String> {
    let version = fs::read(path::at(folder, ".git/design-system-version")).ok()?;
    Some(trim(&String::from_utf8_lossy(&version)).to_owned())
}

/// How git finds a commit, or nothing for a text that names none.
fn name_of(folder: &str, commit: &str) -> Option<String> {
    if !(7..=64).contains(&commit.len()) || !commit.bytes().all(|byte| byte.is_ascii_hexdigit()) {
        return None;
    }
    Some(match packed_version(folder) {
        Some(_) => format!("refs/versions/{commit}"),
        None => commit.into(),
    })
}

/// A file as a commit has it, its path from the folder; nothing when the commit or the file is not there.
pub fn content_at(folder: &str, commit: &str, file: &str) -> Result<Option<Vec<u8>>, Refusal> {
    let Some(name) = name_of(folder, commit) else {
        return Ok(None);
    };
    git(folder, &["show", &format!("{name}:./{file}")])
}

/// The files a commit has at or below these paths, from the folder.
pub fn files_at(folder: &str, commit: &str, paths: &[&str]) -> Result<Vec<String>, Refusal> {
    let Some(name) = name_of(folder, commit).filter(|_| !paths.is_empty()) else {
        return Ok(Vec::new());
    };
    let asked = [&["ls-tree", "-r", "-z", "--name-only", &name, "--"], paths].concat();
    let printed = git(folder, &asked)?.unwrap_or_default();
    let files = printed.split(|&byte| byte == 0);
    let files = files.filter(|file| !file.is_empty());
    let text = |file| String::from_utf8_lossy(file).into_owned();
    Ok(files.map(text).collect())
}

/// Whether the folder's repository has a commit.
pub fn has_commit(folder: &str, commit: &str) -> Result<bool, Refusal> {
    let Some(name) = name_of(folder, commit) else {
        return Ok(false);
    };
    let is = line(folder, &["cat-file", "-t", &name])?;
    let kind = packed_version(folder).map_or("commit", |_| "tree");
    Ok(is.as_deref() == Some(kind))
}

/// How git is told to compare the files as they lie on the disk: its settings with every filter they name left empty.
/// Nothing when a filter has a name that cannot be handed over. `settings` are the names of all that git reads.
fn unfiltered(settings: &[u8]) -> Option<Vec<String>> {
    let mut asked = Vec::new();
    let mut seen = HashSet::new();
    for setting in settings.split(|&byte| byte == 0) {
        let Some(named) = setting.strip_prefix(b"filter.") else {
            continue;
        };
        let end = named.iter().rposition(|&byte| byte == b'.');
        let name = &named[..end.unwrap_or(0)];
        if !seen.insert(name) {
            continue;
        }
        // git takes what stands before the first `=` for the whole name
        let name = str::from_utf8(name).ok()?;
        if name.contains(|char: char| char == '=' || char.is_control()) {
            return None;
        }
        for off in ["clean=", "process=", "required=false"] {
            asked.extend(["-c".into(), format!("filter.{name}.{off}")]);
        }
    }
    Some(asked)
}

/// Which of the files have changes not yet committed (a new file is one).
pub fn uncommitted(root: &str, files: &[&str]) -> Result<HashSet<String>, Refusal> {
    if files.is_empty() {
        return Ok(HashSet::new());
    }
    let Some(settings) = git(root, &["config", "--list", "--name-only", "-z"])? else {
        return Ok(HashSet::new());
    };
    let Some(unfiltered) = unfiltered(&settings) else {
        return Ok(files.iter().map(|file| (*file).to_owned()).collect()); // not known, so not promised
    };
    let mut asked: Vec<&str> = unfiltered.iter().map(String::as_str).collect();
    asked.extend(["--literal-pathspecs", "status", "--porcelain", "-z"]);
    // a repository inside this one has files and settings of its own
    asked.extend([
        "--no-renames",
        "--untracked-files=all",
        "--ignore-submodules=all",
    ]);
    // a few files are looked up by name; a command line has no room for hundreds
    if files.len() <= 50 {
        asked.push("--");
        asked.extend(files);
    }
    let (status, base) = thread::scope(|scope| {
        let base = scope.spawn(|| line(root, &["rev-parse", "--show-prefix"]));
        let status = git(root, &asked);
        (
            status,
            base.join().unwrap_or_else(|panic| resume_unwind(panic)),
        )
    });
    let (status, base) = (status?.unwrap_or_default(), base?.unwrap_or_default());
    // the paths are from the repository's top folder, whatever folder git was asked in
    let lines = status.split(|&byte| byte == 0);
    let changed = lines.filter_map(|line| {
        let file = String::from_utf8_lossy(line.get(3..)?).into_owned();
        file.strip_prefix(&base).map(str::to_owned)
    });
    let changed: HashSet<String> = changed.collect();
    let of_files = files.iter().filter(|file| changed.contains(**file));
    Ok(of_files.map(|file| (*file).to_owned()).collect())
}

/// Whether a file git lists is one below the folder. A name may hold `:` and `\` where they part nothing.
fn lies_below(file: &str) -> bool {
    stays_inside(file) || cfg!(not(windows)) && stays_inside(&file.replace([':', '\\'], "_"))
}

/// The files of the project under its root, from it: those git tracks and those it would (not the ignored ones). A file
/// may be listed and gone from disk.
pub fn project_files(root: &str) -> Result<Arc<Listing>, Refusal> {
    if let Some(kept) = listing::kept(root) {
        return Ok(kept);
    }
    let asked = SystemTime::now();
    // each file after a letter that says whether git tracks it (`?`: it does not)
    let kinds = ["-t", "--cached", "--others", "--exclude-standard"];
    // an empty list would say that nothing uses a part, and let it be deleted
    let printed = git(root, &[&["ls-files", "-z"][..], &kinds].concat())?
        .ok_or_else(|| failed(format!("git did not list the files of {root}")))?;
    let lines = printed.split(|&byte| byte == 0);
    let files = lines.filter_map(|line| {
        let file = String::from_utf8_lossy(line.get(2..)?).into_owned();
        lies_below(&file).then_some((line[0] != b'?', file))
    });
    let (tracked, others): (Vec<_>, Vec<_>) = files.partition(|(tracked, _)| *tracked);
    let names = |all: Vec<(bool, String)>| all.into_iter().map(|(_, file)| file);
    let others: HashSet<String> = names(others).collect();
    let all = names(tracked).chain(others.iter().cloned()).collect();
    let listing = Arc::new(Listing {
        all: sorted_once(all),
        others,
    });
    let _ = listing::keep(root, &listing, asked); // what cannot be looked at now is asked for again
    Ok(listing)
}
