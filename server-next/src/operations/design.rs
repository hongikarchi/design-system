//! What a project's design system has: its values, its parts, and its values as Figma takes them.

use crate::code::code_parts::read_code_parts;
use crate::code::code_values::read_code_values;
use crate::errors::Refusal;
use crate::figma::variables::figma_variables;
use crate::js::json;
use crate::project::layout::detect_layout;
use crate::project::parts::read_parts;
use crate::project::project_list::LinkedProject;
use crate::project::values::{read_value_files, read_values};

pub fn list_values(project: &LinkedProject) -> Result<String, Refusal> {
    let files = read_value_files(&detect_layout(&project.root)?)?;
    let mut values = read_values(&files);
    values.sort_by_key(|one| one.group);
    Ok(json::text(&values))
}

pub fn list_parts(project: &LinkedProject) -> Result<String, Refusal> {
    Ok(json::text(&read_parts(&detect_layout(&project.root)?)?))
}

pub fn list_code_values(project: &LinkedProject) -> Result<String, Refusal> {
    Ok(json::text(&read_code_values(&detect_layout(
        &project.root,
    )?)?))
}

pub fn list_code_parts(project: &LinkedProject) -> Result<String, Refusal> {
    Ok(json::text(&read_code_parts(&detect_layout(
        &project.root,
    )?)?))
}

pub fn figma(project: &LinkedProject) -> Result<String, Refusal> {
    let files = read_value_files(&detect_layout(&project.root)?)?;
    Ok(json::text(&figma_variables(&read_values(&files))))
}
