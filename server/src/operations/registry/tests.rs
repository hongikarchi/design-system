//! What cannot be asked of a server that runs: what happens in the middle of an operation, and what one costs. What the
//! operations answer is asked of the built executable.

use super::*;
use crate::fixture::{GIT, Site, noted};
use crate::js::path;
use crate::preset::presets::PresetFolder;
use std::fs::{self, File, OpenOptions};
use std::io::Write;
use std::path::Path;
use std::sync::{Arc, Mutex};
use std::time::{Duration, SystemTime};

type Files<'a> = &'a [(&'a str, &'a str)];

/// A linked project, and the preset beside it where one is needed.
struct Trial {
    site: Site,
    preset: Option<Site>,
    program: Program,
    /// The files a person saves as soon as a change is worked out.
    saves: Arc<Mutex<Vec<String>>>,
}

fn linked(site: &Site) -> Program {
    let program = Program::new(&site.beside("settings"));
    let (name, root) = ("site".into(), site.root.clone());
    program.projects.add(name, root).unwrap();
    program
}

impl Trial {
    fn new(files: Files, preset: Option<Files>) -> Self {
        let site = Site::new(files);
        let preset = preset.map(Site::new);
        let mut program = linked(&site);
        if let Some(preset) = &preset {
            program.presets = vec![PresetFolder {
                id: "office",
                name: "office",
                root: preset.root.clone(),
                catalog: None,
            }];
        }
        let saves = Arc::new(Mutex::new(Vec::<String>::new()));
        let (files, root) = (saves.clone(), site.root.clone());
        program.writes.planned = Box::new(move || {
            for file in files.lock().unwrap().iter() {
                let mut there = OpenOptions::new();
                let there = there.append(true).open(path::at(&root, file));
                there.unwrap().write_all(b"\n\n").unwrap();
            }
        });
        Trial {
            site,
            preset,
            program,
            saves,
        }
    }

    fn ask(&self, name: &str, input: &Value, key: &str, value: Value) -> Result<Value, Refusal> {
        let mut input = input.clone();
        input["project"] = json!("site");
        input[key] = value;
        let answer = operation(name).unwrap().ask(&self.program, input)?;
        Ok(json::parse(&answer).unwrap())
    }

    fn preview(&self, name: &str, input: &Value) -> Result<Value, Refusal> {
        self.ask(name, input, "dry_run", json!(true))
    }

    fn commit(&self, name: &str, input: &Value) {
        let shown = self.preview(name, input).unwrap();
        let written = self.ask(name, input, "preview", shown["preview"].clone());
        written.unwrap();
    }

    /// A person saves files while a preview that changes them is worked out: it is refused, and what they saved is
    /// neither shown as taken out nor written over. Asked again, it is worked out from what was saved.
    fn refuses_what_was_saved_meanwhile(&self, name: &str, input: &Value, files: &[&str]) {
        let mut all: Vec<String> = files.iter().map(|file| (*file).into()).collect();
        all.sort();
        self.saves.lock().unwrap().clone_from(&all);
        let mut refused = self.preview(name, input).unwrap_err();
        self.saves.lock().unwrap().clear();
        assert_eq!(refused.code, "preview_stale", "{name}: {refused:?}");
        assert_eq!(refused.next, [name]);
        refused.list.sort();
        assert_eq!(refused.list, all, "{name}");
        for file in files {
            let there = self.site.read(file).unwrap();
            assert!(there.ends_with("\n\n"), "{name}, {file}");
        }
        self.commit(name, input);
    }
}

const CSS: &str = "src/tokens/tokens.css";
const MIRROR: &str = "src/tokens/tokens.ts";
const UI: &str = "src/lib/ui/ui.css";
const VALUES: (&str, &str) = (
    CSS,
    ":root {\n  --space-8: 8px;\n  --color-line: #ccc;\n}\n",
);
const PRESET: Files = &[
    (
        "design-system.map.json",
        r#"{ "tokens": { "src/tokens/tokens.css": "tokens.css" }, "components": { "src/components/button": "button" }, "lib": { "src/lib/ui": "ui" }, "fonts": { "public/fonts": "." } }"#,
    ),
    (
        CSS,
        ":root {\n  --color-ink: #121212;\n  --color-line: #cccccc;\n}\n",
    ),
    (
        "src/components/button/Button.tsx",
        "import '../../lib/ui/ui.css';\nexport const Button = () => <button className=\"ui-button\" />;\n",
    ),
    (UI, ".ui-button { color: var(--color-ink); }\n"),
    ("public/fonts/fonts.css", "/* no family */\n"),
];
/// A project as the web template starts one.
const FRESH: Files = &[
    (
        CSS,
        "/* Design system: not set (docs/DESIGN.md). These are neutral placeholder values, not a look.\n   A design system replaces this file and tokens.ts together; tokens.test.ts holds the two in step. */\n:root {\n  --color-text: #111111;\n}\n",
    ),
    (
        MIRROR,
        "// Design system: not set (docs/DESIGN.md).\nexport const tokens = { color: { text: '#111111' } } as const;\n",
    ),
    (
        "src/components/button/Button.css",
        ".button {\n  padding: var(--space-8) var(--space-16);\n  border: 1px solid var(--color-line);\n  background: var(--color-background);\n  color: var(--color-text);\n  font: inherit;\n}\n",
    ),
    ("public/fonts/.gitkeep", ""),
    ("tsconfig.json", "{}\n"),
];

#[test]
fn a_changed_value_is_not_written_over_what_was_saved_meanwhile() {
    let mirror = (MIRROR, "export const tokens = { space: { 8: '8px' } };\n");
    let trial = Trial::new(&[VALUES, mirror], None);
    let input = json!({ "changes": [{ "name": "--space-8", "value": "9px" }] });
    trial.refuses_what_was_saved_meanwhile("update_value", &input, &[CSS, MIRROR]);
}

#[test]
fn values_from_code_are_not_written_over_what_was_saved_meanwhile() {
    let ink = json!({ "values": [
        { "kind": "color", "value": "#1a1a1a", "name": "--color-ink", "group": "color" },
    ] });
    let name = "create_values_from_code";
    let home = ("src/pages/home.css", ".home { color: #1a1a1a; }\n");
    let trial = Trial::new(&[VALUES, home], None);
    trial.refuses_what_was_saved_meanwhile(name, &ink, &[CSS, home.0]);
    let page = (
        "index.html",
        "<!doctype html>\n<html>\n<head>\n</head>\n<body style=\"color: #1a1a1a\"></body>\n</html>\n",
    );
    let trial = Trial::new(&[page], None);
    trial.refuses_what_was_saved_meanwhile(name, &ink, &[page.0]);
}

#[test]
fn a_preset_and_its_next_version_are_not_written_over_what_was_saved_meanwhile() {
    let office = json!({ "preset": "office" });
    let trial = Trial::new(FRESH, Some(PRESET));
    let files = [
        CSS,
        "src/components/button/Button.css",
        "public/fonts/.gitkeep",
    ];
    trial.refuses_what_was_saved_meanwhile("create_design_system", &office, &files);

    let preset = trial.preset.as_ref().unwrap();
    preset.write(&[(UI, ".ui-button { color: var(--color-line); }\n")]);
    preset.git(&["commit", "-q", "-a", "-m", "next"]);
    let files = [UI, "design-system.json"];
    trial.refuses_what_was_saved_meanwhile("update_design_system", &office, &files);
}

#[test]
fn a_part_is_not_put_over_what_was_saved_meanwhile() {
    let trial = Trial::new(FRESH, Some(PRESET));
    trial.commit("create_design_system", &json!({}));
    let input = json!({ "preset": "office", "part": "button" });
    trial.refuses_what_was_saved_meanwhile("create_part", &input, &[CSS, MIRROR]);
}

#[test]
fn a_part_is_not_taken_out_of_what_was_saved_meanwhile() {
    let map = r#"{ "tokens": { "a.css": "a.css" }, "components": { "ui/x": "x" } }"#;
    let record = r#"{ "version": 1, "source": { "commit": "abc" }, "map": { "components": { "x": "x" } }, "files": { "ui/x/x.ts": { "from": "x/x.ts", "sha256": "0" } } }"#;
    let files = [
        ("design-system.json", record),
        ("design-system.map.json", map),
        ("a.css", ":root { --a: 1px }"),
        ("ui/x/x.ts", ""),
    ];
    let trial = Trial::new(&files, None);
    let input = json!({ "part": "x" });
    trial.refuses_what_was_saved_meanwhile("delete_part", &input, &[files[0].0, files[1].0]);
}

#[test]
fn a_connection_is_not_written_over_what_was_saved_meanwhile() {
    let own = [(".mcp.json", "{}\n"), (".codex/config.toml", "")];
    let trial = Trial::new(&[VALUES, own[0], own[1]], None);
    let files = [own[0].0, own[1].0];
    trial.refuses_what_was_saved_meanwhile("connect_ai", &json!({}), &files);
}

/// A folder, opened so that its time can be set.
fn folder(at: &Path) -> File {
    let mut options = OpenOptions::new();
    #[cfg(windows)]
    {
        use std::os::windows::fs::OpenOptionsExt;
        const WRITE_ATTRIBUTES: u32 = 0x0100;
        const ALSO_FOLDERS: u32 = 0x0200_0000;
        options
            .access_mode(WRITE_ATTRIBUTES)
            .custom_flags(ALSO_FOLDERS);
    }
    #[cfg(not(windows))]
    options.read(true);
    options.open(at).unwrap()
}

/// Lets a project that was just written settle: a list made right after a change is not kept (listing.rs).
fn settle(at: &Path) {
    for entry in fs::read_dir(at).unwrap() {
        let entry = entry.unwrap();
        if entry.file_type().unwrap().is_dir() && entry.file_name() != ".git" {
            settle(&entry.path());
        }
    }
    let then = SystemTime::now() - Duration::from_secs(60);
    folder(at).set_modified(then).unwrap();
}

#[test]
fn opening_a_large_project_again_reads_no_code_and_starts_no_git() {
    const PARTS: usize = 60;
    const PAGES: usize = 240;
    let space = |at| format!("  --space-{at}: {at}px;\n");
    let mut files = vec![(
        CSS.to_owned(),
        format!(":root {{\n{}}}\n", (0..300).map(space).collect::<String>()),
    )];
    for at in 0..PARTS {
        let part = format!("src/components/part-{at}/part-{at}");
        files.push((
            format!("{part}.tsx"),
            format!("import './part-{at}.css';\nexport const P{at} = () => <i />;\n"),
        ));
        files.push((
            format!("{part}.css"),
            format!(".a {{ gap: var(--space-{at}); }}\n"),
        ));
    }
    for at in 0..PAGES {
        let of = at % PARTS;
        files.push((
            format!("src/pages/page-{at}.tsx"),
            format!("import {{ P{of} }} from '../components/part-{of}/part-{of}';\nexport const Page{at} = () => <P{of} style={{{{ margin: {at} }}}} />;\n"),
        ));
    }
    let files: Vec<_> = files.iter().map(|(at, text)| (&**at, &**text)).collect();
    let site = Site::new(&files);
    settle(&site.at(""));
    let program = linked(&site);
    let open = || {
        noted(&site.root);
        let ask = |name| {
            let answer = operation(name)
                .unwrap()
                .ask(&program, json!({ "project": "site" }));
            json::parse(&answer.unwrap()).unwrap()
        };
        let answers = [
            "get_project",
            "list_values",
            "list_parts",
            "list_code_values",
            "list_code_parts",
        ]
        .map(ask);
        (answers, noted(&site.root))
    };
    let (first, cost) = open();
    assert_eq!(first[0]["parts"], json!({ "total": PARTS, "used": PARTS }));
    let users = first[2][0]["used_by"].as_array().unwrap();
    assert_eq!(users.len(), PAGES / PARTS);
    assert!(cost.iter().any(|what| what == GIT));
    // once for each thing that is worked out of it, not for each answer that needs it: its imports, its values and the
    // parts it draws, and of a part's own files the names it uses
    let read = |file: &str| cost.iter().filter(|what| *what == file).count();
    for (file, _) in &files[1..] {
        let (times, most) = (read(file), if file.contains("/page-") { 3 } else { 4 });
        assert!((1..=most).contains(&times), "{file} was read {times} times");
    }

    let (again, cost) = open();
    assert_eq!(again, first);
    let of_code =
        |what: &&String| *what == GIT || what.contains("/part-") || what.contains("/page-");
    assert_eq!(cost.iter().find(of_code), None);
    // the value file and what the project says of itself
    assert!(cost.len() < 60, "{cost:?}");
}
