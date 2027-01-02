//! What the operations work on: the linked projects, and whoever listens to what happens.

use crate::errors::log;
use crate::js::json;
use crate::preset::presets::{PresetFolder, built_in};
use crate::project::project_list::ProjectList;
use crate::watch::Looks;
use crate::work::Work;
use crate::write::writes::{Entry, Writes};
use serde::Serialize;
use serde_json::json;
use std::collections::HashMap;
use std::mem;
use std::panic::{AssertUnwindSafe, catch_unwind};
use std::path::Path;
use std::sync::{Arc, Condvar, Mutex, MutexGuard, PoisonError};
use std::thread;
use std::time::Duration;
use tokio::sync::mpsc::{UnboundedReceiver, UnboundedSender, unbounded_channel};

/// How long the watch rests between two looks at the projects. A change shows within 2 seconds (docs/SPEC.md, "Watching
/// projects"), and on Windows some are seen only at every second look.
const EVERY: Duration = Duration::from_millis(if cfg!(windows) { 900 } else { 1000 });

/// Begins a stream of events: after how long, in milliseconds, whoever lost it asks again.
const AGAIN: &str = "retry: 1000\n\n";

pub struct Program {
    pub projects: ProjectList,
    pub presets: Vec<PresetFolder>,
    pub writes: Writes,
    pub work: Work,
    listeners: Mutex<Listeners>,
    /// Held for as long as the projects are looked at, so that one linked meanwhile is not taken for an old one, and for
    /// as long as the program writes into one. Locked before `listeners` and `written`.
    looks: Mutex<Looks>,
    /// The projects the program itself wrote into since the last look, and for whom. It wakes the watch.
    written: Mutex<HashMap<String, Source>>,
    wrote: Condvar,
}

#[derive(Default)]
struct Listeners {
    all: Vec<UnboundedSender<String>>,
    /// Whether the thread that looks is running.
    watched: bool,
}

/// Who asked for something, as an event names it.
#[derive(Clone, Copy, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum Source {
    Screen,
    Agent,
    /// Not the program: a change made outside.
    Outside,
}

/// `ProgramEvent` of contracts/operations.ts, of a preview or a write.
#[derive(Serialize)]
struct Told<'a> {
    kind: &'a str,
    project: &'a str,
    source: Source,
    entry: &'a Entry,
}

/// Locks, also what a thread held that failed: each leaves behind what can be read.
pub fn alone<T>(of: &Mutex<T>) -> MutexGuard<'_, T> {
    of.lock().unwrap_or_else(PoisonError::into_inner)
}

impl Program {
    /// `folder` is where the program keeps its own settings.
    pub fn new(folder: &Path) -> Self {
        Program {
            projects: ProjectList::new(folder),
            presets: built_in(),
            writes: Writes::default(),
            work: Work::default(),
            listeners: Mutex::default(),
            looks: Mutex::default(),
            written: Mutex::default(),
            wrote: Condvar::new(),
        }
    }

    /// Tells every listener that a project was linked or unlinked.
    pub fn listed(&self, project: &str, source: Source) {
        if self.is_heard() {
            alone(&self.looks).linked(&self.projects, project);
        }
        self.tell_change(project, source, &[]);
    }

    fn tell_change(&self, project: &str, source: Source, names: &[String]) {
        self.tell_all(&json!({
            "kind": "changed", "project": project, "source": source, "names": names,
        }));
    }

    /// Tells every listener of a preview or a write. The change a write makes is told at once too, for whoever asked
    /// for it.
    pub fn tell(&self, kind: &str, entry: &Entry) {
        if !self.is_heard() {
            return;
        }
        let (project, source) = (&entry.told.project, entry.told.source);
        self.tell_all(&Told {
            kind,
            project,
            source,
            entry,
        });
        if kind == "written" {
            alone(&self.written).insert(project.clone(), source);
            self.wrote.notify_all();
        }
    }

    /// Keeps the watch from looking until what this returns is dropped: a write holds it from before its first file until
    /// it is told, or a look between the two would take the write for a change made outside.
    pub fn unwatched(&self) -> MutexGuard<'_, Looks> {
        alone(&self.looks)
    }

    fn tell_all(&self, event: &impl Serialize) {
        let event = format!("data: {}\n\n", json::text(event));
        for listener in &alone(&self.listeners).all {
            let _ = listener.send(event.clone()); // one that is gone is taken out at the next look
        }
    }

    fn is_heard(&self) -> bool {
        !alone(&self.listeners).all.is_empty()
    }

    /// Listens to what happens, each event as the stream of events sends it. While somebody listens the linked projects
    /// are watched.
    pub fn listen(self: &Arc<Self>) -> UnboundedReceiver<String> {
        let (tell, told) = unbounded_channel();
        let _ = tell.send(AGAIN.into());
        let mut listeners = alone(&self.listeners);
        listeners.all.push(tell);
        if !listeners.watched {
            let program = self.clone();
            let watch = thread::Builder::new().spawn(move || program.watch());
            listeners.watched = watch.map_err(log).is_ok();
        }
        told
    }

    fn watch(&self) {
        while self.goes_on() {
            // the watch goes on, whatever one look came upon
            let _ = catch_unwind(AssertUnwindSafe(|| self.look()));
            let written = alone(&self.written);
            let woken = self
                .wrote
                .wait_timeout_while(written, EVERY, |written| written.is_empty());
            drop(woken);
        }
    }

    fn look(&self) {
        let mut looks = alone(&self.looks);
        // taken once no write is under way: one that just ended is in it
        let written = mem::take(&mut *alone(&self.written));
        looks.look(&self.projects, !written.is_empty(), |project, names| {
            let source = written.get(project).copied();
            self.tell_change(project, source.unwrap_or(Source::Outside), &names);
        });
    }

    /// Whether somebody still listens; if not, the next listener starts anew.
    fn goes_on(&self) -> bool {
        let mut looks = alone(&self.looks);
        let mut listeners = alone(&self.listeners);
        listeners.all.retain(|listener| !listener.is_closed());
        listeners.watched = !listeners.all.is_empty();
        if !listeners.watched {
            looks.forget();
        }
        listeners.watched
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::fixture::Site;
    use crate::write::writes::{Answer, Change, Plan, Request, run};
    use serde_json::Value;
    use std::sync::OnceLock;

    const VALUES: &str = "src/tokens/tokens.css";

    /// The watch looks when the files are written and nobody was told yet.
    #[test]
    fn a_look_in_the_middle_of_a_write_tells_who_wrote() {
        let site = Site::new(&[(VALUES, ":root { --a: 1px; }")]);
        let mut program = Program::new(&site.beside("settings"));
        let added = program.projects.add("site".into(), site.root.clone());
        added.unwrap();
        let shared = Arc::new(OnceLock::<Arc<Program>>::new());
        let looking = Arc::new(Mutex::new(None));
        let (looks, looked) = (shared.clone(), looking.clone());
        program.writes.wrote = Box::new(move || {
            let program = looks.get().unwrap().clone();
            *alone(&looked) = Some(thread::spawn(move || program.look()));
            thread::sleep(Duration::from_millis(300)); // as long as a look needs, when nothing holds it
        });
        let program = Arc::new(program);
        assert!(shared.set(program.clone()).is_ok());
        // listens without the thread that looks: the test looks itself
        let (tell, mut told) = unbounded_channel();
        alone(&program.listeners).all.push(tell);
        program.look();

        let ask = |input: Value| {
            let request = Request {
                operation: "create_value",
                project: "site",
                root: &site.root,
                input: &input,
                subject: "--a".into(),
                source: Source::Agent,
            };
            run(&program, &request, || {
                Ok(Plan {
                    changes: vec![Change {
                        path: VALUES.into(),
                        after: Some(":root { --a: 22px; }".into()),
                        read: None,
                    }],
                    places: vec!["src/tokens".into()],
                    ..Plan::default()
                })
            })
        };
        let Ok(Answer::Preview(shown)) = ask(json!({ "dry_run": true })) else {
            panic!("no preview");
        };
        let shown = serde_json::to_value(&*shown).unwrap();
        assert!(ask(json!({ "preview": shown["preview"] })).is_ok());
        alone(&looking).take().unwrap().join().unwrap();
        program.look();

        let mut changes = Vec::new();
        while let Ok(event) = told.try_recv() {
            let event: Value = serde_json::from_str(event.trim_start_matches("data: ")).unwrap();
            if event["kind"] == "changed" {
                changes.push(event);
            }
        }
        let change =
            json!({ "kind": "changed", "project": "site", "source": "agent", "names": ["--a"] });
        assert_eq!(changes, [change]);
    }
}
