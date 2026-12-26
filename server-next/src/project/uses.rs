//! What uses a value.

use super::css::without_comments;
use super::edit_css::{Edit, apply_edits};
use super::files::{each, ends_in, is_read, read_bytes, text_of};
use super::git::project_files;
use super::layout::{ProjectLayout, WEB_MIRROR};
use super::mirror::keys_of;
use super::values::{Value, ValueFile, refs_of};
use crate::errors::Refusal;
use crate::js::pattern::pattern;
use regex::Regex;
use std::io;
use std::sync::LazyLock;

/// Whether a text has a match that no character of a name follows.
fn has_whole(text: &str, what: &Regex, goes_on: fn(char) -> bool) -> bool {
    let mut from = 0;
    while let Some(found) = what.find_at(text, from) {
        if !text[found.end()..].starts_with(goes_on) {
            return true;
        }
        let first = text[found.start()..].chars().next();
        from = found.start() + first.map_or(1, char::len_utf8);
    }
    false
}

fn is_word(char: char) -> bool {
    char.is_ascii_alphanumeric() || char == '_'
}

/// The other values that refer to a value, and the files that name it. A doubt counts as a use, because a value nothing
/// uses may be deleted: any naming of it in code, and a name put together in code that could become it
/// (`--color-${tone}`).
pub fn uses_of(
    project: &ProjectLayout,
    files: &[ValueFile],
    values: &[Value],
    name: &str,
) -> Result<Vec<String>, Refusal> {
    static PUT_TOGETHER: LazyLock<Regex> = LazyLock::new(|| pattern(r"(--[\w-]+)\$\{"));
    let root = &project.root;
    let refers = |value: &&Value| {
        let mut declared = value.declarations();
        value.name != name && declared.any(|(_, one)| refs_of(&one.value).contains(&name))
    };
    let users = values.iter().filter(refers);
    let mut users: Vec<String> = users.map(|value| value.name.into()).collect();

    // as Node's server puts the name into a pattern: what stands behind a `\` of the name is taken for a sign of one
    let named = pattern(&name.replace('$', r"\$").replace('.', r"\."));
    let mirror = read_bytes(root, WEB_MIRROR)?.and_then(text_of);
    let keys = keys_of(&mirror.unwrap_or_default(), name);
    // `tokens.type.body.fontSize`, with any of the keys in brackets
    let mirrored = keys.map(|keys| {
        let keys = keys
            .iter()
            .map(|key| format!(r#"(?:\??\.\s*{key}|(?:\?\.)?\[\s*['"`]?{key}['"`]?\s*\])"#));
        pattern(&format!(
            r"\btokens\s*{}",
            keys.collect::<Vec<_>>().join(r"\s*")
        ))
    });
    let uses = |file: &&String| -> io::Result<bool> {
        let Some(text) = read_bytes(root, file)?.and_then(text_of) else {
            return Ok(false);
        };
        // in a value file the declarations are values, told above
        let own = files.iter().find(|own| own.file == **file);
        let text = own.map_or(text, |own| {
            let declarations = own.sheet.declarations.iter();
            let edits = declarations.map(|one| Edit::new(one.at.clone(), ""));
            apply_edits(&own.text, edits.collect())
        });
        let text = if ends_in(file, &["css", "scss", "sass", "less"]) {
            without_comments(&text)
        } else {
            text
        };
        let could_be = |found: regex::Captures| name.starts_with(&found[1]);
        Ok(
            has_whole(&text, &named, |next| is_word(next) || next == '-')
                || PUT_TOGETHER.captures_iter(&text).any(could_be)
                || mirrored.as_ref().is_some_and(|mirrored| {
                    has_whole(&text, mirrored, |next| is_word(next) || next == '$')
                }),
        )
    };
    let listing = project_files(root)?;
    let all = listing.all.iter();
    let all: Vec<&String> = all
        .filter(|file| is_read(file) && *file != WEB_MIRROR)
        .collect();
    for (file, uses) in all.iter().zip(each(&all, uses)) {
        if uses? {
            users.push((*file).clone());
        }
    }
    Ok(users)
}
