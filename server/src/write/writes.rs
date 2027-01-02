//! The two steps every write into a project takes (docs/SPEC.md, "Writing"): a preview, then exactly that preview. This
//! is the only place of the program that writes into a project.

use super::apply::{FileWrite, apply_all};
use super::diff::{Counts, DiffFile, DiffLine, FileChange, LineKind, diff_of};
use super::summary::{Row, row_of};
use super::target::targets_of;
use crate::errors::{Refusal, failed, refuse, refuse_all};
use crate::js::text::{length, start_of};
use crate::js::{date, random};
use crate::program::{Program, Source, alone};
use crate::project::files::{each, is_under, read_bytes};
use crate::project::git::{branch_of, uncommitted};
use serde::Serialize;
use serde_json::Value;
use sha2::{Digest, Sha256};
use std::collections::{HashMap, HashSet};
use std::panic::resume_unwind;
use std::sync::{Arc, Mutex, PoisonError, RwLock};
use std::thread;
use std::{io, mem};

/// How long a preview is held, in milliseconds.
const HELD_FOR: u64 = 10 * 60 * 1000;
/// How long after a reversible write `undo_write` can be asked for: UNDO_FOR of `contracts/operations.ts`.
const UNDO_FOR: u64 = 24 * 60 * 60 * 1000;

/// A change of more files than this names its wholly new and deleted files without their lines: a whole preset is some
/// 500 files, more than a person reads or an agent takes in. Those that change are shown with their lines, up to LINES
/// in all.
const MANY: usize = 20;
const LINES: usize = 3_000;

/// How much of a change one page of `get_preview` holds: files, or characters of one file's lines.
const PAGE_FILES: usize = 200;
const PAGE_TEXT: usize = 24_000;
/// A line longer than this (a packed script, a drawing) is cut, with how much of it is gone.
const LINE: usize = 2_000;

/// What a file of the project will hold; nothing deletes it.
pub struct Change {
    pub path: String,
    pub after: Option<Vec<u8>>,
    /// What the file held when the change was worked out from it, empty when there was none: neither has a line to lose.
    /// What a person saves while the preview is made would otherwise be shown as taken out, and written over.
    pub read: Option<Vec<u8>>,
}

/// What the diff does not show: `Note` of contracts/operations.ts.
#[derive(Clone, Serialize)]
pub struct Note {
    pub code: &'static str,
    pub message: String,
    pub list: Vec<String>,
}

/// What else changes, through references.
#[derive(Default, Serialize)]
pub struct Also {
    pub values: Vec<String>,
    pub parts: Vec<String>,
}

/// What a person decides on in a change of `create_values_from_code`: `FromCode` of contracts/operations.ts.
#[derive(Serialize)]
pub struct FromCode {
    pub shifts: Vec<Shift>,
    pub files: Vec<Used>,
    pub left: Vec<Left>,
}

#[derive(Serialize)]
pub struct Shift {
    pub from: String,
    pub to: String,
    pub name: String,
    pub uses: usize,
}

#[derive(Serialize)]
pub struct Used {
    pub path: String,
    pub uses: usize,
    pub shifted: usize,
}

#[derive(Serialize)]
pub struct Left {
    pub at: String,
    pub value: String,
    pub why: &'static str,
}

/// What an operation wants to write.
#[derive(Default)]
pub struct Plan {
    pub changes: Vec<Change>,
    /// The files and folders this write may touch, besides the map and the record: the layout's `places`.
    pub places: Vec<String>,
    pub also: Also,
    pub notes: Vec<Note>,
    /// Files that stay as they are, with what the preset has in their place: shown, never written.
    pub kept: Option<Vec<(String, Vec<u8>)>>,
    pub from_code: Option<FromCode>,
}

pub struct Request<'a> {
    pub operation: &'static str,
    pub project: &'a str,
    pub root: &'a str,
    /// The operation's whole input.
    pub input: &'a Value,
    /// What it is asked to change, for the activity.
    pub subject: String,
    pub source: Source,
}

/// The first step of a write: `Preview` of contracts/operations.ts.
#[derive(Serialize)]
pub struct Preview {
    pub preview: String,
    pub expires_at: String,
    pub branch: Option<String>,
    pub files: Arc<Vec<DiffFile>>,
    pub also: Also,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub kept: Option<Vec<DiffFile>>,
    pub notes: Vec<Note>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub from_code: Option<Arc<FromCode>>,
}

pub enum Answer {
    Preview(Box<Preview>),
    /// The files written.
    Written(Vec<String>),
}

#[derive(Clone, Copy, Debug, PartialEq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum State {
    Previewed,
    Written,
    Expired,
    Stale,
    Refused,
}

/// What an entry of the activity says besides its files.
#[derive(Clone, Serialize)]
pub struct Told {
    pub id: String,
    /// When it came to its state.
    time: String,
    pub project: String,
    operation: &'static str,
    subject: String,
    pub source: Source,
    state: State,
}

/// `ActivityEntry` of contracts/operations.ts.
#[derive(Clone, Serialize)]
pub struct Entry {
    #[serde(flatten)]
    pub told: Told,
    pub files: Arc<Vec<DiffFile>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub from_code: Option<Arc<FromCode>>,
}

/// A change read file by file: `PreviewPage` of contracts/operations.ts.
#[derive(Serialize)]
pub struct Page {
    pub files: Vec<Row>,
    pub lines: Vec<DiffLine>,
    pub notes: Vec<Note>,
    pub next: Option<usize>,
}

type Hash = [u8; 32];

/// A preview that can still be written.
struct Held {
    project: String,
    operation: &'static str,
    /// The input without what tells the two steps apart.
    input: Value,
    root: String,
    branch: Option<String>,
    places: Vec<String>,
    expires: u64,
    files: Vec<HeldFile>,
}

struct HeldFile {
    path: String,
    target: String,
    before: Option<Hash>,
    after: Option<Vec<u8>>,
}

/// The whole diff of a preview and its notes: an entry of many files holds them without their lines.
struct Whole {
    files: Arc<Vec<DiffFile>>,
    kept: Vec<DiffFile>,
    notes: Vec<Note>,
}

/// A write that can be undone, with its files as they were. Of what it wrote the hash is enough.
struct Undoable {
    project: String,
    /// Whether its pages can be compared.
    compare: bool,
    written: u64,
    files: Vec<Undone>,
}

struct Undone {
    path: String,
    before: Option<Vec<u8>>,
    after: Option<Hash>,
}

#[derive(Default)]
struct Known {
    /// Every preview and write since the program started, the oldest first.
    entries: Vec<Entry>,
    held: HashMap<String, Arc<Held>>,
    whole: HashMap<String, Arc<Whole>>,
    undoable: HashMap<String, Arc<Undoable>>,
}

impl Known {
    fn entry(&mut self, id: &str) -> Option<&mut Entry> {
        self.entries.iter_mut().find(|entry| entry.told.id == id)
    }

    /// A held preview ends: its bytes go, its diff stays in the activity.
    fn end(&mut self, id: &str, state: State, time: u64) {
        self.held.remove(id);
        if let Some(entry) = self.entry(id) {
            entry.told.state = state;
            entry.told.time = date::text(time);
        }
    }

    fn drop_expired(&mut self, now: u64) {
        let held = self.held.iter();
        let expired = held.filter(|(_, held)| held.expires <= now);
        let expired: Vec<_> = expired
            .map(|(id, held)| (id.clone(), held.expires))
            .collect();
        for (id, expires) in expired {
            self.end(&id, State::Expired, expires);
        }
        // before the write too: a clock that was set back would keep it for as long
        self.undoable
            .retain(|_, held| now.abs_diff(held.written) < UNDO_FOR);
    }

    /// A reversible write, or a refusal that the program does not hold it.
    fn undoable_of(&mut self, project: &str, id: &str, now: u64) -> Result<Arc<Undoable>, Refusal> {
        self.drop_expired(now);
        let held = self.undoable.get(id);
        let held = held.filter(|held| held.project == project).cloned();
        held.ok_or_else(|| {
            let message = "The program does not hold that write: it was undone already, was not a reversible write, is more than a day old, or the program started again since.";
            refuse("preview_unknown", message).then(&["list_activity"])
        })
    }
}

pub struct Writes {
    /// The clock, replaced in tests.
    now: Box<dyn Fn() -> u64 + Send + Sync>,
    /// Held for moments only: what takes a while is done without it.
    known: Mutex<Known>,
    /// Per root, what a preview or a write of it holds from its beginning to its end.
    turns: Mutex<HashMap<String, Arc<Mutex<()>>>>,
    /// Every preview and write that has begun reads it.
    begun: RwLock<()>,
    /// Called when a change is worked out and before it is held against the disk: a test saves a file there.
    #[cfg(test)]
    pub planned: Box<dyn Fn() + Send + Sync>,
    /// Called when the files are written and before anybody is told: a test looks at the project there.
    #[cfg(test)]
    pub wrote: Box<dyn Fn() + Send + Sync>,
}

impl Default for Writes {
    fn default() -> Self {
        Writes {
            now: Box::new(date::now),
            known: Mutex::default(),
            turns: Mutex::default(),
            begun: RwLock::default(),
            #[cfg(test)]
            planned: Box::new(|| {}),
            #[cfg(test)]
            wrote: Box::new(|| {}),
        }
    }
}

fn hash(bytes: &[u8]) -> Hash {
    Sha256::digest(bytes).into()
}

/// What a file is worked out from: an empty one and none are the same.
fn held_in(bytes: &Option<Vec<u8>>) -> &[u8] {
    bytes.as_deref().unwrap_or_default()
}

fn cut_line(line: &DiffLine) -> DiffLine {
    let long = length(&line.text);
    if long <= LINE {
        return line.clone();
    }
    let start = start_of(&line.text, LINE);
    let more = long - length(start);
    DiffLine {
        text: format!("{start}… ({more} more characters)").into(),
        ..*line
    }
}

/// The files of a change as it is shown at once: of many, the new and deleted ones without their lines, and the changed
/// ones with them as long as they are not too many to read (a newer version of a preset changes hundreds of files).
fn brief(files: &[DiffFile]) -> Vec<DiffFile> {
    let mut room = LINES;
    let one = |diff: &DiffFile| {
        let of = |kind| diff.lines.iter().filter(|line| line.kind == kind).count();
        let (added, removed) = (of(LineKind::Add), of(LineKind::Del));
        let count = added + removed + of(LineKind::Same);
        if files.len() <= MANY || diff.lines.is_empty() {
            return diff.clone();
        }
        if diff.change == FileChange::Changed && count <= room {
            room -= count;
            return diff.clone();
        }
        DiffFile {
            path: diff.path.clone(),
            lines: Vec::new(),
            left_out: Some(count),
            left_out_counts: Some(Counts { added, removed }),
            ..*diff
        }
    };
    files.iter().map(one).collect()
}

/// The input of a write without what tells its two steps apart.
fn asked(input: &Value) -> Value {
    let mut asked = input.clone();
    if let Value::Object(asked) = &mut asked {
        asked.shift_remove("dry_run");
        asked.shift_remove("preview");
    }
    asked
}

/// Does the first step of a write with `dry_run`, the second with `preview`, and refuses it with neither. `plan` works
/// out the change from what is on disk; it is asked for a preview only.
pub fn run(
    program: &Program,
    request: &Request,
    plan: impl FnOnce() -> Result<Plan, Refusal>,
) -> Result<Answer, Refusal> {
    let writes = &program.writes;
    let _begun = writes.begun.read().unwrap_or_else(PoisonError::into_inner);
    let turn = alone(&writes.turns)
        .entry(request.root.into())
        .or_default()
        .clone();
    let _turn = alone(&turn);
    if request.input["dry_run"] == true {
        let plan = plan()?;
        #[cfg(test)]
        (writes.planned)();
        let (preview, entry) = writes.preview(request, plan)?;
        program.tell("previewed", &entry);
        return Ok(Answer::Preview(Box::new(preview)));
    }
    let _unwatched = program.unwatched();
    let (files, entry) = writes.write(request)?;
    #[cfg(test)]
    (writes.wrote)();
    program.tell("written", &entry);
    Ok(Answer::Written(files))
}

impl Writes {
    /// Whether every write and preview that has begun is done. If so none begins any more: the program ends.
    pub fn are_over(&self) -> bool {
        self.begun.try_write().map(mem::forget).is_ok()
    }

    /// How many writes `undo_write` can still be asked for: ending the program loses them.
    pub fn undoable(&self) -> usize {
        let mut known = alone(&self.known);
        known.drop_expired((self.now)());
        known.undoable.len()
    }

    /// Lets go of what is over its time: what the previews hold, and the writes that can no longer be undone.
    pub fn drop_expired(&self) {
        alone(&self.known).drop_expired((self.now)());
    }

    /// The previews and writes, newest first.
    pub fn activity(&self, project: Option<&str>) -> Vec<Entry> {
        let mut known = alone(&self.known);
        known.drop_expired((self.now)());
        let entries = known.entries.iter();
        let of_project =
            entries.filter(|entry| project.is_none_or(|project| entry.told.project == project));
        let mut entries: Vec<Entry> = of_project.cloned().collect();
        entries.sort_by(|a, b| b.told.time.cmp(&a.told.time));
        entries
    }

    /// A previewed change read file by file: the files at or below a path and, for one file, its lines.
    pub fn page(&self, project: &str, id: &str, path: &str, from: usize) -> Result<Page, Refusal> {
        let whole = {
            let mut known = alone(&self.known);
            let is_own = known
                .entry(id)
                .is_some_and(|entry| entry.told.project == project);
            known.whole.get(id).filter(|_| is_own).cloned()
        };
        let Some(whole) = whole else {
            let message = "This project has no preview with that id.";
            return Err(refuse("preview_unknown", message).then(&["list_activity"]));
        };
        let tidied = path.replace('\\', "/");
        let at = match tidied.strip_suffix('/') {
            Some(at) if !at.is_empty() => at,
            _ => &tidied,
        };
        let stays = whole.kept.iter().filter(|file| file.path == at);
        let mut files: Vec<&DiffFile> = stays.collect();
        if files.is_empty() {
            let below = whole.files.iter().filter(|file| is_under(&file.path, at));
            files = below.collect();
        }
        let Some(first) = files.first() else {
            let message = format!("The preview changes nothing at {path}.");
            return Err(refuse_all("invalid_input", message, vec![path.into()]));
        };
        if first.path != at {
            let next = from + PAGE_FILES;
            let shown = files.iter().skip(from).take(PAGE_FILES);
            return Ok(Page {
                files: shown.map(|file| row_of(file)).collect(),
                lines: Vec::new(),
                notes: if from == 0 {
                    whole.notes.clone()
                } else {
                    Vec::new()
                },
                next: (next < files.len()).then_some(next),
            });
        }
        let mut room = PAGE_TEXT;
        let mut lines = Vec::new();
        for line in first.lines.iter().skip(from) {
            if room == 0 {
                break;
            }
            room = room.saturating_sub(length(&line.text) + 1);
            lines.push(cut_line(line));
        }
        let end = from + lines.len();
        Ok(Page {
            files: vec![row_of(first)],
            lines,
            notes: Vec::new(),
            next: (end < first.lines.len()).then_some(end),
        })
    }

    /// The change that writes back what a reversible write changed; refused as stale when any of its files changed
    /// since (docs/SPEC.md, "Writing").
    pub fn undo_plan(&self, project: &str, root: &str, id: &str) -> Result<Plan, Refusal> {
        let held = alone(&self.known).undoable_of(project, id, (self.now)())?;
        let there = each(&held.files, |file| read_bytes(root, &file.path));
        let there = there.into_iter().collect::<io::Result<Vec<_>>>()?;
        let files = held.files.iter().zip(&there);
        let changed = files.filter(|(file, there)| there.as_deref().map(hash) != file.after);
        let changed: Vec<String> = changed.map(|(file, _)| file.path.clone()).collect();
        if !changed.is_empty() {
            let message = format!(
                "Not undone: changed since the write: {}.",
                changed.join(", ")
            );
            return Err(refuse_all("preview_stale", message, changed));
        }
        let change = |(file, there): (&Undone, Option<Vec<u8>>)| Change {
            path: file.path.clone(),
            after: file.before.clone(),
            read: Some(there.unwrap_or_default()),
        };
        Ok(Plan {
            changes: held.files.iter().zip(there).map(change).collect(),
            places: held.files.iter().map(|file| file.path.clone()).collect(),
            ..Plan::default()
        })
    }

    /// What a file held before a write of `create_values_from_code`, for the comparison of its pages: nothing when it was
    /// not there, and nothing at all when the write did not change it.
    pub fn before(
        &self,
        project: &str,
        id: &str,
        path: &str,
    ) -> Result<Option<Option<Vec<u8>>>, Refusal> {
        let held = alone(&self.known).undoable_of(project, id, (self.now)())?;
        if !held.compare {
            let message = "This write has no page comparison.";
            return Err(refuse("preview_unknown", message));
        }
        let file = held.files.iter().find(|file| file.path == path);
        Ok(file.map(|file| file.before.clone()))
    }

    /// A new entry of the activity.
    fn record(&self, known: &mut Known, request: &Request, state: State) -> Entry {
        let entry = Entry {
            told: Told {
                id: random::uuid(),
                time: date::text((self.now)()),
                project: request.project.into(),
                operation: request.operation,
                subject: request.subject.clone(),
                source: request.source,
                state,
            },
            files: Arc::default(),
            from_code: None,
        };
        known.entries.push(entry.clone());
        entry
    }

    fn preview(&self, request: &Request, plan: Plan) -> Result<(Preview, Entry), Refusal> {
        let root = request.root;
        let paths = plan.changes.iter().map(|change| &*change.path);
        let targets = targets_of(root, &plan.places, paths)?;
        let read = each(&plan.changes, |Change { path, after, read }| {
            let before = read_bytes(root, path)?;
            if before == *after {
                return Ok(None); // nothing changes
            }
            let meanwhile = read
                .as_ref()
                .is_some_and(|read| read.as_slice() != held_in(&before));
            let diff = diff_of(path, before.as_deref(), after.as_deref());
            Ok(Some((diff, before.as_deref().map(hash), meanwhile)))
        });
        let read: io::Result<Vec<_>> = read.into_iter().collect();
        let mut seen = HashSet::new();
        let mut files = Vec::new();
        let mut whole = Vec::new();
        let mut changed = Vec::new();
        for ((change, target), read) in plan.changes.into_iter().zip(targets).zip(read?) {
            let Some((diff, before, meanwhile)) = read else {
                continue;
            };
            let Change { path, after, .. } = change;
            if meanwhile {
                changed.push(path.clone());
            }
            if !seen.insert(target.clone()) {
                return Err(failed(format!("{path} is changed twice")));
            }
            whole.push(diff);
            files.push(HeldFile {
                path,
                target,
                before,
                after,
            });
        }
        if !changed.is_empty() {
            let message = format!(
                "No preview was made: changed while it was worked out: {}.",
                changed.join(", ")
            );
            let refused = refuse_all("preview_stale", message, changed);
            return Err(refused.then(&[request.operation]));
        }
        let paths: Vec<&str> = files.iter().map(|file| &*file.path).collect();
        let (branch, open) = thread::scope(|scope| {
            let branch = scope.spawn(|| branch_of(root));
            let open = uncommitted(root, &paths);
            (
                branch.join().unwrap_or_else(|panic| resume_unwind(panic)),
                open,
            )
        });
        let (branch, open) = (branch?, open?);
        for diff in &mut whole {
            diff.uncommitted = open.contains(&diff.path).then_some(true);
        }
        let has_kept = plan.kept.is_some();
        let kept = each(&plan.kept.unwrap_or_default(), |(path, preset)| {
            let there = read_bytes(root, path)?;
            Ok(diff_of(path, there.as_deref(), Some(preset)))
        });
        let kept = kept.into_iter().collect::<io::Result<Vec<_>>>()?;
        let files_shown = Arc::new(brief(&whole));
        let kept_shown = has_kept.then(|| brief(&kept));
        let from_code = plan.from_code.map(Arc::new);

        let mut known = alone(&self.known);
        let now = (self.now)();
        known.drop_expired(now);
        let mut entry = self.record(&mut known, request, State::Previewed);
        entry.files = files_shown.clone();
        entry.from_code = from_code.clone();
        let id = entry.told.id.clone();
        if let Some(recorded) = known.entries.last_mut() {
            *recorded = entry.clone();
        }
        let whole = Whole {
            files: Arc::new(whole),
            kept,
            notes: plan.notes.clone(),
        };
        known.whole.insert(id.clone(), Arc::new(whole));
        let expires = now + HELD_FOR;
        let held = Held {
            project: request.project.into(),
            operation: request.operation,
            input: asked(request.input),
            root: root.into(),
            branch: branch.clone(),
            places: plan.places,
            expires,
            files,
        };
        known.held.insert(id.clone(), Arc::new(held));
        let preview = Preview {
            preview: id,
            expires_at: date::text(expires),
            branch,
            files: files_shown,
            also: plan.also,
            kept: kept_shown,
            notes: plan.notes,
            from_code,
        };
        Ok((preview, entry))
    }

    /// The preview a write names, still held and made for the same input.
    fn held(&self, request: &Request) -> Result<(String, Arc<Held>), Refusal> {
        let mut known = alone(&self.known);
        let refused = |known: &mut Known, code, message: String| {
            self.record(known, request, State::Refused);
            refuse(code, message)
        };
        let Some(id) = request.input["preview"]
            .as_str()
            .filter(|id| !id.is_empty())
        else {
            let message = format!(
                "Nothing was written: call {} with dry_run: true first, then with the preview it gives.",
                request.operation
            );
            return Err(refused(&mut known, "preview_required", message));
        };
        known.drop_expired((self.now)());
        let Some(held) = known.held.get(id).cloned() else {
            let entry = known.entry(id);
            if entry.is_some_and(|entry| entry.told.state == State::Stale) {
                let message = "Nothing was written: its files changed after the preview.";
                return Err(refuse("preview_stale", message));
            }
            let message = "Nothing was written: the preview is not held. It was written already, or it is older than 10 minutes.";
            return Err(refused(&mut known, "preview_unknown", message.into()));
        };
        let same = held.operation == request.operation && held.input == asked(request.input);
        if held.project != request.project || !same {
            let message = "Nothing was written: the preview was made for other input.";
            return Err(refused(&mut known, "preview_unknown", message.into()));
        }
        Ok((id.into(), held))
    }

    fn write(&self, request: &Request) -> Result<(Vec<String>, Entry), Refusal> {
        let again = |refusal: Refusal| refusal.then(&[request.operation]);
        let (id, held) = self.held(request).map_err(again)?;
        let end = |state| alone(&self.known).end(&id, state, (self.now)());
        let branch = branch_of(&held.root)?;
        if branch != held.branch {
            end(State::Stale);
            let name = |branch: &Option<String>| branch.clone().unwrap_or("(none)".into());
            let message = format!(
                "Nothing was written: the preview was made on the branch {}, and now {} is checked out.",
                name(&held.branch),
                name(&branch)
            );
            return Err(again(refuse("preview_stale", message)));
        }
        let before = each(&held.files, |file| read_bytes(&held.root, &file.path));
        let before = before.into_iter().collect::<io::Result<Vec<_>>>()?;
        let files = held.files.iter().zip(&before);
        let changed = files.filter(|(file, before)| before.as_deref().map(hash) != file.before);
        let changed: Vec<String> = changed.map(|(file, _)| file.path.clone()).collect();
        if !changed.is_empty() {
            end(State::Stale);
            let message = format!(
                "Nothing was written: changed after the preview: {}.",
                changed.join(", ")
            );
            return Err(again(refuse_all("preview_stale", message, changed)));
        }
        if let Err(error) = place(&held, &before) {
            end(State::Refused);
            return Err(error);
        }

        let mut known = alone(&self.known);
        let now = (self.now)();
        let compare = request.operation == "create_values_from_code";
        if compare || ["update_design_system", "update_look"].contains(&request.operation) {
            let files = held.files.iter().zip(before);
            let undoable = Undoable {
                project: held.project.clone(),
                compare,
                written: now,
                files: files
                    .map(|(file, before)| Undone {
                        path: file.path.clone(),
                        before,
                        after: file.after.as_deref().map(hash),
                    })
                    .collect(),
            };
            known.undoable.insert(id.clone(), Arc::new(undoable));
        }
        if request.operation == "undo_write"
            && let Some(undone) = request.input["write"].as_str()
        {
            known.undoable.remove(undone);
        }
        known.end(&id, State::Written, now);
        let targets: HashSet<&str> = held.files.iter().map(|file| &*file.target).collect();
        let others = known.held.iter().filter(|(_, other)| {
            let mut files = other.files.iter();
            files.any(|file| targets.contains(&*file.target))
        });
        for other in others.map(|(id, _)| id.clone()).collect::<Vec<_>>() {
            known.end(&other, State::Stale, now);
        }
        let entry = known.entry(&id).cloned();
        let entry = entry.ok_or_else(|| failed("the preview has no entry"))?;
        let files = held.files.iter().map(|file| file.path.clone());
        Ok((files.collect(), entry))
    }
}

/// Puts the files of a preview into place, where they stood at the preview.
fn place(held: &Held, before: &[Option<Vec<u8>>]) -> Result<(), Refusal> {
    let paths = held.files.iter().map(|file| &*file.path);
    let targets = targets_of(&held.root, &held.places, paths)?;
    for (file, target) in held.files.iter().zip(&targets) {
        if *target != file.target {
            let message = format!("{} leads elsewhere than at the preview.", file.path);
            let list = vec![file.path.clone()];
            return Err(refuse_all("outside_project", message, list));
        }
    }
    let files = held.files.iter().zip(before);
    let writes = files.map(|(file, before)| FileWrite {
        target: &file.target,
        before: before.as_deref(),
        after: file.after.as_deref(),
    });
    apply_all(&writes.collect::<Vec<_>>())
}

#[cfg(test)]
mod tests;
