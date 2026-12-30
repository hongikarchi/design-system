//! What an agent is given of a change (docs/SPEC.md, "Writing"): a conversation holds a few thousand words, and a whole
//! preset is some 500 files. So a change is told within a fixed size, with what was left out said plainly and
//! `get_preview` to read it.

use super::diff::{Counts, DiffFile, DiffLine, FileChange, LineKind};
use super::writes::{Also, Entry, FromCode, Page, Preview, Told};
use crate::js::json;
use crate::js::text::{length, start_of};
use serde::Serialize;
use serde_json::json;
use std::collections::HashMap;

/// The characters of one file's diff, and of all of them together, that a summary shows.
const ONE_DIFF: usize = 8_000;
const ALL_DIFFS: usize = 24_000;
/// The new files named one by one; more are told by folder.
const NAMED: usize = 60;
/// The characters of one note.
const NOTE: usize = 2_000;

/// A file of a change told without its lines: `FileSummary` of contracts/operations.ts.
#[derive(Clone, Serialize)]
pub struct Row {
    path: String,
    change: FileChange,
    #[serde(skip_serializing_if = "Option::is_none")]
    binary: Option<bool>,
    size: usize,
    #[serde(skip_serializing_if = "Option::is_none")]
    uncommitted: Option<bool>,
    added: usize,
    removed: usize,
    #[serde(skip_serializing_if = "Option::is_none")]
    diff: Option<String>,
}

pub fn row_of(file: &DiffFile) -> Row {
    let left = file.left_out_counts.unwrap_or(Counts {
        added: 0,
        removed: 0,
    });
    let count = |kind| file.lines.iter().filter(|line| line.kind == kind).count();
    Row {
        path: file.path.clone(),
        change: file.change,
        binary: file.binary,
        size: file.size,
        uncommitted: file.uncommitted,
        added: count(LineKind::Add) + left.added,
        removed: count(LineKind::Del) + left.removed,
        diff: None,
    }
}

fn diff_text(lines: &[DiffLine]) -> String {
    let sign = |line: &DiffLine| match line.kind {
        LineKind::Add => "+",
        LineKind::Del => "-",
        LineKind::Same => " ",
        LineKind::Gap => "",
    };
    let lines = lines
        .iter()
        .map(|line| format!("{}{}", sign(line), line.text));
    lines.collect::<Vec<_>>().join("\n")
}

#[derive(Serialize)]
struct Folder {
    path: String,
    change: FileChange,
    files: usize,
    lines: usize,
    size: usize,
}

/// The files told by the folder they lie in: the third one down, or the second when that still makes many.
fn folders_of(files: &[&Row]) -> Vec<Folder> {
    let at_depth = |depth: usize| {
        let mut folders: Vec<Folder> = Vec::new();
        let mut places = HashMap::new();
        for file in files {
            let parts: Vec<&str> = file.path.split('/').collect();
            let path = parts[..(parts.len() - 1).min(depth)].join("/");
            let path = if path.is_empty() { ".".into() } else { path };
            let place = *places
                .entry((file.change, path.clone()))
                .or_insert(folders.len());
            if place == folders.len() {
                folders.push(Folder {
                    path,
                    change: file.change,
                    files: 0,
                    lines: 0,
                    size: 0,
                });
            }
            let folder = &mut folders[place];
            folder.files += 1;
            folder.lines += file.added + file.removed;
            folder.size += file.size;
        }
        folders
    };
    let folders = at_depth(3);
    if folders.len() <= NAMED {
        folders
    } else {
        at_depth(2)
    }
}

/// The start of a diff, as many whole lines as fit, and how many more there are.
fn first_lines(text: &str, limit: usize) -> String {
    // a line end may stand right behind the limit
    let end = start_of(text, limit + 1).rfind('\n');
    let shown = end.map_or("", |end| &text[..=end]);
    let left = text[end.unwrap_or(0)..].matches('\n').count() + usize::from(end.is_none());
    format!("{shown}… {left} more lines")
}

fn cut_note(message: &str) -> String {
    if length(message) > NOTE {
        format!("{}…", start_of(message, NOTE))
    } else {
        message.into()
    }
}

#[derive(Serialize)]
struct Total {
    files: usize,
    added: usize,
    changed: usize,
    deleted: usize,
    size: usize,
}

/// `PreviewSummary` of contracts/operations.ts.
#[derive(Serialize)]
struct Summary<'a> {
    preview: &'a str,
    expires_at: &'a str,
    branch: Option<&'a str>,
    also: &'a Also,
    #[serde(skip_serializing_if = "Option::is_none")]
    from_code: Option<&'a FromCode>,
    total: Total,
    files: Vec<&'a Row>,
    folders: Vec<Folder>,
    #[serde(skip_serializing_if = "Option::is_none")]
    kept: Option<Vec<&'a Row>>,
    notes: Vec<String>,
    left_out: Option<String>,
}

/// What is told of a preview: its answer as JSON.
pub fn of_preview(preview: &Preview) -> String {
    let mut rows: Vec<Row> = preview.files.iter().map(row_of).collect();
    let count = |rows: &[Row], change| rows.iter().filter(|row| row.change == change).count();
    let total = Total {
        files: rows.len(),
        added: count(&rows, FileChange::Added),
        changed: count(&rows, FileChange::Changed),
        deleted: count(&rows, FileChange::Deleted),
        size: rows.iter().map(|row| row.size).sum(),
    };
    let is_named = |change| {
        NAMED
            >= match change {
                FileChange::Added => total.added,
                FileChange::Changed => total.changed,
                FileChange::Deleted => total.deleted,
            }
    };
    let kept = preview.kept.as_deref().unwrap_or_default();
    let mut stays: Vec<Row> = kept.iter().take(NAMED).map(row_of).collect();

    // what stays as the project's, then what it loses or changes, then what it gains; the short before the long
    let mut texts: Vec<(usize, usize, String, &mut Row)> = Vec::new();
    let of_stays = kept
        .iter()
        .zip(&mut stays)
        .map(|(file, row)| (0, file, row));
    let of_files = preview.files.iter().zip(&mut rows).map(|(file, row)| {
        let rank = match row.change {
            FileChange::Changed => 1,
            FileChange::Deleted => 2,
            FileChange::Added => 3,
        };
        (rank, file, row)
    });
    for (rank, file, row) in of_stays.chain(of_files.filter(|(_, file, _)| is_named(file.change))) {
        if !file.lines.is_empty() {
            let text = diff_text(&file.lines);
            texts.push((rank, length(&text), text, row));
        }
    }
    texts.sort_by_key(|(rank, long, ..)| (*rank, *long));
    let mut room = ALL_DIFFS;
    let mut partly = 0;
    for (_, long, text, row) in texts {
        let limit = ONE_DIFF.min(room);
        let shown = if long > limit {
            partly += 1;
            first_lines(&text, limit)
        } else {
            text
        };
        room = room.saturating_sub(length(&shown));
        row.diff = Some(shown);
    }

    let (named, grouped): (Vec<&Row>, Vec<&Row>) =
        rows.iter().partition(|row| is_named(row.change));
    let unseen = stays
        .iter()
        .chain(named.iter().copied())
        .filter(|row| row.diff.is_none() && row.binary.is_none() && row.added + row.removed > 0);
    let hidden = partly + unseen.count();
    let notes = preview.notes.iter().map(|note| note.message.as_str());
    let cut = notes.clone().filter(|note| length(note) > NOTE).count();
    let left: Vec<String> = [
        (
            grouped.len(),
            format!("{} files are told by folder only", grouped.len()),
        ),
        (
            kept.len().saturating_sub(NAMED),
            format!(
                "{} files that stay are not named here",
                kept.len().saturating_sub(NAMED)
            ),
        ),
        (
            hidden,
            format!("of {hidden} named files the lines are not shown, or only the first"),
        ),
        (cut, format!("{cut} notes are cut")),
    ]
    .into_iter()
    .filter_map(|(many, said)| (many > 0).then_some(said))
    .collect();
    let left_out = format!(
        "Not all of this change is here: {}. Say so when you show it. get_preview with this `preview` reads the rest: a folder or a file as `path`, or everything without it.",
        left.join("; ")
    );
    json::text(&Summary {
        preview: &preview.preview,
        expires_at: &preview.expires_at,
        branch: preview.branch.as_deref(),
        also: &preview.also,
        from_code: preview.from_code.as_deref(),
        total,
        files: named,
        folders: folders_of(&grouped),
        kept: preview.kept.is_some().then(|| stays.iter().collect()),
        notes: notes.map(cut_note).collect(),
        left_out: (!left.is_empty()).then_some(left_out),
    })
}

pub fn of_written(files: &[String]) -> String {
    let many = files.len();
    json::text(&if many > NAMED {
        json!({ "written": many })
    } else {
        json!({ "written": many, "files": files })
    })
}

/// `ActivitySummary` of contracts/operations.ts.
#[derive(Serialize)]
struct Short<'a> {
    #[serde(flatten)]
    told: &'a Told,
    #[serde(skip_serializing_if = "Option::is_none")]
    from_code: Option<&'a FromCode>,
    files: usize,
}

pub fn of_activity(entries: &[Entry]) -> String {
    let short = |entry: &Entry| {
        json::text(&Short {
            told: &entry.told,
            from_code: entry.from_code.as_deref(),
            files: entry.files.len(),
        })
    };
    let all: Vec<String> = entries.iter().map(short).collect();
    format!("[{}]", all.join(","))
}

pub fn of_page(page: &Page) -> String {
    let notes: Vec<&str> = page.notes.iter().map(|note| &*note.message).collect();
    json::text(&json!({
        "files": page.files, "next": page.next, "diff": diff_text(&page.lines), "notes": notes,
    }))
}

#[cfg(test)]
mod tests {
    use super::super::diff::diff_of;
    use super::super::writes::Note;
    use super::*;
    use serde_json::Value;
    use std::sync::Arc;

    fn told(files: Vec<DiffFile>, note: Option<String>) -> Value {
        let note = note.map(|message| Note {
            code: "kept",
            message,
            list: Vec::new(),
        });
        let preview = Preview {
            preview: "p".into(),
            expires_at: String::new(),
            branch: None,
            files: Arc::new(files),
            also: Also::default(),
            kept: None,
            notes: note.into_iter().collect(),
            from_code: None,
        };
        json::parse(&of_preview(&preview)).unwrap()
    }

    fn changed(path: &str, before: &str, after: &str) -> DiffFile {
        let mut file = diff_of(path, Some(before.as_bytes()), Some(after.as_bytes()));
        file.lines.retain(|line| line.kind != LineKind::Gap);
        file
    }

    #[test]
    fn a_line_too_long_to_show_is_counted_and_the_short_files_are_shown() {
        let long = changed("a", "", &"y".repeat(ALL_DIFFS));
        let short = changed("b", "1\n", "2\n");
        let told = told(vec![long, short], Some("x".repeat(5_000)));
        assert_eq!(told["files"][0]["diff"], "… 1 more lines");
        assert_eq!(told["files"][1]["diff"], "-1\n+2");
        let left = told["left_out"].as_str().unwrap();
        assert!(
            left.contains("of 1 named files the lines are not shown"),
            "{left}"
        );
        assert!(left.contains("1 notes are cut"), "{left}");
    }

    #[test]
    fn of_a_long_file_the_first_lines_are_shown_and_the_others_counted() {
        let told = told(vec![changed("a", "", &"z\n".repeat(6_000))], None);
        let diff = told["files"][0]["diff"].as_str().unwrap();
        let shown = diff.matches("+z\n").count();
        assert!(length(diff) <= ONE_DIFF + 20 && shown > 2_000, "{shown}");
        assert!(diff.ends_with(&format!("\n… {} more lines", 6_000 - shown)));
    }

    #[test]
    fn a_note_that_is_cut_keeps_its_last_character_whole() {
        let start = "x".repeat(NOTE - 1);
        let told = told(Vec::new(), Some(format!("{start}\u{1F600} and more")));
        assert_eq!(told["notes"][0], format!("{start}…"));
    }

    #[test]
    fn the_lines_of_a_folder_are_counted_also_those_of_files_told_without_them() {
        let one = |at| changed(&format!("src/lib/ui/f{at}.ts"), "a\nb\n", "a\nc\n");
        let mut files: Vec<DiffFile> = (0..=NAMED).map(one).collect();
        files[0].lines = Vec::new();
        files[0].left_out = Some(8_000);
        files[0].left_out_counts = Some(Counts {
            added: 4_000,
            removed: 4_000,
        });
        let told = told(files, None);
        assert_eq!(told["files"], json!([]));
        assert_eq!(told["folders"].as_array().unwrap().len(), 1);
        let folder = &told["folders"][0];
        assert_eq!(folder["path"], "src/lib/ui");
        assert_eq!(folder["change"], "changed");
        assert_eq!(folder["files"], NAMED + 1);
        assert_eq!(folder["lines"], 8_000 + NAMED * 2);
    }

    #[test]
    fn a_write_of_many_files_is_told_by_their_number() {
        let files = |many: usize| (0..many).map(|at| at.to_string()).collect::<Vec<_>>();
        assert_eq!(of_written(&files(1)), r#"{"written":1,"files":["0"]}"#);
        assert_eq!(of_written(&files(70)), r#"{"written":70}"#);
    }
}
