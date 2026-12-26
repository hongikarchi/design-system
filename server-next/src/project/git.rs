//! Git is only read here: the program does not create branches, commit or push (docs/SPEC.md, "Writing").

use super::listing::{self, Listing};
pub use super::repository::git_folder;
use super::repository::{CheckedOut, checked_out};
use crate::errors::{Refusal, failed, refuse};
use crate::js::text::{sorted_once, trim};
use std::collections::HashSet;
use std::env;
use std::io::{self, ErrorKind, Read};
use std::panic::resume_unwind;
use std::process::{Command, Stdio};
use std::sync::Arc;
use std::sync::mpsc::channel;
use std::thread;
use std::time::{Duration, SystemTime};

/// A git that has not answered by then never will: it waits for something nobody gives it.
const LONGEST: Duration = Duration::from_secs(30);

/// What git prints, or nothing when it fails. No optional locks: a read must not disturb the person's own git.
fn git(folder: &str, asked: &[&str]) -> Result<Option<Vec<u8>>, Refusal> {
    let mut command = Command::new("git");
    command
        .args(["--no-optional-locks", "-c", "core.fsmonitor=false", "-C"])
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

/// Which of the files have changes not yet committed (a new file is one).
pub fn uncommitted(root: &str, files: &[&str]) -> Result<HashSet<String>, Refusal> {
    if files.is_empty() {
        return Ok(HashSet::new());
    }
    let mut asked = vec!["--literal-pathspecs", "status", "--porcelain", "-z"];
    asked.extend(["--no-renames", "--untracked-files=all"]);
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
        Some((line[0] != b'?', file))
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
