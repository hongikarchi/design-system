//! The mirror of the values for code, `src/tokens/tokens.ts` in the web template's shape (docs/SPEC.md, "The tokens.ts
//! mirror"): `export const tokens = { … }` whose leaves are texts and numbers. Anything else is not this shape and is
//! left alone. Read and changed as text, so that what is not changed stays as it is.

use super::edit_css::{Edit, apply_edits, line_end, line_start};
use crate::js::number;
use crate::js::pattern::pattern;
use crate::js::text::trim;
use regex::{Captures, Regex};
use std::ops::Range;
use std::sync::LazyLock;

enum Node {
    Leaf(Range<usize>),
    Branch(Branch),
}

struct Branch {
    /// What stands between its brackets.
    at: Range<usize>,
    entries: Vec<Entry>,
}

struct Entry {
    key: String,
    /// From the key to after the value; the comma is not in it.
    at: Range<usize>,
    node: Node,
}

/// More levels than this are no mirror.
const DEEPEST: usize = 200;

struct Reader<'a> {
    text: &'a str,
    at: usize,
}

impl<'a> Reader<'a> {
    fn take(&mut self, what: &Regex) -> Option<Captures<'a>> {
        let taken = what.captures(&self.text[self.at..])?;
        self.at += taken[0].len();
        Some(taken)
    }

    fn passes(&mut self, sign: char) -> bool {
        let passes = self.text[self.at..].starts_with(sign);
        self.at += usize::from(passes);
        passes
    }

    fn space(&mut self) {
        static SPACE: LazyLock<Regex> =
            LazyLock::new(|| pattern(r"^(?:\s|\/\/[^\n]*|\/\*[\s\S]*?\*\/)*"));
        self.take(&SPACE);
    }

    /// The object literal that starts here; nothing when it holds anything but objects, texts and numbers.
    fn branch(&mut self, depth: usize) -> Option<Branch> {
        static KEY: LazyLock<Regex> = LazyLock::new(|| {
            pattern(r#"^(?:([A-Za-z_$][\w$]*|\d+)|'((?:\\.|[^'\\\n])*)'|"((?:\\.|[^"\\\n])*)")"#)
        });
        static VALUE: LazyLock<Regex> = LazyLock::new(|| {
            pattern(
                r#"^(?:-?(?:\d+\.?\d*|\.\d+)|'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`[^`$\\]*`)"#,
            )
        });
        if depth > DEEPEST || !self.passes('{') {
            return None;
        }
        let from = self.at;
        let mut entries = Vec::new();
        loop {
            self.space();
            let start = self.at;
            if self.passes('}') {
                return Some(Branch {
                    at: from..start,
                    entries,
                });
            }
            let key = self.take(&KEY)?;
            let key = (1..4).find_map(|at| key.get(at))?.as_str().to_owned();
            self.space();
            if !self.passes(':') {
                return None;
            }
            self.space();
            let value = self.at;
            let node = if self.text[value..].starts_with('{') {
                Node::Branch(self.branch(depth + 1)?)
            } else {
                self.take(&VALUE)?;
                Node::Leaf(value..self.at)
            };
            let at = start..self.at;
            entries.push(Entry { key, at, node });
            self.space();
            if !self.passes(',') && !self.text[self.at..].starts_with('}') {
                return None;
            }
        }
    }
}

fn read_mirror(text: &str) -> Option<Branch> {
    // `^` of a line, as JavaScript tells one
    static HEAD: LazyLock<Regex> =
        LazyLock::new(|| pattern(r"(?:^|[\n\r\u2028\u2029])export\s+const\s+tokens\s*=\s*"));
    let at = HEAD.find(text)?.end();
    Reader { text, at }.branch(0)
}

/// The value a path of keys stands for, by the template's own rule (its tokens.test.ts).
fn name_of(keys: &[impl AsRef<str>]) -> String {
    let mut name = String::from("--");
    for (at, key) in keys.iter().enumerate() {
        name += if at > 0 { "-" } else { "" };
        for char in key.as_ref().chars() {
            if char.is_ascii_uppercase() {
                name.push('-');
            }
            name.push(char.to_ascii_lowercase());
        }
    }
    name
}

/// Words joined as one key: in camelCase, except before a digit, where only a hyphen tells the words apart.
fn joined(words: &[&str]) -> String {
    let mut words = words.iter();
    let mut key = words.next().copied().unwrap_or_default().to_owned();
    for word in words {
        if word.starts_with(|first: char| first.is_ascii_lowercase()) {
            key += &word[..1].to_ascii_uppercase();
            key += &word[1..];
        } else {
            key += "-";
            key += word;
        }
    }
    key
}

/// The ways a name can be a path of keys, the first one preferred: `--type-body-font-size` is `type.body.fontSize`, else
/// (when `type.body` is a value itself) `type.bodyFontSize`.
fn paths_of(name: &str) -> Vec<Vec<String>> {
    let words: Vec<&str> = name[2..].split('-').collect();
    let mut paths = Vec::new();
    if let [first, second, _, ..] = *words {
        paths.push(vec![first.into(), second.into(), joined(&words[2..])]);
    }
    paths.push(match *words {
        [first, second, ..] if !second.is_empty() => vec![first.into(), joined(&words[1..])],
        _ => vec![words[0].into()],
    });
    paths.retain(|keys: &Vec<String>| name_of(keys) == name);
    paths
}

/// A resolved CSS value as the mirror writes it: a length in px as a number, and a text in the quotes that need the
/// fewest escapes.
pub fn literal(value: &str) -> String {
    let number = value.strip_suffix("px").unwrap_or(value);
    // `String(Number(number)) === number`; what is no finite number is written as its word
    let read = number::read(number);
    let is_word = matches!(number, "NaN" | "Infinity" | "-Infinity");
    if is_word || (read.is_finite() && number::text(read) == number) {
        return number.into();
    }
    // the template's test compares without them
    let bare = value
        .strip_prefix('"')
        .and_then(|value| value.strip_suffix('"'));
    let text = bare.filter(|bare| !bare.contains('"')).unwrap_or(value);
    let many = |quote| text.matches(quote).count();
    let quote = if many('\'') > many('"') { "\"" } else { "'" };
    let escaped = text.replace('\\', "\\\\");
    let escaped = escaped.replace(quote, &format!("\\{quote}"));
    format!("{quote}{escaped}{quote}")
}

fn key_text(key: &str) -> String {
    static PLAIN: LazyLock<Regex> = LazyLock::new(|| pattern(r"^[A-Za-z_$][\w$]*$"));
    if PLAIN.is_match(key) {
        key.into()
    } else {
        format!("'{key}'")
    }
}

/// The path of keys to the first leaf that stands for a value, and where that leaf stands.
fn leaf_of<'a>(
    branch: &'a Branch,
    name: &str,
    above: &[&'a str],
) -> Option<(Vec<&'a str>, &'a Range<usize>)> {
    branch.entries.iter().find_map(|entry| {
        let keys = [above, &[&*entry.key]].concat();
        match &entry.node {
            Node::Branch(inner) => leaf_of(inner, name, &keys),
            Node::Leaf(at) => (name_of(&keys) == name).then_some((keys, at)),
        }
    })
}

/// The path of keys that holds a value, or nothing when the mirror does not have it.
pub fn keys_of(text: &str, name: &str) -> Option<Vec<String>> {
    let tree = read_mirror(text)?;
    let (keys, _) = leaf_of(&tree, name, &[])?;
    Some(keys.into_iter().map(str::to_owned).collect())
}

pub struct MirrorChange<'a> {
    pub name: &'a str,
    /// What the value comes to; nothing removes it.
    pub resolved: Option<String>,
    /// Whether to add it when the mirror does not have it.
    pub add: bool,
}

/// The mirror with the changes made, and the names it has no place for; nothing when the file is not a mirror.
pub fn change_mirror(text: &str, changes: &[MirrorChange]) -> Option<(String, Vec<String>)> {
    let mut left = Vec::new();
    let mut now = text.to_owned();
    for change in changes {
        let tree = read_mirror(&now)?;
        let edits = match (leaf_of(&tree, change.name, &[]), &change.resolved) {
            (Some((_, at)), Some(resolved)) => vec![Edit::new(at.clone(), literal(resolved))],
            (Some((keys, _)), None) => vec![remove_keys(&now, &tree, &keys)],
            (None, Some(resolved)) if change.add => {
                let added = add_keys(&now, &tree, &paths_of(change.name), &literal(resolved));
                added.unwrap_or_else(|| {
                    left.push(change.name.into());
                    Vec::new()
                })
            }
            _ => continue,
        };
        now = apply_edits(&now, edits);
    }
    Some((now, left))
}

/// How far a comma stands behind a value, with the comma.
fn comma_after(text: &str) -> Option<usize> {
    static COMMA: LazyLock<Regex> = LazyLock::new(|| pattern(r"^\s*,"));
    COMMA.find(text).map(|comma| comma.end())
}

fn add_keys(text: &str, tree: &Branch, paths: &[Vec<String>], value: &str) -> Option<Vec<Edit>> {
    let eol = line_end(text);
    for keys in paths {
        // the branches of the path that are there
        let (mut branch, mut depth) = (tree, 0);
        let fits = loop {
            let key = &keys[depth];
            match branch.entries.iter().find(|entry| entry.key == *key) {
                None => break true,
                Some(entry) => match &entry.node {
                    Node::Branch(inner) if depth + 1 < keys.len() => branch = inner,
                    _ => break false,
                },
            }
            depth += 1;
        };
        if !fits {
            continue;
        }
        let pad = "  ".repeat(depth);
        let mut nested = String::new();
        for (at, key) in keys.iter().enumerate().skip(depth).rev() {
            let (pad, key) = ("  ".repeat(at + 1), key_text(key));
            nested = if nested.is_empty() {
                format!("{pad}{key}: {value},")
            } else {
                format!("{pad}{key}: {{{eol}{nested}{eol}{pad}}},")
            };
        }
        let alone = format!("{eol}{nested}{eol}{pad}");
        let Some(last) = branch.entries.last() else {
            return Some(vec![Edit::new(branch.at.clone(), alone)]);
        };
        // after the last entry, its comma and what is said of it on the same line
        let comma = comma_after(&text[last.at.end..branch.at.end]);
        let from = last.at.end + comma.unwrap_or(0);
        let mut edits = Vec::new();
        if comma.is_none() {
            edits.push(Edit::new(from..from, ","));
        }
        let newline = text[from..branch.at.end].find('\n');
        edits.push(match newline {
            None => Edit::new(branch.at.end..branch.at.end, alone),
            Some(newline) => {
                let at = from + newline + 1;
                Edit::new(at..at, nested + eol)
            }
        });
        return Some(edits);
    }
    None
}

/// Takes out an entry, or the highest branch that would be left empty.
fn remove_keys(text: &str, tree: &Branch, keys: &[&str]) -> Edit {
    static REST: LazyLock<Regex> = LazyLock::new(|| pattern(r"^[ \t]*(?:\/\/[^\n]*)?\r?\n"));
    let mut branch = tree;
    let mut out: Option<&Entry> = None;
    for key in keys {
        let entry = branch.entries.iter().find(|entry| entry.key == *key);
        let entry = entry.expect("the keys lead to a leaf");
        if out.is_none() || branch.entries.len() > 1 {
            out = Some(entry);
        }
        if let Node::Branch(inner) = &entry.node {
            branch = inner;
        }
    }
    let out = out.expect("a leaf has a key");
    let end = out.at.end + comma_after(&text[out.at.end..]).unwrap_or(0);
    let from = line_start(text, out.at.start);
    match REST.find(&text[end..]) {
        Some(rest) if trim(&text[from..out.at.start]).is_empty() => {
            Edit::new(from..end + rest.end(), "")
        }
        _ => Edit::new(out.at.start..end, ""),
    }
}
