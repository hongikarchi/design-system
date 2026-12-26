//! Puts the files of a change into place, all of them or none.

use crate::errors::{Refusal, refuse_all};
use crate::js::{path, random};
use crate::project::files::each;
use std::collections::HashSet;
use std::fs::{self, OpenOptions};
use std::io::{self, ErrorKind, Write};
use std::path::{Path, PathBuf};
use std::thread;
use std::time::Duration;

/// One file to write: where it is, what it holds now (nothing: it is not there) and what it will hold (nothing: it
/// goes).
pub struct FileWrite<'a> {
    pub target: &'a str,
    pub before: Option<&'a [u8]>,
    pub after: Option<&'a [u8]>,
}

/// An error of the file system by the name Node gives it.
fn name_of(error: &io::Error) -> &'static str {
    let Some(code) = error.raw_os_error() else {
        return "unknown";
    };
    if cfg!(windows) {
        return match code {
            2 | 3 | 15 | 123 | 126 | 161 | 267 | 4392 => "ENOENT",
            4 => "EMFILE",
            5 | 1314 => "EPERM",
            8 | 14 => "ENOMEM",
            17 => "EXDEV",
            19 => "EROFS",
            32 | 33 | 170 | 231 => "EBUSY",
            80 | 183 => "EEXIST",
            39 | 112 | 277 | 1129 => "ENOSPC",
            87 => "EINVAL",
            145 => "ENOTEMPTY",
            206 => "ENAMETOOLONG",
            1920 | 1005 => "EACCES",
            1117 | 1393 | 23 | 1127 => "EIO",
            _ => "UNKNOWN",
        };
    }
    let mac = cfg!(target_os = "macos");
    match code {
        1 => "EPERM",
        2 => "ENOENT",
        5 => "EIO",
        12 => "ENOMEM",
        13 => "EACCES",
        16 => "EBUSY",
        17 => "EEXIST",
        18 => "EXDEV",
        20 => "ENOTDIR",
        21 => "EISDIR",
        22 => "EINVAL",
        23 => "ENFILE",
        24 => "EMFILE",
        27 => "EFBIG",
        28 => "ENOSPC",
        30 => "EROFS",
        36 if !mac => "ENAMETOOLONG",
        39 if !mac => "ENOTEMPTY",
        40 if !mac => "ELOOP",
        62 if mac => "ELOOP",
        63 if mac => "ENAMETOOLONG",
        66 if mac => "ENOTEMPTY",
        69 if mac => "EDQUOT",
        122 if !mac => "EDQUOT",
        _ => "UNKNOWN",
    }
}

/// Windows refuses for a moment to replace a file another program is reading (a virus scan, an editor).
fn patiently(task: impl Fn() -> io::Result<()>) -> io::Result<()> {
    for tries in 0..5 {
        match task() {
            Err(error) if ["EPERM", "EACCES", "EBUSY"].contains(&name_of(&error)) => {
                thread::sleep(Duration::from_millis(20 << tries));
            }
            done => return done,
        }
    }
    task()
}

/// Makes a folder; gives those it made, the deepest first.
fn make_folder(folder: &Path) -> io::Result<Vec<PathBuf>> {
    let missing = folder.ancestors().take_while(|at| !at.exists());
    let made = missing.map(Path::to_owned).collect();
    fs::create_dir_all(folder)?;
    Ok(made)
}

/// Takes a file away, if it is there.
fn remove(file: &Path) -> io::Result<()> {
    match fs::remove_file(file) {
        Err(error) if error.kind() == ErrorKind::NotFound => Ok(()),
        done => done,
    }
}

#[derive(Default)]
struct Progress {
    /// Where the new content of each file waits; nothing for one that goes.
    staged: Vec<Option<PathBuf>>,
    /// The folders made, the deepest first.
    made: Vec<PathBuf>,
    /// How many files are in their places.
    done: usize,
}

/// Writes all the files or none. Every new content is first laid beside its file under another name; only when all of
/// them stand there do they take their places, and when one cannot, the ones before it are put back.
pub fn apply_all(files: &[FileWrite]) -> Result<(), Refusal> {
    let mut progress = Progress::default();
    if let Err(error) = apply(files, &mut progress) {
        return Err(put_back(files, progress, &error));
    }
    // a folder whose last file went goes too
    for file in files.iter().filter(|file| file.after.is_none()) {
        let target = path::at(file.target, "");
        for folder in target.ancestors().skip(1) {
            let is_empty = fs::read_dir(folder).is_ok_and(|mut held| held.next().is_none());
            if folder.exists() && (!is_empty || fs::remove_dir(folder).is_err()) {
                break;
            }
        }
    }
    Ok(())
}

/// Lays the new content of a file beside it.
fn lay(file: &FileWrite, temp: &Path) -> io::Result<()> {
    let mut open = OpenOptions::new();
    let mut laid = open.write(true).create_new(true).open(temp)?;
    laid.write_all(file.after.unwrap_or_default())?;
    if file.before.is_some() {
        let held = fs::metadata(path::at(file.target, ""))?;
        fs::set_permissions(temp, held.permissions())?;
    }
    Ok(())
}

fn apply(files: &[FileWrite], progress: &mut Progress) -> io::Result<()> {
    let mut folders = HashSet::new();
    for file in files {
        if file.after.is_none() {
            progress.staged.push(None);
            continue;
        }
        let target = path::at(file.target, "");
        let folder = target.parent().unwrap_or(&target);
        if folders.insert(folder.to_owned()) {
            progress.made.splice(..0, make_folder(folder)?);
        }
        let temp = folder.join(format!(".{}.tmp", random::hex()));
        progress.staged.push(Some(temp));
    }
    let staged: Vec<_> = files.iter().zip(&progress.staged).collect();
    let laid = each(&staged, |(file, temp)| match temp {
        Some(temp) => lay(file, temp),
        None => Ok(()),
    });
    laid.into_iter().collect::<io::Result<()>>()?;
    for (file, temp) in files.iter().zip(&progress.staged) {
        let target = path::at(file.target, "");
        patiently(|| match temp {
            Some(temp) => fs::rename(temp, &target),
            None => remove(&target),
        })?;
        progress.done += 1;
    }
    Ok(())
}

fn put_back(files: &[FileWrite], progress: Progress, error: &io::Error) -> Refusal {
    let mut lost = Vec::new();
    for file in files[..progress.done].iter().rev() {
        let target = path::at(file.target, "");
        let back = patiently(|| match file.before {
            Some(before) => fs::write(&target, before),
            None => remove(&target),
        });
        if back.is_err() {
            let name = target.file_name().unwrap_or_default();
            lost.push(name.to_string_lossy().into_owned());
        }
    }
    for temp in progress.staged.iter().flatten() {
        let _ = remove(temp);
    }
    for folder in &progress.made {
        let _ = fs::remove_dir(folder); // one that holds something stays
    }
    let why = name_of(error);
    let message = if lost.is_empty() {
        format!("Writing failed ({why}); nothing was changed.")
    } else {
        format!(
            "Writing failed ({why}), and these files could not be put back: {}. Git has what they held when last committed.",
            lost.join(", ")
        )
    };
    refuse_all("write_failed", message, lost)
}
