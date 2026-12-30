//! What an operation refuses, and how it is said (docs/SPEC.md, "Errors and limits").

use serde::Serialize;
use std::fmt::Display;
use std::io::{self, Write};

/// An error the caller is told as it is. Its form is `ApiErrorBody` of contracts/operations.ts.
#[derive(Debug, Serialize)]
pub struct Refusal {
    pub code: &'static str,
    pub message: String,
    /// The operations that help after it.
    pub next: Vec<&'static str>,
    pub list: Vec<String>,
    /// Of a value that is not taken: why, in one word.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub reason: Option<&'static str>,
}

impl Refusal {
    /// The same, with other operations that help.
    pub fn then(mut self, next: &[&'static str]) -> Self {
        self.next = next.to_vec();
        self
    }
}

pub fn refuse(code: &'static str, message: impl Into<String>) -> Refusal {
    refuse_all(code, message, Vec::new())
}

/// The same, with the things it is about named one by one.
pub fn refuse_all(code: &'static str, message: impl Into<String>, list: Vec<String>) -> Refusal {
    let next: &[&str] = match code {
        "project_not_found" | "already_linked" => &["list_projects"],
        "root_missing" => &["list_projects", "delete_project"],
        "part_required" => &["create_project"],
        "no_layout" => &["create_design_system", "update_project_map"],
        "file_required" => &["create_value"],
        "value_not_found" => &["list_values"],
        "part_not_found" | "part_exists" => &["list_parts"],
        "preset_not_found" => &["list_presets"],
        "look_not_found" => &["update_look"],
        "value_exists" => &["update_value"],
        "has_design_system" | "not_from_preset" => &["create_part"],
        "older_version" => &["update_design_system"],
        _ => &[],
    };
    Refusal {
        code,
        message: message.into(),
        next: next.to_vec(),
        list,
        reason: None,
    }
}

/// A file of a project the program has to understand and cannot, with the line it goes wrong at.
pub fn unreadable(place: String, why: impl Display) -> Refusal {
    refuse_all("unreadable_file", format!("{place} {why}"), vec![place])
}

/// What this server does not have yet, while it is made (docs/rust-server.md, "How the two are compared").
pub fn not_there(what: &str) -> Refusal {
    refuse("not_there", format!("Not there yet: {what}."))
}

/// What was not foreseen says no more than that; its own text goes to the log.
pub fn failed(error: impl Display) -> Refusal {
    log(error);
    refuse("failed", "The program failed on this request.")
}

impl From<io::Error> for Refusal {
    fn from(error: io::Error) -> Self {
        failed(error)
    }
}

/// The log is the error output. Nobody may be reading it any more, which is no reason to fail.
pub fn log(what: impl Display) {
    let _ = writeln!(io::stderr(), "{what}");
}
