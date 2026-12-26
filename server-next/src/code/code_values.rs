//! `list_code_values` (docs/SPEC.md, "Building a design system back from code").

use super::code_files::{Read, is_page, is_script, length, read_code};
use super::literals::{Kind, Literal, literals_of, size_names, size_of_variable, variables_in};
use super::markup::{Piece, markup_of};
use super::script::read_script;
use super::script_literals::{pixels, script_literals};
use super::script_styles::script_styles;
use super::styles::styles_of;
use super::suggest::{CodeUse, CodeValue, suggest, use_of};
use crate::errors::Refusal;
use crate::js::pattern::{any_case, pattern};
use crate::js::text::compare_numbers;
use crate::project::contents::Facts;
use crate::project::files::ends_in;
use crate::project::git::project_files;
use crate::project::layout::{ProjectLayout, WEB_MIRROR};
use regex::Regex;
use serde::Serialize;
use std::cmp::Reverse;
use std::collections::{HashMap, HashSet};
use std::sync::LazyLock;

fn is_sheet(file: &str) -> bool {
    ends_in(file, &["css", "scss"])
}

/// What a literal stands in.
#[derive(Clone, Copy, PartialEq)]
pub enum Place {
    Style,
    /// An attribute that takes no `var()`.
    Attribute,
    /// A script's own text outside every style.
    Script,
}

/// A literal of a file.
struct FileLiteral {
    literal: Literal,
    line: usize,
    place: Place,
    /// The variable it is the value of: a size is a type size only when type is set in that variable.
    variable: Option<String>,
    used: Option<CodeUse>,
}

/// What a file says of colours and sizes.
#[derive(Default)]
struct FileLiterals {
    /// In the order they are written.
    literals: Vec<FileLiteral>,
    /// The variables type is set in here, and what each variable declared here refers to.
    sizes: Vec<String>,
    refers: Vec<(String, Vec<String>)>,
    built: bool,
}

/// Puts a file's declarations together, each at its place in it. What a style says comes first: the same characters are
/// not counted again as a script's own.
#[derive(Default)]
struct Reader {
    of: FileLiterals,
    seen: HashSet<(Kind, usize)>,
}

impl Reader {
    fn take(&mut self, property: &str, value: &str, at: usize, place: Place) {
        let used = use_of(property);
        let mut add = |mut literal: Literal, variable: Option<&str>| {
            literal.at += at;
            if self.seen.insert((literal.kind, literal.at)) {
                self.of.literals.push(FileLiteral {
                    literal,
                    line: 0,
                    place,
                    variable: variable.map(str::to_owned),
                    used,
                });
            }
        };
        for one in literals_of(property, value) {
            if place != Place::Script || one.kind != Kind::Space {
                add(one, None);
            }
        }
        self.of.sizes.extend(size_names(property, value));
        if property.starts_with("--") || property.starts_with('$') {
            for one in size_of_variable(value) {
                add(one, Some(property));
            }
            self.of.refers.push((property.into(), variables_in(value)));
        }
    }

    /// Reads a script that starts at `from` in the file; whether it parses.
    fn script(&mut self, file: &str, text: &str, from: usize) -> bool {
        /// A script without any of these words declares nothing; parsing it would only take time.
        static LOOKS: LazyLock<Regex> = LazyLock::new(|| {
            any_case(
                r"style|font|color|background|border|margin|padding|gap|fill|stroke|#[\da-f]{3}|rgb|hsl",
            )
        });
        if !LOOKS.is_match(text) {
            return true;
        }
        let read = read_script(file, text, |program| {
            script_styles(program, text, &mut |property, value, at| {
                self.take(property, value, from + at, Place::Style);
            });
            script_literals(program, text, &mut |property, value, at| {
                self.take(property, value, from + at, Place::Script);
            });
        });
        read.is_some()
    }

    /// Reads the declarations of a file; whether every script in it parses.
    fn file(&mut self, file: &str, text: &str) -> bool {
        /// The `type` of a <script> that is JavaScript.
        static JAVASCRIPT: LazyLock<Regex> =
            LazyLock::new(|| pattern(r"^(|module|(text|application)\/(javascript|babel|jsx))$"));
        if is_sheet(file) {
            let scss = ends_in(file, &["scss"]);
            styles_of(text, scss, &mut |property, value, at| {
                self.take(property, value, at, Place::Style);
            });
            return true;
        }
        if is_script(file) {
            return self.script(file, text, 0);
        }
        let mut whole = true;
        markup_of(text, |piece, text, from| match piece {
            Piece::Attribute { property, scaled } => {
                if let Some(value) = pixels(text, scaled) {
                    self.take(property, &value, from, Place::Attribute);
                }
            }
            Piece::Script { r#type } => {
                if JAVASCRIPT.is_match(&r#type) {
                    whole &= self.script("page.js", text, from);
                }
            }
            Piece::Sheet | Piece::Style => styles_of(text, false, &mut |property, value, at| {
                self.take(property, value, from + at, Place::Style);
            }),
        });
        whole
    }
}

/// Whether a file is made from others: a bundle or a minified copy. A wrong yes costs little (`read_code_entries`).
fn is_built(file: &str, text: &str) -> bool {
    static NAMED: LazyLock<Regex> =
        LazyLock::new(|| any_case(r"\.min\.\w+$|(^|\/)(dist|vendor)\/"));
    static BUNDLER: LazyLock<Regex> =
        LazyLock::new(|| pattern(r"(?mR)__webpack_require__|^\s*\/\/ ?#region \S+\.\w+$"));
    // a bundler names each file it puts in on a line of its own
    static FILE: LazyLock<Regex> = LazyLock::new(|| {
        pattern(r"(?mR)^\s*(\/\/|\/\*) (\S+\/)?[\w@.-]+\.([cm]?[jt]sx?|s?css)( \*\/)?$")
    });
    if is_page(file) {
        return false;
    }
    if NAMED.is_match(file) || BUNDLER.is_match(text) || FILE.find_iter(text).nth(2).is_some() {
        return true;
    }
    let lines = text.bytes().filter(|&byte| byte == b'\n').count() + 1;
    // so much of UTF-8 at least
    text.len() > 5000 && text.len() / lines >= 1000 && {
        let length = length(text);
        length > 5000 && length > lines * 1000
    }
}

fn literals_in(file: &str, text: &str) -> Read<FileLiterals> {
    let mut reader = Reader::default();
    let whole = reader.file(file, text);
    let mut found = reader.of;
    found.literals.sort_by_key(|one| one.literal.at);
    let (mut line, mut read) = (1, 0);
    for one in &mut found.literals {
        let between = &text.as_bytes()[read..one.literal.at];
        line += between.iter().filter(|&&byte| byte == b'\n').count();
        read = one.literal.at;
        one.line = line;
    }
    found.built = is_built(file, text);
    Read {
        found: Some(found),
        whole,
    }
}

/// One use of a value.
pub struct Used {
    pub file: String,
    /// Where it stands in the file's text without what is packed into it, and what is written there.
    pub at: usize,
    pub text: String,
    pub line: usize,
    pub used: Option<CodeUse>,
    pub place: Place,
    /// Whether its file is made from others.
    pub built: bool,
}

/// A value of a project's code with each of its uses.
pub struct CodeEntry {
    pub kind: Kind,
    pub key: String,
    /// Of several writings of the same value, the one used most.
    pub value: String,
    pub uses: Vec<Used>,
    /// Whether every use is a script's own text outside every style.
    pub in_script: bool,
}

#[derive(Serialize)]
pub struct CodeValues {
    values: Vec<CodeValue>,
    skipped: Vec<String>,
}

/// Every literal colour, type size and spacing of a project's code, the most used first within its kind, near ones
/// together, each with its use and a suggested name.
pub fn read_code_values(layout: &ProjectLayout) -> Result<CodeValues, Refusal> {
    let (entries, skipped) = read_code_entries(layout)?;
    Ok(CodeValues {
        values: suggest(&entries),
        skipped,
    })
}

/// Every literal colour, type size and spacing of a project's code with each of its uses, the most used first within
/// its kind; and the files not read whole.
pub fn read_code_entries(layout: &ProjectLayout) -> Result<(Vec<CodeEntry>, Vec<String>), Refusal> {
    static LITERALS: Facts<Read<FileLiterals>> = Facts::new();
    let listing = project_files(&layout.root)?;
    // the mirror says the value files' values again
    let own = |file: &str| file == WEB_MIRROR || layout.value_files.iter().any(|one| one == file);
    let reads = |file: &str| is_sheet(file) || is_page(file) || is_script(file);
    let files: Vec<&str> = listing
        .tracked()
        .filter(|file| reads(file) && !own(file))
        .collect();
    let (read, skipped) = read_code(&LITERALS, &layout.root, &files, literals_in)?;
    let read: Vec<(&str, &FileLiterals)> = read
        .iter()
        .filter_map(|(file, read)| Some((*file, read.found.as_ref()?)))
        .collect();

    // a size variable may take its size from another one
    let mut refers: HashMap<&str, Vec<&str>> = HashMap::new();
    for (name, to) in read.iter().flat_map(|(_, found)| &found.refers) {
        let to = to.iter().map(String::as_str);
        refers.entry(name).or_default().extend(to);
    }
    let sizes = read.iter().flat_map(|(_, found)| &found.sizes);
    let mut next: Vec<&str> = sizes.map(String::as_str).collect();
    let mut sizes: HashSet<&str> = HashSet::new();
    while let Some(name) = next.pop() {
        if sizes.insert(name) {
            next.extend(refers.get(name).into_iter().flatten());
        }
    }

    struct Entry {
        entry: CodeEntry,
        texts: Vec<(String, usize)>,
    }
    let mut entries: Vec<Entry> = Vec::new();
    let mut places: HashMap<(Kind, &str), usize> = HashMap::new();
    for built in [false, true] {
        // a built file repeats its sources: it adds only what no other file has
        let known = if built { entries.len() } else { 0 };
        for (file, found) in read.iter().filter(|(_, found)| found.built == built) {
            for one in &found.literals {
                let Literal {
                    kind,
                    key,
                    text,
                    at,
                } = &one.literal;
                let place = places.get(&(*kind, &**key)).copied();
                let variable = one.variable.as_deref();
                if place.is_some_and(|place| place < known)
                    || variable.is_some_and(|name| !name.is_empty() && !sizes.contains(name))
                {
                    continue;
                }
                let place = place.unwrap_or_else(|| {
                    places.insert((*kind, key), entries.len());
                    entries.push(Entry {
                        entry: CodeEntry {
                            kind: *kind,
                            key: key.clone(),
                            value: String::new(),
                            uses: Vec::new(),
                            in_script: true,
                        },
                        texts: Vec::new(),
                    });
                    entries.len() - 1
                });
                let Entry { entry, texts } = &mut entries[place];
                entry.uses.push(Used {
                    file: (*file).into(),
                    at: *at,
                    text: text.clone(),
                    line: one.line,
                    used: one.used,
                    place: one.place,
                    built,
                });
                entry.in_script &= one.place == Place::Script;
                match texts.iter_mut().find(|(known, _)| known == text) {
                    Some((_, many)) => *many += 1,
                    None => texts.push((text.clone(), 1)),
                }
            }
        }
    }

    let mut found: Vec<CodeEntry> = entries
        .into_iter()
        .map(|Entry { mut entry, texts }| {
            // the first of those used as often
            let most = texts.into_iter().rev().max_by_key(|(_, many)| *many);
            entry.value = most.map(|(text, _)| text).unwrap_or_default();
            entry
        })
        .collect();
    found.sort_by(|a, b| {
        let rank = |one: &CodeEntry| (one.kind, one.in_script, Reverse(one.uses.len()));
        rank(a)
            .cmp(&rank(b))
            .then_with(|| compare_numbers(&a.value, &b.value))
    });
    Ok((found, skipped))
}

#[cfg(test)]
mod tests;
