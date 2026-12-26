//! What an operation is. Its name, what an agent reads of it and what it takes are contracts/tools.json; what it does is
//! named in `run`. Each is an API route (http.rs) and an MCP tool (mcp/) of the same name.

use crate::errors::{Refusal, not_there, refuse_all};
use crate::js::json;
use crate::js::zod::{Problem, Shape};
use crate::program::Program;
use serde_json::Value;
use std::sync::LazyLock;

pub struct Operation {
    pub name: String,
    input: Shape,
}

/// The tools as the server lists them, in their order.
pub static TOOLS: LazyLock<Value> = LazyLock::new(|| {
    json::parse(include_str!("../../../contracts/tools.json"))
        .expect("contracts/tools.json is JSON")
});

static OPERATIONS: LazyLock<Vec<Operation>> = LazyLock::new(|| {
    let tools = TOOLS.as_array().expect("a list of tools");
    let operation = |tool: &Value| Operation {
        name: tool["name"].as_str().expect("a name").into(),
        input: Shape::of(&tool["inputSchema"]),
    };
    tools.iter().map(operation).collect()
});

pub fn operation(name: &str) -> Option<&'static Operation> {
    OPERATIONS.iter().find(|one| one.name == name)
}

impl Operation {
    pub fn check(&self, input: &Value) -> Result<Value, Vec<Problem>> {
        self.input.check(input)
    }

    /// Runs it on input from the API, where nothing is the same as an empty one.
    pub fn ask(&self, program: &Program, input: Value) -> Result<String, Refusal> {
        let input = if input.is_null() {
            Value::Object(Default::default())
        } else {
            input
        };
        let checked = self.check(&input).map_err(|problems| {
            let place = |problem: &Problem| match problem.at() {
                at if at.is_empty() => self.name.clone(),
                at => at,
            };
            let said: Vec<String> = problems
                .iter()
                .map(|problem| format!("{}: {}", place(problem), problem.message))
                .collect();
            let message = format!("The input is not right. {}.", said.join("; "));
            refuse_all("invalid_input", message, said)
        })?;
        self.run(program, &checked)
    }

    /// Runs it on input of the right form. The answer is JSON.
    pub fn run(&self, program: &Program, input: &Value) -> Result<String, Refusal> {
        match self.name.as_str() {
            "list_projects" => {
                if !program.projects.all()?.is_empty() {
                    return Err(not_there("what is known of a project"));
                }
                Ok("[]".into())
            }
            "delete_project" => {
                program
                    .projects
                    .remove(input["project"].as_str().unwrap_or_default())?;
                Ok("null".into())
            }
            name => Err(not_there(name)),
        }
    }
}
