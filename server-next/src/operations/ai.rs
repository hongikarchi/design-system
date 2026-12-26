//! The AI tools on this PC and the program (docs/SPEC.md, "설정").

use crate::errors::Refusal;
use crate::js::json;
use crate::js::number::is_space;
use crate::js::pattern::pattern;
use crate::program::Program;
use crate::project::files::{each, read_json, read_text};
use crate::project::git::top_folder;
use crate::project::project_list::LinkedProject;
use crate::project::record::json_text;
use crate::write::writes::{Change, Plan};
use regex::Regex;
use serde_json::{Value, json};
use std::env;
use std::path::{Path, PathBuf};
use std::sync::LazyLock;

pub const CLAUDE: &str = ".mcp.json";
const CODEX: &str = ".codex/config.toml";
/// The address every project names: the program's one fixed port (ADR-004). The files are committed and shared.
const URL: &str = "http://127.0.0.1:47180/mcp";

/// Whether a project's own `.mcp.json` names the program.
fn claude_names(top: &str) -> bool {
    let read = read_json(top, CLAUDE).ok().flatten().unwrap_or_default();
    let entry = read
        .get("mcpServers")
        .map_or(&Value::Null, |servers| &servers["design-system"]);
    match entry {
        Value::Null | Value::Bool(false) => false,
        Value::Number(number) => number.as_f64() != Some(0.0),
        Value::String(text) => !text.is_empty(),
        _ => true,
    }
}

/// Whether its `.codex/config.toml` does.
fn codex_names(top: &str) -> Result<bool, Refusal> {
    // `^` in JavaScript with `m`: the start of any line
    static TABLE: LazyLock<Regex> = LazyLock::new(|| {
        pattern(
            r#"(?:^|[\n\r\u2028\u2029])\s*\[\s*mcp_servers\s*\.\s*(?:design-system|"design-system")\s*\]"#,
        )
    });
    let text = read_text(top, CODEX)?;
    Ok(text.is_some_and(|text| TABLE.is_match(&text)))
}

pub fn get_connection(program: &Program) -> Result<String, Refusal> {
    // the user's home, or DESIGN_SYSTEM_HOME for a trial
    let trial = env::var_os("DESIGN_SYSTEM_HOME").filter(|home| !home.is_empty());
    let home = trial
        .map(PathBuf::from)
        .or_else(env::home_dir)
        .unwrap_or_default();
    let skill = Path::new("skills/design-system/SKILL.md");
    let there = |at: &str| home.join(at).exists();
    let has_skill = |at: &str| home.join(at).join(skill).exists();
    let of_project = |LinkedProject { id, name, root }: &LinkedProject| {
        let is_there = Path::new(root).exists();
        let top = if is_there {
            top_folder(root).ok().flatten()
        } else {
            None
        };
        let top = top.unwrap_or_else(|| root.clone());
        let codex = codex_names(&top)?;
        Ok(json!({ "id": id, "name": name, "claude": claude_names(&top), "codex": codex }))
    };
    let projects: Result<Vec<Value>, Refusal> = each(&program.projects.all()?, of_project)
        .into_iter()
        .collect();
    Ok(json::text(&json!({
        "claude": { "installed": there(".claude"), "skill": has_skill(".claude") },
        "codex": { "installed": there(".codex"), "skill": has_skill(".agents") },
        "projects": projects?,
    })))
}

/// Where a project's repository begins: the two files lie there, above the project's root when that is a folder in it.
pub fn top_of(root: &str) -> Result<String, Refusal> {
    Ok(top_folder(root)?.unwrap_or_else(|| root.into()))
}

/// The two files with the program named in them; what they hold besides stays as it is, also an entry of another form,
/// the ends of the lines and a byte order mark.
pub fn connection_plan(top: &str) -> Result<Plan, Refusal> {
    let ends = |text: &str| if text.contains("\r\n") { "\r\n" } else { "\n" };
    let change = |path: &str, after: String, before: String| Change {
        path: path.into(),
        after: Some(after.into()),
        read: Some(before.into()),
    };
    let mut changes = Vec::new();
    let before = read_text(top, CLAUDE)?.unwrap_or_default();
    if !claude_names(top) {
        let mut file = if before.is_empty() {
            None
        } else {
            read_json(top, CLAUDE)?
        }
        .unwrap_or_default();
        let mut servers = json::spread(file.get("mcpServers"));
        servers.insert(
            "design-system".into(),
            json!({ "type": "http", "url": URL }),
        );
        file.insert("mcpServers".into(), servers.into());
        let mark = if before.starts_with('\u{feff}') {
            "\u{feff}"
        } else {
            ""
        };
        let after = json_text(&file);
        let after = format!("{mark}{}", after.replace('\n', ends(&before)));
        changes.push(change(CLAUDE, after, before));
    }
    let before = read_text(top, CODEX)?.unwrap_or_default();
    if !codex_names(top)? {
        let end = ends(&before);
        let kept = match &*before {
            "" => String::new(),
            before => format!("{}{end}{end}", before.trim_end_matches(is_space)),
        };
        let after = format!("{kept}[mcp_servers.design-system]{end}url = \"{URL}\"{end}");
        changes.push(change(CODEX, after, before));
    }
    Ok(Plan {
        changes,
        places: vec![CLAUDE.into(), ".codex".into()],
        ..Plan::default()
    })
}
