//! The files a project's code is read from, whatever form they are in.

use super::packed::without_packed;
use crate::js::path;
use crate::js::text::order;
use crate::project::contents::Facts;
use crate::project::files::{each_deep, ends_in, if_there, read_bytes};
use std::fs;
use std::io;
use std::sync::Arc;

pub fn is_page(file: &str) -> bool {
    ends_in(file, &["html", "htm"])
}

pub fn is_script(file: &str) -> bool {
    let kinds = ["js", "jsx", "ts", "tsx"];
    ends_in(file, &kinds)
        || ends_in(
            file,
            &["cjs", "cjsx", "cts", "ctsx", "mjs", "mjsx", "mts", "mtsx"],
        )
}

/// A text longer than this, without the pictures and fonts packed into it, is named and not read (docs/SPEC.md, "Errors
/// and limits").
const LARGEST: usize = 1024 * 1024;
/// A file larger than this is not even opened, whatever it holds.
const LARGEST_FILE: u64 = 32 * LARGEST as u64;

/// What was worked out of a file, and whether all of it was understood.
pub struct Read<T> {
    pub found: Option<T>,
    pub whole: bool,
}

/// The text of a file in whatever encoding it is. Colours, sizes and names are ASCII, so a page in an older Korean
/// encoding reads right where it matters, and its lines count the same.
fn loose_text(bytes: Vec<u8>) -> Option<String> {
    if let Some(wide) = bytes.strip_prefix(&[0xff, 0xfe]) {
        let units = wide
            .as_chunks()
            .0
            .iter()
            .map(|two| u16::from_le_bytes(*two));
        let units = std::iter::once(0xfeff).chain(units);
        let chars = char::decode_utf16(units);
        return Some(
            chars
                .map(|one| one.unwrap_or(char::REPLACEMENT_CHARACTER))
                .collect(),
        );
    }
    if bytes.contains(&0) {
        return None;
    }
    let marked = bytes.starts_with(b"\xef\xbb\xbf");
    Some(match String::from_utf8(bytes) {
        Ok(text) => text,
        Err(error) if marked => String::from_utf8_lossy(error.as_bytes()).into_owned(),
        Err(error) => error.as_bytes().iter().map(|&byte| byte as char).collect(),
    })
}

/// How long a text is to JavaScript.
pub fn length(text: &str) -> usize {
    if text.is_ascii() {
        return text.len();
    }
    text.encode_utf16().count()
}

/// A file, and what came of it.
pub type Found<'f, T> = (&'f str, Arc<Read<T>>);

/// Works something out of each file's text, without what is packed into it. It is worked out once for as long as a file
/// stays the same. Gives what came of each file, and the files that were not read whole: too large, not text, or not
/// understood. A file gone from disk, or a link, is passed over.
pub fn read_code<'f, T: Send + Sync>(
    facts: &Facts<Read<T>>,
    root: &str,
    files: &[&'f str],
    work: impl Fn(&str, &str) -> Read<T> + Sync,
) -> io::Result<(Vec<Found<'f, T>>, Vec<String>)> {
    let read = each_deep(files, |file| {
        facts.read(root, file, || {
            let there = if_there(fs::symlink_metadata(path::at(root, file)))?;
            let Some(there) = there.filter(|there| there.is_file()) else {
                return Ok(None);
            };
            let nothing = Read {
                found: None,
                whole: false,
            };
            if there.len() > LARGEST_FILE {
                return Ok(Some(nothing));
            }
            let Some(bytes) = read_bytes(root, file)? else {
                return Ok(None);
            };
            let text = loose_text(bytes).map(without_packed);
            let text = text.filter(|text| text.len() <= LARGEST || length(text) <= LARGEST);
            Ok(Some(text.map_or(nothing, |text| work(file, &text))))
        })
    });
    let mut all = Vec::new();
    let mut skipped = Vec::new();
    for (file, read) in files.iter().zip(read) {
        let Some(read) = read? else {
            continue;
        };
        if !read.whole {
            skipped.push((*file).to_owned());
        }
        all.push((*file, read));
    }
    skipped.sort_by(|a, b| order(a, b));
    Ok((all, skipped))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_text_is_read_in_whatever_encoding_it_is() {
        for (bytes, text) in [
            (&b"a\r\nb"[..], Some("a\r\nb")),
            ("\u{feff}a: 가".as_bytes(), Some("\u{feff}a: 가")),
            // the older Korean encoding
            (b"a: \xb0\xa1;", Some("a: \u{b0}\u{a1};")),
            // what is UTF-8, or says so, is no older encoding, whatever is broken in it
            ("가\u{fffd}".as_bytes(), Some("가\u{fffd}")),
            (b"\xef\xbb\xbfa\xb0;", Some("\u{feff}a\u{fffd};")),
            (b"\xff\xfea\0\x00\xac", Some("\u{feff}a가")),
            // half of a pair, and half of a unit
            (b"\xff\xfe\x3d\xd8a\0b", Some("\u{feff}\u{fffd}a")),
            (b"a\0b", None),
            (b"\xfe\xff\0a", None),
        ] {
            assert_eq!(loose_text(bytes.to_vec()).as_deref(), text, "{bytes:?}");
        }
        assert_eq!(length("a가😀"), 4);
    }
}
