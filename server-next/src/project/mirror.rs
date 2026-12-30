//! The mirror of the values for code, `src/tokens/tokens.ts` in the web template's shape (docs/SPEC.md, "The tokens.ts
//! mirror"): `export const tokens = { … }` whose leaves are texts and numbers. Anything else is not this shape and is
//! left alone. Read and changed as text, so that what is not changed stays as it is.

use super::edit_css::{Edit, apply_edits, line_end, line_start};
use crate::js::number;
use crate::js::pattern::pattern;
use crate::js::text::trim;
use regex::{Captures, Regex};
use std::collections::HashMap;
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
    /// After its comma, which a comment may part from the value; the end of `at` without one.
    next: usize,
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
            self.space();
            let next = if self.passes(',') {
                self.at
            } else if self.text[self.at..].starts_with('}') {
                at.end
            } else {
                return None;
            };
            entries.push(Entry {
                key,
                at,
                next,
                node,
            });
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
    // The leaves of `now` by name, and the new texts of some by place. They wait: a new text moves no other leaf's key.
    let mut places = None;
    let mut edits: HashMap<usize, Edit> = HashMap::new();
    for change in changes {
        if places.is_none() {
            let mut all = HashMap::new();
            put_places(&read_mirror(&now)?, &[], &mut all);
            places = Some(all);
        }
        let at = places.as_ref().and_then(|places| places.get(change.name));
        if let (Some(at), Some(resolved)) = (at, &change.resolved) {
            edits.insert(at.start, Edit::new(at.clone(), literal(resolved)));
            continue;
        }
        if at.is_none() && (change.resolved.is_none() || !change.add) {
            continue;
        }
        now = apply_edits(&now, edits.drain().map(|(_, edit)| edit).collect());
        places = None;
        let tree = read_mirror(&now)?;
        let edit = match &change.resolved {
            Some(resolved) => add_keys(&now, &tree, &paths_of(change.name), &literal(resolved)),
            None => {
                leaf_of(&tree, change.name, &[]).map(|(keys, _)| remove_keys(&now, &tree, &keys))
            }
        };
        match edit {
            Some(edit) => now = apply_edits(&now, vec![edit]),
            None => left.push(change.name.into()),
        }
    }
    Some((apply_edits(&now, edits.into_values().collect()), left))
}

/// Puts down where the leaves of a mirror stand, by the value each stands for: the first one of each.
fn put_places<'a>(branch: &'a Branch, above: &[&'a str], all: &mut HashMap<String, Range<usize>>) {
    for entry in &branch.entries {
        let keys = [above, &[&*entry.key]].concat();
        match &entry.node {
            Node::Branch(inner) => put_places(inner, &keys, all),
            Node::Leaf(at) => {
                all.entry(name_of(&keys)).or_insert_with(|| at.clone());
            }
        }
    }
}

fn add_keys(text: &str, tree: &Branch, paths: &[Vec<String>], value: &str) -> Option<Edit> {
    // the space and comments up to the end of the line, also past a comment that goes on over several
    static REST: LazyLock<Regex> =
        LazyLock::new(|| pattern(r"^(?:[^\S\n]|\/\/[^\n]*|\/\*[\s\S]*?\*\/)*\n?"));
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
            return Some(Edit::new(branch.at.clone(), alone));
        };
        // after the last entry, its comma and what is said of it on the same line
        let from = last.at.end;
        let end = last.next + REST.find(&text[last.next..]).map_or(0, |rest| rest.end());
        let comma = if last.next > from { "" } else { "," };
        let after = &text[from..end];
        let added = if text[last.next..end].ends_with('\n') {
            nested + eol
        } else {
            alone
        };
        return Some(Edit::new(from..end, format!("{comma}{after}{added}")));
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
    let end = out.next;
    let from = line_start(text, out.at.start);
    match REST.find(&text[end..]) {
        Some(rest) if trim(&text[from..out.at.start]).is_empty() => {
            Edit::new(from..end + rest.end(), "")
        }
        _ => Edit::new(out.at.start..end, ""),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::BTreeMap;

    fn changed(object: &str, name: &str, resolved: Option<&str>) -> String {
        let change = MirrorChange {
            name,
            resolved: resolved.map(str::to_owned),
            add: true,
        };
        let text = format!("export const tokens = {object};");
        let (text, left) = change_mirror(&text, &[change]).unwrap();
        assert!(left.is_empty(), "{object}");
        assert!(read_mirror(&text).is_some(), "{text}");
        assert_eq!(keys_of(&text, name).is_some(), resolved.is_some(), "{text}");
        let head = "export const tokens = ".len();
        text[head..text.len() - 1].into()
    }

    #[test]
    fn a_value_is_added_however_the_last_one_its_comma_and_comments_stand() {
        let b = "\n  b: 2,\n";
        for (object, after) in [
            ("{a: 1}", format!("{{a: 1,{b}}}")),
            ("{ a: 1 }", format!("{{ a: 1, {b}}}")),
            ("{a: 1 /* n */,}", format!("{{a: 1 /* n */,{b}}}")),
            ("{a: 1 // n, m\n}", "{a: 1, // n, m\n  b: 2,\n}".into()),
            ("{\n  a: 1}", format!("{{\n  a: 1,{b}}}")),
            (
                "{\n  a: 1, /* n\n m */\n}",
                "{\n  a: 1, /* n\n m */\n  b: 2,\n}".into(),
            ),
            (
                "{\r\n  a: 1 /* 한 */\r\n}",
                "{\r\n  a: 1, /* 한 */\r\n  b: 2,\r\n}".into(),
            ),
            ("{a: {c: 1}}", format!("{{a: {{c: 1}},{b}}}")),
        ] {
            assert_eq!(changed(object, "--b", Some("2px")), after);
        }
        assert_eq!(
            changed("{b: {a: 1}}", "--b-c", Some("2px")),
            "{b: {a: 1,\n    c: 2,\n  }}"
        );
    }

    #[test]
    fn a_value_is_taken_out_with_its_comma_also_behind_a_comment() {
        for (object, after) in [
            ("{a: 1 /* n */, b: 2}", "{ b: 2}"),
            ("{\n  a: 1 /* n */,\n  b: 2,\n}", "{\n  b: 2,\n}"),
            ("{b: 2, a: 1}", "{b: 2, }"),
        ] {
            assert_eq!(changed(object, "--a", None), after);
        }
    }

    #[test]
    fn a_file_of_another_shape_is_left_alone() {
        for text in [
            "export const ui = [];",
            "export const tokens = { color: { accent: pick('x') } };",
            "export const tokens = { ...base };",
        ] {
            let change = MirrorChange {
                name: "--color-accent",
                resolved: Some("red".into()),
                add: true,
            };
            assert!(change_mirror(text, &[change]).is_none(), "{text}");
        }
    }

    /// What an object of a mirror says: each value by its name.
    fn said(object: &str) -> BTreeMap<String, String> {
        let text = format!("export const tokens = {object};");
        let mut places = HashMap::new();
        put_places(&read_mirror(&text).unwrap(), &[], &mut places);
        let said = places.into_iter();
        said.map(|(name, at)| (name, text[at].into())).collect()
    }

    fn all(values: &[(&str, &str)]) -> BTreeMap<String, String> {
        let owned = |(name, value): &(&str, &str)| ((*name).into(), (*value).into());
        values.iter().map(owned).collect()
    }

    #[test]
    fn a_mirror_can_be_read_after_a_change_however_its_last_value_comma_and_comments_stand() {
        let lasts = [
            "1",
            "1,",
            "1 /* n */",
            "1 /* n */,",
            "1, /* n */",
            "1 /* n\n , */",
            "1, /*\n*/",
        ];
        let around = [
            ("", ""),
            (" ", " "),
            ("\n", "\n"),
            ("\n", ""),
            ("\r\n", "\r\n"),
        ];
        for last in lasts {
            for (open, close) in around {
                for (object, first) in [
                    (format!("{{{open}a: {last}{close}}}"), "--a"),
                    (format!("{{{open}b: {{a: {last}{close}}}}}"), "--b-a"),
                    (
                        format!("{{{open}b: {{a: {last} // n, m\n}}{close}}}"),
                        "--b-a",
                    ),
                ] {
                    let now = changed(&object, "--b-c", Some("2px"));
                    assert_eq!(said(&now), all(&[(first, "1"), ("--b-c", "2")]), "{object}");
                }
            }
        }
        for gap in ["", " ", " /* n */", " // n, m\n", " /* n\n */ "] {
            for (object, left) in [
                (format!("{{b: {{c: 2{gap}, a: 1}}}}"), "--b-a"),
                (format!("{{\n  b: {{c: 2}}{gap},\n  a: 1{gap}}}"), "--a"),
            ] {
                let now = changed(&object, "--b-c", None);
                assert_eq!(said(&now), all(&[(left, "1")]), "{object}");
            }
        }
        // what is not changed stays as it is
        assert_eq!(
            changed("{a: 1 /* one */}", "--b-c", Some("2px")),
            "{a: 1, /* one */\n  b: {\n    c: 2,\n  },\n}"
        );
    }

    #[test]
    fn changes_made_together_come_to_what_they_come_to_one_by_one() {
        let text = "export const tokens = {\n  a: { b: 1, c: 'x' },\n  aB: 2,\n  d: 3, // three\n  e: \"4\",\n};\n";
        let wanted = [
            ("--d", Some("10000px"), false),
            ("--a-b", Some("\"long\" text"), false),
            ("--none", Some("1px"), false),
            ("--a-n", Some("5px"), true),
            ("--a-n", Some("6px"), false),
            ("--e", None, false),
            ("--none", None, false),
            ("--a", Some("7px"), true),
            ("--a-c", Some("8px"), false),
            ("--d", Some("9px"), false),
        ];
        let change = |(name, resolved, add): (&'static str, Option<&str>, bool)| MirrorChange {
            name,
            resolved: resolved.map(str::to_owned),
            add,
        };
        let (mut last, mut left) = (text.to_owned(), Vec::new());
        for one in wanted {
            let (next, more) = change_mirror(&last, &[change(one)]).unwrap();
            last = next;
            left.extend(more);
        }
        let together = change_mirror(text, &wanted.map(change)).unwrap();
        assert_eq!(together, (last, left));
        assert_eq!(together.1, ["--a"]);
    }

    #[test]
    fn a_name_finds_its_place_whatever_is_there() {
        for (object, name, part) in [
            (
                "{}",
                "--type-body-font-size",
                "{\n  type: {\n    body: {\n      fontSize: 4,\n    },\n  },\n}",
            ),
            (
                "{\n  color: {\n    ink: 'a',\n  },\n}",
                "--color-ink-2",
                "'ink-2': 4,",
            ),
        ] {
            let now = changed(object, name, Some("4px"));
            assert!(now.contains(part), "{now}");
        }
        let change = MirrorChange {
            name: "--a-b",
            resolved: Some("4px".into()),
            add: true,
        };
        let text = "export const tokens = { a: { b: { c: 1 } } };";
        let (after, left) = change_mirror(text, &[change]).unwrap();
        assert_eq!((&*after, left), (text, vec!["--a-b".into()]));
    }
}
