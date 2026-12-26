//! The tools, the same in both forms of the protocol.

use super::shapes::CALL;
use super::{Fault, WRONG_PARAMS};
use crate::js::{json, zod};
use crate::operations::registry::{Operation, TOOLS, operation};
use crate::program::{Program, Source};
use serde_json::{Value, json};

pub fn capabilities() -> Value {
    json!({ "tools": { "listChanged": true } })
}

pub fn server() -> Value {
    json!({ "name": "design-system", "version": "0.0.0" })
}

pub fn list() -> Value {
    json!({ "tools": *TOOLS })
}

/// Runs the tool a request names. What the operation refuses is an answer too, which the agent reads.
pub fn call(program: &Program, request: &Value) -> Result<Value, Fault> {
    let asked = CALL.check(request).map_err(|problems| {
        let why = zod::error_text(&problems);
        Fault::new(WRONG_PARAMS, format!("Invalid tools/call request: {why}"))
    })?;
    let params = &asked["params"];
    let name = params["name"].as_str().unwrap_or_default();
    let operation = operation(name)
        .ok_or_else(|| Fault::new(WRONG_PARAMS, format!("Tool {name} not found")))?;
    let nothing = json!({});
    let (text, wrong) = run(
        program,
        operation,
        params.get("arguments").unwrap_or(&nothing),
    );
    let mut answer = json!({ "content": [{ "type": "text", "text": text }] });
    if wrong {
        answer["isError"] = true.into();
    }
    Ok(answer)
}

/// The tool's answer as text, and whether it is an error.
fn run(program: &Program, operation: &'static Operation, arguments: &Value) -> (String, bool) {
    match operation.check(arguments) {
        Ok(input) => {
            let _call = program.work.begin();
            match operation.run(program, Source::Agent, &input) {
                Ok(answer) => (answer, false),
                Err(error) => (json::text(&error), true),
            }
        }
        Err(problems) => {
            let said = problems.iter().map(|problem| match problem.at() {
                at if at.is_empty() => problem.message.clone(),
                at => format!("{at}: {}", problem.message),
            });
            let said = said.collect::<Vec<_>>().join(", ");
            let name = &operation.name;
            let text = format!("Input validation error: Invalid arguments for tool {name}: {said}");
            (text, true)
        }
    }
}
