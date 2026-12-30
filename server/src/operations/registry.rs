//! What an operation is. Its name, what an agent reads of it and what it takes are contracts/tools.json; what it does is
//! named in `run`. Each is an API route (http.rs) and an MCP tool (mcp/) of the same name.

use super::{ai, design, from_code, parts, presets, projects, values};
use crate::errors::{Refusal, failed, refuse_all};
use crate::js::json;
use crate::js::zod::{Problem, Shape};
use crate::preset::look::plan_look;
use crate::preset::plans::{plan_empty, plan_part, plan_whole};
use crate::preset::presets::{find_preset, open_preset};
use crate::preset::update::plan_update;
use crate::program::{Program, Source};
use crate::project::layout::{MAP_FILE, detect_layout};
use crate::write::summary;
use crate::write::writes::{self, Answer, Plan, Request};
use serde_json::{Value, json};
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

    /// Runs it on input from the screen, where nothing is the same as an empty one.
    pub fn ask(&'static self, program: &Program, input: Value) -> Result<String, Refusal> {
        let _call = program.work.begin();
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
        self.run(program, Source::Screen, &checked)
    }

    /// Runs it on input of the right form. The answer is JSON.
    pub fn run(
        &'static self,
        program: &Program,
        source: Source,
        input: &Value,
    ) -> Result<String, Refusal> {
        let given = |key: &str| input[key].as_str();
        let text = |key: &str| given(key).unwrap_or_default();
        let project = || program.projects.open(text("project"));
        let for_agent = matches!(source, Source::Agent);
        // both steps of a write into `root`; `plan` works out the change
        let write = |root: &str, subject: &str, plan: &dyn Fn() -> Result<Plan, Refusal>| {
            let request = Request {
                operation: &self.name,
                project: text("project"),
                root,
                input,
                subject: subject.into(),
                source,
            };
            Ok(match writes::run(program, &request, plan)? {
                Answer::Preview(preview) if for_agent => summary::of_preview(&preview),
                Answer::Preview(preview) => json::text(&*preview),
                Answer::Written(files) if for_agent => summary::of_written(&files),
                Answer::Written(files) => json::text(&json!({ "files": files })),
            })
        };
        match self.name.as_str() {
            "list_projects" => projects::list(program),
            "create_project" => projects::create(program, source, text("path"), given("part")),
            "get_project" => projects::get(program, text("project")),
            "delete_project" => projects::delete(program, source, text("project")),
            "list_values" => design::list_values(&project()?),
            "list_parts" => design::list_parts(&project()?),
            "list_code_values" => design::list_code_values(&project()?),
            "list_code_parts" => design::list_code_parts(&project()?),
            "get_figma_variables" => design::figma(&project()?),
            "get_ai_connection" => ai::get_connection(program),
            "connect_ai" => {
                let top = ai::top_of(&project()?.root)?;
                write(&top, ai::CLAUDE, &|| ai::connection_plan(&top))
            }
            "create_value" => {
                let root = project()?.root;
                write(&root, text("name"), &|| values::creation(&root, input))
            }
            "update_value" => {
                let root = project()?.root;
                let changes = values::changes_of(input);
                let names: Vec<&str> = changes.iter().map(|change| change.name).collect();
                write(&root, &names.join(", "), &|| {
                    values::update(&root, &changes)
                })
            }
            "delete_value" => {
                let root = project()?.root;
                write(&root, text("name"), &|| {
                    values::deletion(&root, text("name"))
                })
            }
            "delete_part" => {
                let root = project()?.root;
                write(&root, text("part"), &|| {
                    parts::deletion(&root, text("part"))
                })
            }
            "create_values_from_code" => {
                let root = project()?.root;
                let wanted = from_code::Wanted::of(input);
                write(&root, &wanted.names(), &|| from_code::plan(&root, &wanted))
            }
            "list_presets" => presets::list(program),
            "get_preset" => presets::get(program, text("preset")),
            "create_part" => {
                let root = project()?.root;
                write(&root, text("part"), &|| {
                    let layout = detect_layout(&root)?;
                    let preset = open_preset(find_preset(&program.presets, text("preset"))?)?;
                    plan_part(&layout, &preset, text("part"), given("file"))
                })
            }
            "create_design_system" => {
                let root = project()?.root;
                write(&root, text("preset"), &|| {
                    let layout = detect_layout(&root)?;
                    let Some(preset) = given("preset") else {
                        return plan_empty(&layout);
                    };
                    let preset = open_preset(find_preset(&program.presets, preset)?)?;
                    plan_whole(&layout, &preset)
                })
            }
            "update_design_system" => {
                let root = project()?.root;
                write(&root, text("preset"), &|| {
                    let layout = detect_layout(&root)?;
                    let preset = open_preset(find_preset(&program.presets, text("preset"))?)?;
                    plan_update(&layout, &preset, given("file"))
                })
            }
            "update_look" => {
                let root = project()?.root;
                write(&root, text("look"), &|| {
                    let layout = detect_layout(&root)?;
                    plan_look(&layout, &program.presets, text("look"), given("file"))
                })
            }
            "undo_write" => {
                let project = project()?;
                write(&project.root, text("write"), &|| {
                    let root = detect_layout(&project.root)?.root;
                    program.writes.undo_plan(&project.id, &root, text("write"))
                })
            }
            "update_project_map" => {
                let root = project()?.root;
                let plan = || projects::map_plan(&root, &input["map"]);
                write(&root, MAP_FILE, &plan)
            }
            "get_preview" => {
                let from = input["from"].as_u64().unwrap_or_default() as usize;
                let path = given("path").unwrap_or(".");
                let page = program
                    .writes
                    .page(text("project"), text("preview"), path, from)?;
                Ok(if for_agent {
                    summary::of_page(&page)
                } else {
                    json::text(&page)
                })
            }
            "list_activity" => {
                let entries = program.writes.activity(given("project"));
                Ok(if for_agent {
                    summary::of_activity(&entries)
                } else {
                    json::text(&entries)
                })
            }
            name => Err(failed(format!("no operation: {name}"))),
        }
    }
}

#[cfg(test)]
mod tests;
