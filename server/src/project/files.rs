//! The files of a project, each named by its path from the root, with `/`.

use crate::errors::{Refusal, unreadable};
use crate::js::{json, path, text};
use serde_json::{Map, Value};
use std::fs::{self, DirEntry, FileType};
use std::io;
use std::panic::resume_unwind;
use std::sync::atomic::{AtomicUsize, Ordering};
use std::thread;

/// Whether a path stays inside the folder it is taken from: no drive, no leading `/`, no `..`.
pub fn stays_inside(file: &str) -> bool {
    !file.is_empty()
        && !file.contains(['\0', ':']) // `:` is a drive letter, or a Windows alternate data stream
        && !file.starts_with(['\\', '/'])
        && !file.split(['\\', '/']).any(|part| part == "..")
}

/// A path as the disk tells it from another: Windows and macOS do so without case.
pub fn on_disk(file: &str) -> String {
    if cfg!(any(windows, target_os = "macos")) {
        file.to_lowercase()
    } else {
        file.into()
    }
}

/// Whether an error says that there is no such file. The codes are those Node takes for it.
fn says_none(error: &io::Error) -> bool {
    let none: &[i32] = if cfg!(windows) {
        &[2, 3, 15, 123, 126, 161, 267, 4392]
    } else {
        &[2, 20] // ENOENT, ENOTDIR
    };
    error
        .raw_os_error()
        .is_some_and(|code| none.contains(&code))
}

/// Nothing for what is not there; any other error stays one.
pub fn if_there<T>(read: io::Result<T>) -> io::Result<Option<T>> {
    match read {
        Err(error) if says_none(&error) => Ok(None),
        read => read.map(Some),
    }
}

/// The bytes of a file of the project, or nothing when there is none; a folder is no file.
pub fn read_bytes(root: &str, file: &str) -> io::Result<Option<Vec<u8>>> {
    #[cfg(test)]
    crate::fixture::note(root, file);
    let at = path::at(root, file);
    let read = if_there(fs::read(&at));
    if read.is_err() && at.is_dir() {
        return Ok(None);
    }
    read
}

/// The text of bytes, or nothing when they are not UTF-8 text. A byte order mark stays in it, so that writing the text
/// back gives the same bytes.
pub fn text_of(bytes: Vec<u8>) -> Option<String> {
    text_in(&bytes)?;
    String::from_utf8(bytes).ok()
}

/// The same of bytes that stay where they are.
pub fn text_in(bytes: &[u8]) -> Option<&str> {
    if bytes.contains(&0) {
        return None;
    }
    str::from_utf8(bytes).ok()
}

/// The text of a file the program has to understand; nothing when there is none.
pub fn read_text(root: &str, file: &str) -> Result<Option<String>, Refusal> {
    let Some(bytes) = read_bytes(root, file)? else {
        return Ok(None);
    };
    let not_text = || unreadable(file.into(), "is not UTF-8 text.");
    text_of(bytes).ok_or_else(not_text).map(Some)
}

/// A JSON object of the project; nothing when there is no such file. A file that does not parse is told with its line.
pub fn read_json(root: &str, file: &str) -> Result<Option<Map<String, Value>>, Refusal> {
    let Some(text) = read_text(root, file)? else {
        return Ok(None);
    };
    let text = text.strip_prefix('\u{feff}').unwrap_or(&text);
    match json::parse(text) {
        Ok(Value::Object(json)) => Ok(Some(json)),
        Ok(_) => Err(unreadable(format!("{file}:1"), "is not a JSON object.")),
        Err(at) => {
            let line = line_of(text, at);
            Err(unreadable(format!("{file}:{line}"), "is not valid JSON."))
        }
    }
}

/// The line of a place in a text, counted from 1.
pub fn line_of(text: &str, at: usize) -> usize {
    text.as_bytes()[..at]
        .iter()
        .filter(|&&byte| byte == b'\n')
        .count()
        + 1
}

#[derive(Clone, Copy, PartialEq)]
pub enum Kind {
    File,
    Folder,
}

/// The kind of thing at a path of the project.
pub fn kind_of(root: &str, file: &str) -> io::Result<Option<Kind>> {
    let there = if_there(fs::metadata(path::at(root, file)))?;
    Ok(there.and_then(|there| kind(there.file_type())))
}

/// Whether a path of the PC is a folder. No name is none, not the folder the program runs in.
pub fn is_folder(at: &str) -> io::Result<bool> {
    Ok(!at.is_empty() && kind_of(at, "")? == Some(Kind::Folder))
}

fn kind(of: FileType) -> Option<Kind> {
    if of.is_file() {
        Some(Kind::File)
    } else {
        of.is_dir().then_some(Kind::Folder)
    }
}

/// Whether a file can name a value or import a part.
pub fn is_read(file: &str) -> bool {
    let ending = file.rsplit_once('.').map_or("", |(_, ending)| ending);
    let ending = ending.to_ascii_lowercase();
    match ending.as_str() {
        "css" | "scss" | "sass" | "less" | "vue" | "svelte" | "htm" | "html" | "mdx" | "svg" => {
            true
        }
        script => matches!(
            script.strip_prefix(['c', 'm']).unwrap_or(script),
            "js" | "ts" | "jsx" | "tsx"
        ),
    }
}

/// Whether a file's name ends so, in any case.
pub fn ends_in(file: &str, endings: &[&str]) -> bool {
    let ending = file.rsplit_once('.').map_or("", |(_, ending)| ending);
    endings.iter().any(|one| one.eq_ignore_ascii_case(ending))
}

const LEFT_OUT: [&str; 3] = [".git", "node_modules", "dist"];
/// Every file under a folder of the project, from the root, sorted. Links to folders are not followed.
pub fn files_under(root: &str, folder: &str) -> io::Result<Vec<String>> {
    let mut files = Vec::new();
    if kind_of(root, folder)? == Some(Kind::Folder) {
        walk(root, folder, &mut |file, _| {
            files.push(file);
            Ok(())
        })?;
    }
    files.sort_by(|a, b| text::order(a, b));
    Ok(files)
}

/// Gives every file under a folder that is there, in the order the disk has them, with its entry in its folder.
pub fn walk<F>(root: &str, at: &str, take: &mut F) -> io::Result<()>
where
    F: FnMut(String, &DirEntry) -> io::Result<()>,
{
    for entry in fs::read_dir(path::at(root, at))? {
        let entry = entry?;
        let name = entry.file_name().to_string_lossy().into_owned();
        if LEFT_OUT.contains(&name.as_str()) {
            continue;
        }
        let file = path::join(at, &name);
        match kind(entry.file_type()?) {
            Some(Kind::Folder) => walk(root, &file, take)?,
            Some(Kind::File) => take(file, &entry)?,
            None if kind_of(root, &file)? == Some(Kind::File) => take(file, &entry)?,
            None => {}
        }
    }
    Ok(())
}

/// Whether a file is a folder's, or the file itself.
pub fn is_under(file: &str, folder: &str) -> bool {
    folder == "."
        || file
            .strip_prefix(folder)
            .is_some_and(|rest| rest.is_empty() || rest.starts_with('/'))
}

/// The path of a file from a folder that holds it.
pub fn below<'a>(folder: &str, file: &'a str) -> &'a str {
    if folder == "." {
        return file;
    }
    file.strip_prefix(folder)
        .map_or(file, |rest| rest.trim_start_matches('/'))
}

/// How many files one request has open at once. One after the other, a virus scan makes each wait for the one before; a
/// system allows a program only so many (256 on a Mac).
const AT_ONCE: usize = 8;

/// Does the same with each of many, several at once, and gives what came of each in their order.
pub fn each<T: Sync, R: Send>(all: &[T], work: impl Fn(&T) -> R + Sync) -> Vec<R> {
    let helpers = all.len().saturating_sub(1).min(AT_ONCE - 1);
    shared(all, helpers, None, work)
}

/// As `each`, for work that goes as deep as a file nests: on threads with a stack for that. It is reserved only; what
/// is not used costs nothing.
pub fn each_deep<T: Sync, R: Send>(all: &[T], work: impl Fn(&T) -> R + Sync) -> Vec<R> {
    const DEEP: usize = 1024 * 1024 * 1024;
    shared(all, all.len().min(AT_ONCE), Some(DEEP), work)
}

/// The thread that asks helps too, unless the work needs a stack of its own.
fn shared<T: Sync, R: Send>(
    all: &[T],
    helpers: usize,
    stack: Option<usize>,
    work: impl Fn(&T) -> R + Sync,
) -> Vec<R> {
    let next = AtomicUsize::new(0);
    let some = || {
        let mut done = Vec::new();
        loop {
            let at = next.fetch_add(1, Ordering::Relaxed);
            let Some(one) = all.get(at) else {
                return done;
            };
            done.push((at, work(one)));
        }
    };
    let mut done = thread::scope(|scope| {
        let helper = |_| {
            let thread = thread::Builder::new();
            let thread = match stack {
                Some(size) => thread.stack_size(size),
                None => thread,
            };
            thread.spawn_scoped(scope, some).expect("a thread is there")
        };
        let helpers: Vec<_> = (0..helpers).map(helper).collect();
        let mut done = if stack.is_none() { some() } else { Vec::new() };
        for helper in helpers {
            done.extend(helper.join().unwrap_or_else(|panic| resume_unwind(panic)));
        }
        done
    });
    done.sort_unstable_by_key(|(at, _)| *at);
    done.into_iter().map(|(_, came)| came).collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::fixture::Site;
    use std::time::Duration;

    #[test]
    fn a_path_that_leads_outside_is_told() {
        for inside in ["a", "a/b", ".", "a/...", "..a"] {
            assert!(stays_inside(inside), "{inside}");
        }
        for outside in [
            "", "/a", "\\a", "C:/a", "a/../b", "a\\..", "..", "a\0", "a:b",
        ] {
            assert!(!stays_inside(outside), "{outside}");
        }
    }

    #[test]
    fn what_can_name_a_value_is_told_by_its_ending() {
        for read in [
            "a.css",
            "a.CTS",
            "a.mjs",
            "a.jsx",
            "a.b.svelte",
            "a.htm",
            ".svg",
        ] {
            assert!(is_read(read), "{read}");
        }
        for not in [
            "a.json", "a.md", "css", "a.css/b", "a.ccss", "a.c", "a.csts",
        ] {
            assert!(!is_read(not), "{not}");
        }
    }

    #[test]
    fn a_json_file_that_does_not_parse_is_told_with_its_line() {
        let long = format!(
            "{{\n{}  \"position 9\": }},\n  \"b\": 1\n}}\n",
            "  \"a\": 1,\n".repeat(500)
        );
        for (text, line) in [
            ("{\n  \"a\": x,\n  \"b\": 1\n}\n", 2),
            (&*long, 502),
            ("{\n  \"a\": [1,\n  ],\n  \"b\": 1\n}\n", 3),
            ("{\n  \"a\": 1,\n}\n\n", 3),
            ("{\n  \"a\": trux\n}\n", 2),
            ("{\n  \"a\": \"b\n\",\n  \"c\": 1\n}\n", 2),
            ("{\n}\n{\n}\n", 3),
            // an end too early: the empty line behind a line end is counted
            ("{\n  \"a\": {\n    \"b\": 1\n  }", 4),
            ("{\n  \"a\": 1\n", 3),
        ] {
            let at = json::parse(text).unwrap_err();
            assert_eq!(line_of(text, at), line, "{text}");
        }
    }

    #[test]
    fn what_is_done_at_once_comes_in_order() {
        let all: Vec<usize> = (0..1000).collect();
        assert_eq!(
            each(&all, |one| one * 2),
            all.iter().map(|one| one * 2).collect::<Vec<_>>()
        );
    }

    #[test]
    fn never_more_than_eight_files_are_open_at_once() {
        let site = Site::new(&[("folder/a.txt", "")]);
        let files: Vec<String> = (0..200).map(|at| format!("{at}.txt")).collect();
        for file in &files {
            site.write(&[(file, file)]);
        }
        let (now, most) = (AtomicUsize::new(0), AtomicUsize::new(0));
        let read = |file: &String| {
            most.fetch_max(now.fetch_add(1, Ordering::SeqCst) + 1, Ordering::SeqCst);
            thread::sleep(Duration::from_millis(1));
            let read = read_bytes(&site.root, file).unwrap();
            now.fetch_sub(1, Ordering::SeqCst);
            read
        };
        for read in [each(&files, read), each_deep(&files, read)] {
            assert_eq!(read[199].as_deref(), Some(&b"199.txt"[..]));
        }
        assert_eq!(most.into_inner(), AT_ONCE);
        // what is not there and what is a folder give nothing
        for none in ["gone.txt", "gone/a.txt", "folder"] {
            assert_eq!(read_bytes(&site.root, none).unwrap(), None, "{none}");
        }
        assert!(files_under(&site.root, "gone").unwrap().is_empty());
    }
}
