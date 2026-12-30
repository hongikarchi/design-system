use super::*;
use crate::fixture::Site;
use serde_json::{Map, json};
use std::fs;
use std::path::Path;
use std::sync::atomic::{AtomicU64, Ordering};

const A: &str = "src/tokens/a.css";
const B: &str = "src/tokens/b.css";
const C: &str = "src/tokens/c.css";
const START: u64 = 1_767_225_600_000;

/// What a write puts into files: what an operation is, at its smallest.
type Files<'a> = &'a [(&'a str, Option<&'a str>)];

struct Trial {
    site: Site,
    program: Arc<Program>,
    clock: Arc<AtomicU64>,
    operation: &'static str,
}

impl Trial {
    fn new(files: &[(&str, &str)]) -> Self {
        let site = Site::new(files);
        let mut program = Program::new(&site.beside("settings"));
        let clock = Arc::new(AtomicU64::new(START));
        let now = clock.clone();
        program.writes.now = Box::new(move || now.load(Ordering::Relaxed));
        Trial {
            site,
            program: Arc::new(program),
            clock,
            operation: "create_value",
        }
    }

    fn run(&self, files: Files, more: Value, read: Option<&str>) -> Result<Answer, Refusal> {
        let given = files
            .iter()
            .map(|(file, after)| (file.to_string(), json!(after)));
        let mut input = json!({ "files": given.collect::<Map<_, _>>() });
        for (key, value) in more.as_object().unwrap() {
            input[key] = value.clone();
        }
        let request = Request {
            operation: self.operation,
            project: "site",
            root: &self.site.root,
            input: &input,
            subject: "files".into(),
            source: Source::Screen,
        };
        let change = |(file, after): &(&str, Option<&str>)| Change {
            path: file.to_string(),
            after: after.map(|after| after.into()),
            read: read.map(|read| read.into()),
        };
        run(&self.program, &request, || {
            Ok(Plan {
                changes: files.iter().map(change).collect(),
                places: vec!["src/tokens".into(), "src/components".into()],
                ..Plan::default()
            })
        })
    }

    fn preview(&self, files: Files) -> Result<Box<Preview>, Refusal> {
        match self.run(files, json!({ "dry_run": true }), None)? {
            Answer::Preview(preview) => Ok(preview),
            Answer::Written(files) => panic!("{files:?} were written"),
        }
    }

    fn commit(&self, files: Files, id: &str) -> Result<Vec<String>, Refusal> {
        match self.run(files, json!({ "preview": id }), None)? {
            Answer::Preview(_) => panic!("only a preview"),
            Answer::Written(files) => Ok(files),
        }
    }

    fn states(&self) -> Vec<State> {
        let entries = self.program.writes.activity(None);
        entries.iter().map(|entry| entry.told.state).collect()
    }

    fn state(&self, id: &str) -> State {
        let entries = self.program.writes.activity(Some("site"));
        let entry = entries.iter().find(|entry| entry.told.id == id);
        entry.unwrap().told.state
    }
}

fn code<T>(of: Result<T, Refusal>) -> &'static str {
    of.err().map_or("no error", |error| error.code)
}

/// Makes a folder that leads to another one.
fn link(to: &Path, at: &Path) {
    #[cfg(windows)]
    let made = std::process::Command::new("cmd")
        .args(["/c", "mklink", "/J"])
        .args([at, to])
        .output()
        .map(|made| assert!(made.status.success(), "{made:?}"));
    #[cfg(not(windows))]
    let made = std::os::unix::fs::symlink(to, at);
    made.unwrap();
}

#[test]
fn a_preview_shows_the_change_and_writes_nothing_and_the_write_writes_exactly_it() {
    let trial = Trial::new(&[]);
    trial.site.write(&[(A, "old\n")]);
    let mut told = trial.program.listen();
    let new = "src/components/x/y/X.tsx";
    let files: Files = &[(A, Some("new\n")), (new, Some("x"))];
    let shown = trial.preview(files).unwrap();
    assert_eq!(shown.branch.as_deref(), Some("main"));
    assert_eq!(shown.expires_at, "2026-01-01T00:10:00.000Z");
    let lines = |file: &DiffFile| {
        let lines = file.lines.iter().filter(|line| line.kind != LineKind::Gap);
        lines
            .map(|line| (line.kind, line.text.to_string()))
            .collect::<Vec<_>>()
    };
    assert_eq!(
        lines(&shown.files[0]),
        [(LineKind::Del, "old".into()), (LineKind::Add, "new".into())]
    );
    assert_eq!(shown.files[0].uncommitted, Some(true));
    assert_eq!(shown.files[1].change, FileChange::Added);
    assert_eq!(shown.files[1].uncommitted, None);
    assert_eq!(trial.site.read(A).unwrap(), "old\n");
    assert!(!trial.site.at("src/components").exists());

    assert_eq!(trial.commit(files, &shown.preview).unwrap(), [A, new]);
    assert_eq!(trial.site.read(A).unwrap(), "new\n");
    assert_eq!(trial.site.read(new).unwrap(), "x");
    let status = trial.site.git(&["status", "--porcelain", "-uall"]);
    assert_eq!(
        status.lines().count(),
        2,
        "nothing else lies there: {status}"
    );
    assert_eq!(trial.states(), [State::Written]);
    let mut kinds = Vec::new();
    while kinds.len() < 2 {
        let event = told.blocking_recv().unwrap();
        for kind in ["previewed", "written"] {
            if event.starts_with(&format!("data: {{\"kind\":\"{kind}\",\"project\":\"site\"")) {
                kinds.push(kind);
            }
        }
    }
    assert_eq!(kinds, ["previewed", "written"]);
}

#[test]
fn a_write_is_refused_without_a_preview_with_an_unknown_one_with_other_input_and_twice() {
    let trial = Trial::new(&[]);
    let files: Files = &[(A, Some("a"))];
    for given in [
        json!({}),
        json!({ "dry_run": false }),
        json!({ "preview": "" }),
    ] {
        let refused = trial.run(files, given, None).err().unwrap();
        assert_eq!(refused.code, "preview_required");
        assert_eq!(refused.next, ["create_value"]);
    }
    assert_eq!(code(trial.commit(files, "nothing")), "preview_unknown");
    let shown = trial.preview(files).unwrap();
    let other = trial.commit(&[(A, Some("b"))], &shown.preview);
    assert_eq!(code(other), "preview_unknown");
    assert_eq!(trial.site.read(A), None);
    trial.commit(files, &shown.preview).unwrap();
    assert_eq!(code(trial.commit(files, &shown.preview)), "preview_unknown");
    let states = trial.states();
    let refused = states.iter().filter(|state| **state == State::Refused);
    assert_eq!((states.len(), refused.count()), (7, 6));
}

#[test]
fn a_preview_is_held_for_ten_minutes_and_its_diff_stays_in_the_activity() {
    let trial = Trial::new(&[]);
    let id = trial.preview(&[(A, Some("a"))]).unwrap().preview;
    trial.clock.store(START + HELD_FOR - 1, Ordering::Relaxed);
    assert_eq!(trial.state(&id), State::Previewed);
    trial.clock.store(START + HELD_FOR + 5, Ordering::Relaxed);
    trial.program.writes.drop_expired();
    assert!(alone(&trial.program.writes.known).held.is_empty());
    let late = trial.commit(&[(A, Some("a"))], &id);
    assert_eq!(code(late), "preview_unknown");
    let entries = trial.program.writes.activity(None);
    let entry = entries.iter().find(|entry| entry.told.id == id).unwrap();
    assert_eq!(entry.told.state, State::Expired);
    assert_eq!(entry.told.time, "2026-01-01T00:10:00.000Z");
    assert_eq!(entry.files[0].path, A);
    let page = trial.program.writes.page("site", &id, A, 0).unwrap();
    assert_eq!(
        page.lines.last().unwrap().text.as_ref(),
        "\\ No newline at end of file"
    );
}

#[test]
fn a_write_is_undone_for_a_day_and_then_its_files_as_they_were_are_let_go() {
    let mut trial = Trial::new(&[(A, "old")]);
    trial.operation = "create_values_from_code";
    let writes = &trial.program.writes;
    let change = |to: &str| {
        let files: Files = &[(A, Some(to))];
        let id = trial.preview(files).unwrap().preview;
        trial.commit(files, &id).unwrap();
        id
    };
    let undo = |id: &str| writes.undo_plan("site", &trial.site.root, id);
    let id = change("new");
    trial.clock.store(START + UNDO_FOR - 1, Ordering::Relaxed);
    assert_eq!(writes.undoable(), 1);
    assert_eq!(undo(&id).unwrap().changes[0].after, Some("old".into()));
    assert_eq!(
        writes.before("site", &id, A).unwrap(),
        Some(Some("old".into()))
    );
    trial.clock.store(START + UNDO_FOR, Ordering::Relaxed);
    assert_eq!(code(undo(&id)), "preview_unknown");
    assert_eq!(code(writes.before("site", &id, A)), "preview_unknown");
    assert_eq!(writes.undoable(), 0);

    // and by itself, when nobody asks for anything
    change("newer");
    trial.clock.store(START + 2 * UNDO_FOR, Ordering::Relaxed);
    assert_eq!(alone(&writes.known).undoable.len(), 1);
    writes.drop_expired();
    assert!(alone(&writes.known).undoable.is_empty());

    // a clock set back does not keep it for longer than another day
    change("newest");
    trial.clock.store(START + UNDO_FOR + 1, Ordering::Relaxed);
    assert_eq!(writes.undoable(), 1);
    trial.clock.store(START + UNDO_FOR, Ordering::Relaxed);
    assert_eq!(writes.undoable(), 0);
}

#[test]
fn a_write_whose_undo_is_under_way_when_its_day_ends_is_undone() {
    let mut trial = Trial::new(&[(A, "old")]);
    trial.operation = "create_values_from_code";
    let files: Files = &[(A, Some("new"))];
    let id = trial.preview(files).unwrap().preview;
    trial.commit(files, &id).unwrap();
    let root = &trial.site.root;
    let ask = |input: Value| {
        let request = Request {
            operation: "undo_write",
            project: "site",
            root,
            input: &input,
            subject: id.clone(),
            source: Source::Screen,
        };
        let plan = || trial.program.writes.undo_plan("site", root, &id);
        run(&trial.program, &request, plan)
    };
    trial.clock.store(START + UNDO_FOR - 1, Ordering::Relaxed);
    let Ok(Answer::Preview(shown)) = ask(json!({ "write": id, "dry_run": true })) else {
        panic!("no preview of the undoing");
    };
    trial.clock.store(START + UNDO_FOR, Ordering::Relaxed);
    assert_eq!(trial.program.writes.undoable(), 0);
    assert!(ask(json!({ "write": id, "preview": shown.preview })).is_ok());
    assert_eq!(trial.site.read(A).unwrap(), "old");
}

#[test]
fn a_file_that_changed_after_the_preview_is_never_overwritten() {
    let trial = Trial::new(&[(A, "a"), (B, "b")]);
    let files: Files = &[(A, Some("a2")), (B, Some("b2")), (C, Some("c2"))];
    let touches: [&dyn Fn(); 3] = [
        &|| trial.site.write(&[(B, "by hand")]),
        &|| fs::remove_file(trial.site.at(B)).unwrap(),
        &|| trial.site.write(&[(C, "made meanwhile")]),
    ];
    for touch in touches {
        let id = trial.preview(files).unwrap().preview;
        touch();
        let refused = trial.commit(files, &id).unwrap_err();
        assert_eq!(refused.code, "preview_stale");
        assert_eq!(refused.list.len(), 1);
        assert_eq!(trial.site.read(A).unwrap(), "a");
        assert_eq!(trial.state(&id), State::Stale);
        let again = trial.commit(files, &id).unwrap_err();
        assert_eq!(
            again.message,
            "Nothing was written: its files changed after the preview."
        );
    }
    assert_eq!(trial.site.read(C).unwrap(), "made meanwhile");
}

#[test]
fn a_file_saved_while_the_preview_is_worked_out_is_neither_shown_nor_written_over() {
    let trial = Trial::new(&[(A, "a")]);
    let ask = |read| trial.run(&[(A, Some("a2"))], json!({ "dry_run": true }), Some(read));
    let refused = ask("as it was").err().unwrap();
    assert_eq!(refused.code, "preview_stale");
    assert_eq!(
        (refused.next, refused.list),
        (vec!["create_value"], vec![A.into()])
    );
    assert!(ask("a").is_ok());
    assert!(
        trial
            .run(&[(B, Some("b"))], json!({ "dry_run": true }), Some(""))
            .is_ok()
    );
    assert_eq!(trial.states().len(), 2);
}

#[test]
fn a_preview_made_on_another_branch_is_stale() {
    let trial = Trial::new(&[]);
    let id = trial.preview(&[(A, Some("a"))]).unwrap().preview;
    trial.site.git(&["switch", "-q", "-c", "other"]);
    let refused = trial.commit(&[(A, Some("a"))], &id).unwrap_err();
    assert_eq!(refused.code, "preview_stale");
    assert!(
        refused
            .message
            .contains("on the branch main, and now other is")
    );
    assert_eq!(trial.site.read(A), None);
}

#[test]
fn of_several_previews_of_one_file_the_first_written_leaves_the_others_stale() {
    let trial = Trial::new(&[]);
    let one = trial.preview(&[(A, Some("1"))]).unwrap().preview;
    let two = trial.preview(&[(A, Some("2"))]).unwrap().preview;
    let apart = trial.preview(&[(B, Some("3"))]).unwrap().preview;
    // asked at the same moment: they run one at a time, and either may come first
    let written = thread::scope(|scope| {
        let first = scope.spawn(|| code(trial.commit(&[(A, Some("1"))], &one)));
        let second = code(trial.commit(&[(A, Some("2"))], &two));
        [first.join().unwrap(), second]
    });
    let lost = written
        .iter()
        .position(|code| *code == "preview_stale")
        .unwrap();
    assert_eq!(written[1 - lost], "no error");
    assert_eq!(trial.state([&one, &two][lost]), State::Stale);
    trial.commit(&[(B, Some("3"))], &apart).unwrap();
}

#[test]
fn a_path_outside_the_places_is_refused_at_the_preview() {
    let trial = Trial::new(&[]);
    for file in [
        "../out.css",
        "src/tokens/../../../out.css",
        "/out.css",
        "C:/out.css",
        "C:out.css",
        "..\\out.css",
        "src/pages/Home.tsx",
        "src/tokens-other/a.css",
        ".git/config",
        "",
    ] {
        let refused = trial.preview(&[(file, Some("x"))]);
        assert_eq!(code(refused), "outside_project", "{file:?}");
    }
}

#[test]
fn a_link_out_of_the_root_is_refused_also_one_put_there_after_the_preview() {
    let trial = Trial::new(&[("src/components/a.css", "a")]);
    let away = trial.site.beside("away");
    let at = |name: &str| trial.site.at("src/components").join(name);
    link(&away, &at("away"));
    let through: Files = &[("src/components/away/x.css", Some("x"))];
    assert_eq!(code(trial.preview(through)), "outside_project");

    let later: Files = &[("src/components/later/x.css", Some("x"))];
    let id = trial.preview(later).unwrap().preview;
    link(&away, &at("later"));
    assert_eq!(code(trial.commit(later, &id)), "outside_project");
    link(&trial.site.at(".git"), &at("git"));
    let own = trial.preview(&[("src/components/git/config", Some("x"))]);
    let own = own.err().unwrap();
    assert!(
        own.message.ends_with("it lies in git's own folder."),
        "{}",
        own.message
    );
    link(&trial.site.beside("gone"), &at("gone"));
    fs::remove_dir(trial.site.beside("gone")).unwrap();
    let nowhere = trial.preview(&[("src/components/gone/x.css", Some("x"))]);
    assert!(nowhere.err().unwrap().message.ends_with("leads nowhere."));
    assert_eq!(fs::read_dir(away).unwrap().count(), 0);
}

#[test]
fn a_write_changes_all_its_files_or_none() {
    let trial = Trial::new(&[(A, "a")]);
    // the last one cannot take its place: a folder stands there, empty or not
    for held in ["src/components/zz.css/held", "src/components/zz.css"] {
        fs::create_dir_all(trial.site.at(held)).unwrap();
        let files: Files = &[
            (A, Some("a2")),
            ("src/components/new/N.css", Some("n")),
            ("src/components/zz.css", Some("z")),
        ];
        let id = trial.preview(files).unwrap().preview;
        let refused = trial.commit(files, &id).unwrap_err();
        assert_eq!(refused.code, "write_failed");
        assert!(
            refused.message.ends_with("; nothing was changed."),
            "{}",
            refused.message
        );
        assert_eq!(trial.site.read(A).unwrap(), "a");
        assert!(!trial.site.at("src/components/new").exists());
        assert_eq!(trial.site.git(&["status", "--porcelain"]), "");
        assert_eq!(trial.state(&id), State::Refused);
        fs::remove_dir_all(trial.site.at("src/components")).unwrap();
    }
}

/// Windows has no folder that lets no file in without rights of its own kind.
#[cfg(unix)]
#[test]
fn a_new_content_that_cannot_be_laid_down_takes_the_others_with_it() {
    use std::os::unix::fs::PermissionsExt;
    let trial = Trial::new(&[(A, "a"), ("src/components/shut/s.css", "s")]);
    let shut = trial.site.at("src/components/shut");
    let files: Files = &[
        (A, Some("a2")),
        ("src/components/new/N.css", Some("n")),
        ("src/components/shut/s.css", Some("s2")),
        ("src/components/new/O.css", Some("o")),
    ];
    let id = trial.preview(files).unwrap().preview;
    fs::set_permissions(&shut, fs::Permissions::from_mode(0o555)).unwrap();
    let refused = trial.commit(files, &id).unwrap_err();
    fs::set_permissions(&shut, fs::Permissions::from_mode(0o755)).unwrap();
    assert_eq!(
        refused.message,
        "Writing failed (EACCES); nothing was changed."
    );
    assert!(!trial.site.at("src/components/new").exists());
    assert_eq!(
        trial.site.git(&["status", "--porcelain"]),
        "",
        "nothing is left beside them"
    );
}

#[test]
fn a_file_is_deleted_with_the_folders_it_leaves_empty() {
    let trial = Trial::new(&[
        ("src/components/card/deep/Card.tsx", "x"),
        ("src/components/button/Button.css", "x"),
        ("src/components/button/Button.tsx", "x"),
    ]);
    let files: Files = &[
        ("src/components/card/deep/Card.tsx", None),
        ("src/components/button/Button.css", None),
    ];
    let shown = trial.preview(files).unwrap();
    assert!(
        shown
            .files
            .iter()
            .all(|file| file.change == FileChange::Deleted)
    );
    trial.commit(files, &shown.preview).unwrap();
    let left = fs::read_dir(trial.site.at("src/components")).unwrap();
    let left: Vec<_> = left.map(|entry| entry.unwrap().file_name()).collect();
    assert_eq!(left, ["button"]);
    assert_eq!(
        trial.site.read("src/components/button/Button.tsx").unwrap(),
        "x"
    );
}

#[test]
fn a_file_nobody_may_write_stays_as_it_is_and_can_be_deleted() {
    let trial = Trial::new(&[(A, "a")]);
    let locked = |yes: bool| {
        let mut rights = fs::metadata(trial.site.at(A)).unwrap().permissions();
        rights.set_readonly(yes);
        fs::set_permissions(trial.site.at(A), rights).unwrap();
    };
    locked(true);
    let id = trial.preview(&[(A, Some("a2"))]).unwrap().preview;
    let written = trial.commit(&[(A, Some("a2"))], &id);
    if cfg!(windows) {
        let refused = written.unwrap_err();
        assert_eq!(
            refused.message,
            "Writing failed (EPERM); nothing was changed."
        );
        assert_eq!(trial.site.read(A).unwrap(), "a");
    } else {
        assert_eq!(trial.site.read(A).unwrap(), "a2");
    }
    let left = fs::read_dir(trial.site.at("src/tokens")).unwrap();
    assert_eq!(left.count(), 1, "nothing is left beside it");
    let id = trial.preview(&[(A, None)]).unwrap().preview;
    trial.commit(&[(A, None)], &id).unwrap();
    assert!(!trial.site.at("src").exists());
}

#[test]
fn a_change_of_many_files_names_the_new_ones_without_their_lines_and_shows_a_changed_one_whole() {
    let trial = Trial::new(&[(A, "a\n")]);
    let names: Vec<String> = (0..30)
        .map(|i| format!("src/components/p{i}/P.css"))
        .collect();
    let mut files: Vec<_> = names.iter().map(|name| (&**name, Some("x\ny\n"))).collect();
    files.push((A, Some("b\n")));
    let shown = trial.preview(&files).unwrap();
    assert_eq!(shown.files[0].left_out, Some(2));
    assert!(shown.files[0].lines.is_empty());
    let last = shown.files.last().unwrap();
    assert_eq!(
        last.lines
            .iter()
            .filter(|line| line.kind == LineKind::Add)
            .count(),
        1
    );
    let page = trial
        .program
        .writes
        .page("site", &shown.preview, &names[3], 0)
        .unwrap();
    assert_eq!(page.lines.len(), 3);
    trial.commit(&files, &shown.preview).unwrap();
    assert_eq!(trial.site.read(&names[29]).unwrap(), "x\ny\n");
}

#[test]
fn a_long_file_is_read_a_page_at_a_time_and_a_long_line_is_cut() {
    let trial = Trial::new(&[]);
    let long = format!("{}\n{}", "😀".repeat(1_500), "0123456789\n".repeat(5_000));
    let id = trial.preview(&[(A, Some(&long))]).unwrap().preview;
    let read = |path: &str, from| trial.program.writes.page("site", &id, path, from);
    let first = read(A, 0).unwrap();
    assert!(first.lines[1].text.ends_with("😀… (1000 more characters)"));
    let (mut from, mut lines) = (Some(0), 0);
    while let Some(at) = from {
        let page = read(A, at).unwrap();
        lines += page.lines.len();
        from = page.next;
    }
    assert_eq!(lines, 1 + 1 + 5_000);
    assert_eq!(read("src\\tokens/", 0).unwrap().files.len(), 1);
    assert_eq!(code(read("src/components", 0)), "invalid_input");
    let other = trial.program.writes.page("other", &id, A, 0);
    assert_eq!(code(other), "preview_unknown");
}

#[test]
fn the_writes_are_over_when_the_last_that_has_begun_is_and_none_begins_after_it() {
    let writes = Writes::default();
    let begun = writes.begun.read().unwrap();
    assert!(!writes.are_over());
    drop(begun);
    assert!(writes.are_over());
    assert!(writes.begun.try_read().is_err());
}
