//! The AI tools on this PC and the program (docs/SPEC.md, "설정").

use crate::errors::Refusal;
use crate::js::json;
use crate::js::pattern::pattern;
use crate::program::Program;
use crate::project::files::{each, read_json, read_text};
use crate::project::git::top_folder;
use crate::project::project_list::LinkedProject;
use regex::Regex;
use serde_json::{Value, json};
use std::env;
use std::path::{Path, PathBuf};
use std::sync::LazyLock;

/// Whether a project's own `.mcp.json` names the program.
fn claude_names(top: &str) -> bool {
    let read = read_json(top, ".mcp.json")
        .ok()
        .flatten()
        .unwrap_or_default();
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
    let text = read_text(top, ".codex/config.toml")?;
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
