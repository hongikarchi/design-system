//! Node's `path`, and the two ways its `fs` finds where a path really lies. A project's own paths are written with `/`
//! on every system; a path of the PC as the system writes it.

use std::path::{Path, PathBuf};
use std::{env, fs, io};

/// `path.posix.normalize`.
pub fn normalize(path: &str) -> String {
    let whole = path.starts_with('/');
    let mut kept = tidied(path.split('/'), !whole);
    if kept.is_empty() && !whole {
        kept.push(".");
    }
    let mut text = if whole { "/".into() } else { String::new() };
    text += &kept.join("/");
    if path.ends_with('/') && !text.ends_with('/') {
        text.push('/');
    }
    text
}

/// The parts of a path without those that say nothing. One that leads above its beginning stays only when `above`.
fn tidied<'a>(parts: impl Iterator<Item = &'a str>, above: bool) -> Vec<&'a str> {
    let mut kept: Vec<&str> = Vec::new();
    for part in parts {
        match part {
            "" | "." => {}
            ".." if kept.last().is_some_and(|last| *last != "..") => drop(kept.pop()),
            ".." if !above => {}
            part => kept.push(part),
        }
    }
    kept
}

/// `path.posix.join`.
pub fn join(folder: &str, path: &str) -> String {
    normalize(&match (folder, path) {
        ("", path) => path.to_owned(),
        (folder, "") => folder.to_owned(),
        (folder, path) => format!("{folder}/{path}"),
    })
}

/// `path.posix.dirname` of a normalized path.
pub fn folder_of(path: &str) -> &str {
    match path.rfind('/') {
        None => ".",
        Some(0) => "/",
        Some(at) => &path[..at],
    }
}

/// `path.posix.basename` of a normalized path.
pub fn name_of(path: &str) -> &str {
    path.rsplit('/').next().unwrap_or_default()
}

/// `path.extname` of a file's name: from its last point, unless that is where the name begins.
pub fn extension(name: &str) -> &str {
    match name.rfind('.') {
        None | Some(0) => "",
        Some(at) if name == ".." => &name[at + 1..],
        Some(at) => &name[at..],
    }
}

/// `path.resolve(folder, path)`: a whole path, tidied, whatever is there. The folder is a whole path itself, or empty
/// for the one the program was started in.
pub fn resolve(folder: &str, path: &str) -> String {
    let here;
    let folder = if folder.is_empty() {
        here = env::current_dir().unwrap_or_default();
        &*here.to_string_lossy()
    } else {
        folder
    };
    let (own, own_whole, rest) = system::split(path);
    let (device, _, before) = system::split(folder);
    let device = if own.is_empty() { &device } else { &own };
    let before = if own_whole { "" } else { before };
    let parts = before.split(system::IS_SEPARATOR);
    let parts = tidied(parts.chain(rest.split(system::IS_SEPARATOR)), false);
    format!(
        "{device}{}{}",
        system::SEPARATOR,
        parts.join(system::SEPARATOR)
    )
}

/// `path.isAbsolute`.
pub fn is_whole(path: &str) -> bool {
    system::split(path).1
}

/// `path.relative`, with `/`: how one whole path is reached from another.
pub fn relative(from: &str, to: &str) -> String {
    let (from, to) = (resolve("", from), resolve("", to));
    let parts = |path: &str| -> Vec<String> {
        let parts = path
            .split(system::SEPARATOR)
            .filter(|part| !part.is_empty());
        parts.map(str::to_owned).collect()
    };
    let (from, to_parts) = (parts(&from), parts(&to));
    let same = |(a, b): &(&String, &String)| {
        a == b || cfg!(windows) && a.to_lowercase() == b.to_lowercase()
    };
    let shared = from.iter().zip(&to_parts).take_while(same).count();
    if cfg!(windows) && shared == 0 {
        return to.replace('\\', "/");
    }
    let mut way = vec![".."; from.len() - shared];
    way.extend(to_parts[shared..].iter().map(String::as_str));
    way.join("/")
}

/// Where a file of a folder lies, for the system: the whole path, which Windows then takes letter for letter.
pub fn at(folder: &str, file: &str) -> PathBuf {
    system::exact(resolve(folder, file))
}

/// `fs.realpathSync`: every link on the way followed, the names as they were given.
pub fn real(path: &str) -> io::Result<String> {
    let mut whole = resolve("", path);
    let mut links = 0;
    'whole: loop {
        let mut from = whole.len() - system::split(&whole).2.len();
        while from < whole.len() {
            let end = whole[from..]
                .find(system::SEPARATOR)
                .map_or(whole.len(), |at| from + at);
            let here = system::exact(whole[..end].to_owned());
            if fs::symlink_metadata(&here)?.file_type().is_symlink() {
                links += 1;
                if links > 40 {
                    return Err(io::Error::other("too many links, one behind the other"));
                }
                let to = plain(&fs::read_link(&here)?);
                let rest = whole[end..].trim_start_matches(system::SEPARATOR);
                whole = resolve(&resolve(&whole[..from], &to), rest);
                continue 'whole;
            }
            from = end + 1;
        }
        return Ok(whole);
    }
}

/// `fs.realpathSync.native`: where the system says it lies, the names as they are on disk.
pub fn real_on_disk(path: &str) -> io::Result<String> {
    Ok(plain(&fs::canonicalize(system::exact(resolve("", path)))?))
}

/// A path without what Windows puts before one that is to be taken letter for letter.
fn plain(path: &Path) -> String {
    let path = path.to_string_lossy();
    if let Some(share) = path.strip_prefix(r"\\?\UNC\") {
        return format!(r"\\{share}");
    }
    path.strip_prefix(r"\\?\").unwrap_or(&path).to_owned()
}

#[cfg(windows)]
mod system {
    use std::path::PathBuf;

    pub const SEPARATOR: &str = "\\";
    pub const IS_SEPARATOR: [char; 2] = ['\\', '/'];

    /// The drive or the share a path names, whether the path is whole, and what follows.
    pub fn split(path: &str) -> (String, bool, &str) {
        let named = |path: &str| path.find(IS_SEPARATOR).unwrap_or(path.len());
        let bytes = path.as_bytes();
        let is_separator = |at: usize| matches!(bytes.get(at), Some(b'\\' | b'/'));
        if is_separator(0) {
            let after = &path[1..];
            if is_separator(1) {
                let server = &path[2..2 + named(&path[2..])];
                let behind = path[2 + server.len()..].trim_start_matches(IS_SEPARATOR);
                if server == "." || server == "?" {
                    return (format!(r"\\{server}"), true, &path[3..]);
                }
                let share = &behind[..named(behind)];
                if !server.is_empty() && !share.is_empty() {
                    return (format!(r"\\{server}\{share}"), true, &behind[share.len()..]);
                }
            }
            return (String::new(), true, after);
        }
        if bytes.first().is_some_and(u8::is_ascii_alphabetic) && bytes.get(1) == Some(&b':') {
            let whole = is_separator(2);
            return (path[..2].into(), whole, &path[2 + usize::from(whole)..]);
        }
        (String::new(), false, path)
    }

    pub fn exact(path: String) -> PathBuf {
        if let Some(share) = path.strip_prefix(r"\\") {
            if share.starts_with(['?', '.']) {
                return path.into();
            }
            return format!(r"\\?\UNC\{share}").into();
        }
        format!(r"\\?\{path}").into()
    }
}

#[cfg(not(windows))]
mod system {
    use std::path::PathBuf;

    pub const SEPARATOR: &str = "/";
    pub const IS_SEPARATOR: char = '/';

    pub fn split(path: &str) -> (String, bool, &str) {
        match path.strip_prefix('/') {
            Some(rest) => (String::new(), true, rest),
            None => (String::new(), false, path),
        }
    }

    pub fn exact(path: String) -> PathBuf {
        path.into()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_path_of_a_project_is_tidied_as_node_does_it() {
        for (path, tidy) in [
            ("", "."),
            ("./", "./"),
            ("a//b/../c/", "a/c/"),
            ("../a/../../b", "../../b"),
            ("/../a/.", "/a"),
            ("a/..", "."),
            ("/", "/"),
        ] {
            assert_eq!(normalize(path), tidy, "{path}");
        }
        assert_eq!(join(".", "a.css"), "a.css");
        assert_eq!(join("src/tokens", "../a.css"), "src/a.css");
        assert_eq!(join("", ""), ".");
        assert_eq!(
            [folder_of("a/b"), folder_of("a"), folder_of("/a")],
            ["a", ".", "/"]
        );
    }

    #[test]
    fn an_extension_is_what_node_takes_for_one() {
        for (name, found) in [
            ("a.b.css", ".css"),
            ("a.", "."),
            (".hidden", ""),
            (".hidden.js", ".js"),
            ("..", ""),
            ("a", ""),
            ("", ""),
        ] {
            assert_eq!(extension(name), found, "{name}");
        }
    }

    #[cfg(windows)]
    #[test]
    fn a_path_of_the_pc_is_the_one_node_makes_of_it() {
        for (folder, path, whole) in [
            (r"C:\a", r"b/..\c", r"C:\a\c"),
            (r"C:\a", r"\b", r"C:\b"),
            (r"C:\a", r"D:\b\", r"D:\b"),
            (r"C:\a", r"..\..\b.", r"C:\b."),
            (r"C:\", "", r"C:\"),
            (r"\\server\share\a", "../../b", r"\\server\share\b"),
            (r"C:\a", "//server/share", r"\\server\share\"),
            (r"C:\a", r"\\?\C:\b", r"\\?\C:\b"),
        ] {
            assert_eq!(resolve(folder, path), whole, "{folder} {path}");
        }
        for (path, whole) in [("C:a", false), ("C:/a", true), (r"\a", true), ("a", false)] {
            assert_eq!(is_whole(path), whole, "{path}");
        }
        assert_eq!(relative(r"C:\A\b", r"c:\a\B\C\d"), "C/d");
        assert_eq!(relative(r"C:\a\b", r"C:\a"), "..");
        assert_eq!(relative(r"C:\a", r"D:\b"), "D:/b");
        assert_eq!(at(r"C:\a", "b/c."), Path::new(r"\\?\C:\a\b\c."));
        assert_eq!(at(r"\\s\t\a", "b"), Path::new(r"\\?\UNC\s\t\a\b"));
    }

    #[cfg(not(windows))]
    #[test]
    fn a_path_of_the_pc_is_the_one_node_makes_of_it() {
        assert_eq!(resolve("/a", "../../b/"), "/b");
        assert_eq!(resolve("/a", "/b"), "/b");
        assert_eq!(relative("/a/b", "/a/c/d"), "../c/d");
        assert!(is_whole("/a") && !is_whole("a"));
    }

    #[test]
    fn a_link_on_the_way_is_followed() {
        let folder = env::temp_dir().join(format!("design-system-links-{}", std::process::id()));
        fs::create_dir_all(folder.join("real/inside")).unwrap();
        let folder = real_on_disk(&folder.to_string_lossy()).unwrap();
        let (link, to) = (at(&folder, "link"), at(&folder, "real"));
        #[cfg(windows)]
        let made = std::process::Command::new("cmd")
            .args(["/c", "mklink", "/J"])
            .args([plain(&link), plain(&to)])
            .output()
            .is_ok();
        #[cfg(not(windows))]
        let made = std::os::unix::fs::symlink(&to, &link).is_ok();
        assert!(made);
        let given = resolve(&folder, "link/inside");
        let found = resolve(&folder, "real/inside");
        assert_eq!(real(&given).unwrap(), found);
        assert_eq!(real_on_disk(&given).unwrap(), found);
        assert!(real(&resolve(&folder, "none")).is_err());
        fs::remove_dir_all(at(&folder, "")).unwrap();
    }
}
