//! `list_code_parts` (docs/SPEC.md, "Building a design system back from code"): which components a project's code
//! exports, and which files import each, by its name and through the files that only pass it on.

use super::code_files::{Read, is_script, read_code};
use super::script::{Kind, Node, read_script};
use crate::errors::Refusal;
use crate::js::path::{folder_of, name_of};
use crate::js::text::{compare, sorted_once};
use crate::project::contents::Facts;
use crate::project::files::ends_in;
use crate::project::git::project_files;
use crate::project::imports::Imports;
use crate::project::layout::ProjectLayout;
use crate::project::parts::part_files;
use regex::Regex;
use serde::Serialize;
use std::collections::{HashMap, HashSet};
use std::sync::LazyLock;

/// What a file takes from an address.
#[derive(Clone, PartialEq, Eq, Hash)]
enum Name {
    One(String),
    Everything,
}

#[derive(Clone)]
struct Taken {
    address: String,
    name: Name,
}

/// What a script gives and takes.
#[derive(Default)]
struct ScriptFile {
    /// Its components: each name it is exported under, with the name it is called by.
    components: Vec<(String, String)>,
    imports: Vec<Taken>,
    /// What it exports of another file, with the name it gives it; everything is passed on under its own names.
    passes: Vec<(Taken, Name)>,
}

#[derive(Serialize)]
pub struct CodePart {
    name: String,
    file: String,
    used_by: Vec<String>,
}

#[derive(Serialize)]
pub struct CodeParts {
    parts: Vec<CodePart>,
    skipped: Vec<String>,
}

pub fn read_code_parts(project: &ProjectLayout) -> Result<CodeParts, Refusal> {
    static SCRIPTS: Facts<Read<ScriptFile>> = Facts::new();
    let root = &project.root;
    let listing = project_files(root)?;
    let tracked: Vec<&str> = listing.tracked().collect();
    let files: Vec<&str> = tracked
        .iter()
        .copied()
        .filter(|file| is_script(file))
        .collect();
    let (read, skipped) = read_code(&SCRIPTS, root, &files, |file, text| {
        let found = read_script(file, text, |program| ScriptFile::of(file, program));
        Read {
            whole: found.is_some(),
            found,
        }
    })?;
    let read: Vec<(&str, &ScriptFile)> = read
        .iter()
        .filter_map(|(file, read)| Some((*file, read.found.as_ref()?)))
        .collect();
    let mut users = Users {
        scripts: read.iter().copied().collect(),
        imports: Imports::new(root, tracked)?,
        of: HashMap::new(),
    };
    for (file, script) in &read {
        for taken in &script.imports {
            users.follow(file, taken);
        }
    }

    let own = part_files(project)?;
    let own: HashSet<&str> = own
        .iter()
        .flat_map(|part| part.files.iter().map(String::as_str))
        .collect();
    let mut parts = Vec::new();
    for (file, script) in read {
        if !ends_in(file, &["jsx", "tsx"]) || own.contains(file) {
            continue;
        }
        let mut seen = HashSet::new();
        let names = script.components.iter().map(|(_, name)| name);
        for name in names.filter(|name| seen.insert(*name)) {
            let used_by = users.of.get(&(file, name)).into_iter().flatten();
            let used_by = used_by.filter(|user| **user != file);
            parts.push(CodePart {
                name: name.clone(),
                file: file.into(),
                used_by: sorted_once(used_by.map(|user| (*user).to_owned()).collect()),
            });
        }
    }
    parts.sort_by(|a, b| compare(&a.name, &b.name).then_with(|| compare(&a.file, &b.file)));
    Ok(CodeParts { parts, skipped })
}

/// Who uses which component, by its file and name.
struct Users<'a> {
    scripts: HashMap<&'a str, &'a ScriptFile>,
    imports: Imports<'a>,
    of: HashMap<(&'a str, &'a str), HashSet<&'a str>>,
}

impl<'a> Users<'a> {
    /// Counts a file as a user of what it takes, followed through the files that pass it on.
    fn follow(&mut self, user: &'a str, taken: &'a Taken) {
        let mut seen: HashSet<(&str, &Name)> = HashSet::new();
        let mut left = vec![(user, &taken.address, &taken.name)];
        while let Some((from, address, name)) = left.pop() {
            for target in self.imports.find(from, address) {
                let Some(script) = self.scripts.get(target).copied() else {
                    continue;
                };
                if !seen.insert((target, name)) {
                    continue;
                }
                for (exported, component) in &script.components {
                    if matches!(name, Name::One(name) if name != exported) {
                        continue;
                    }
                    let users = self.of.entry((target, component)).or_default();
                    users.insert(user);
                }
                for (pass, given) in &script.passes {
                    if *given == Name::Everything {
                        left.push((target, &pass.address, name));
                    } else if *name == Name::Everything || name == given {
                        left.push((target, &pass.address, &pass.name));
                    }
                }
            }
        }
    }
}

type Declared<'t> = HashMap<&'t str, Node<'t>>;

/// The text an import or an export names behind `from`.
fn source(statement: Node<'_>) -> Option<&str> {
    let mut all = statement.children().map(Node::kind);
    all.find_map(|kind| match kind {
        Kind::String(address) => Some(address),
        _ => None,
    })
}

impl ScriptFile {
    fn of(file: &str, program: Node) -> Self {
        let mut script = ScriptFile::default();
        // what the file declares at its top level, and what it imports
        let mut declared: Declared = HashMap::new();
        let mut imported: HashMap<&str, Taken> = HashMap::new();
        for statement in program.children() {
            let node = match statement.kind() {
                Kind::Import { types: true } => continue,
                Kind::Import { .. } => {
                    let address = source(statement).unwrap_or_default();
                    for one in statement.children() {
                        let name = match one.kind() {
                            Kind::ImportName { types: false } => {
                                match one.first().and_then(Node::name) {
                                    Some(name) => Name::One(name.into()),
                                    None => continue,
                                }
                            }
                            Kind::ImportDefault => Name::One("default".into()),
                            Kind::ImportAll => Name::Everything,
                            _ => continue,
                        };
                        let taken = Taken {
                            address: address.into(),
                            name,
                        };
                        if let Some(here) = one.last().and_then(Node::name) {
                            imported.insert(here, taken.clone());
                        }
                        script.imports.push(taken);
                    }
                    continue;
                }
                Kind::ExportNamed | Kind::ExportDefault => statement.first().unwrap_or(statement),
                _ => statement,
            };
            match node.kind() {
                Kind::FunctionDeclaration(Some(name)) => {
                    declared.insert(name, node);
                }
                Kind::Variables => {
                    for one in node.children() {
                        if let (Kind::Declarator { set: true }, Some(name)) =
                            (one.kind(), one.first().and_then(Node::name))
                        {
                            declared.insert(name, one);
                        }
                    }
                }
                _ => {}
            }
        }
        for node in program.walk() {
            let address = match node.kind() {
                Kind::ImportCall => node.first(),
                Kind::Call if node.first().and_then(Node::name) == Some("require") => {
                    node.arguments().next()
                }
                _ => None,
            };
            if let Some(Kind::String(address)) = address.map(Node::kind) {
                script.imports.push(Taken {
                    address: address.into(),
                    name: Name::Everything,
                });
            }
        }

        for statement in program.children() {
            match statement.kind() {
                Kind::ExportAll => script.pass(statement, Name::Everything, Name::Everything),
                Kind::ExportAllAs => {
                    if let Some(name) = statement.first().and_then(Node::name) {
                        script.pass(statement, Name::Everything, Name::One(name.into()));
                    }
                }
                Kind::ExportNamed => {
                    for one in statement.children() {
                        match one.kind() {
                            Kind::FunctionDeclaration(Some(name)) => {
                                script.export(name, name, &imported, &declared);
                            }
                            Kind::Variables => {
                                let names = one.children().filter_map(Node::first);
                                for name in names.filter_map(Node::name) {
                                    script.export(name, name, &imported, &declared);
                                }
                            }
                            Kind::ExportName => {
                                let ends = (one.first(), one.last());
                                let (Some(name), Some(given)) =
                                    (ends.0.and_then(Node::name), ends.1.and_then(Node::name))
                                else {
                                    continue;
                                };
                                if source(statement).is_none() {
                                    script.export(given, name, &imported, &declared);
                                } else {
                                    let name = Name::One(name.into());
                                    script.pass(statement, name, Name::One(given.into()));
                                }
                            }
                            _ => {}
                        }
                    }
                }
                Kind::ExportDefault => {
                    let Some(node) = statement.first().map(Node::unwrapped) else {
                        continue;
                    };
                    let name = match node.kind() {
                        Kind::Identifier(name) => Some(name),
                        Kind::FunctionDeclaration(name)
                        | Kind::FunctionExpression(name)
                        | Kind::Class(name) => name,
                        _ => None,
                    };
                    if let Some(name) = name {
                        script.export("default", name, &imported, &declared);
                    } else if renders_in(node, &declared, &mut HashSet::new()) {
                        // no name of its own: that of what it wraps, or the file's
                        let mut wrapped = node.arguments().filter_map(Node::name);
                        let wrapped = wrapped.find(|name| is_component(name, &declared));
                        script.add("default", wrapped.unwrap_or_else(|| name_of_file(file)));
                    }
                }
                _ => {}
            }
        }
        script
    }

    fn pass(&mut self, statement: Node, name: Name, given: Name) {
        let address = source(statement).unwrap_or_default().into();
        self.passes.push((Taken { address, name }, given));
    }

    fn export(
        &mut self,
        exported: &str,
        local: &str,
        imported: &HashMap<&str, Taken>,
        declared: &Declared,
    ) {
        if let Some(from) = imported.get(local) {
            self.passes.push((from.clone(), Name::One(exported.into())));
        } else if is_component(local, declared) {
            self.add(exported, local);
        }
    }

    fn add(&mut self, exported: &str, name: &str) {
        match self.components.iter_mut().find(|(one, _)| one == exported) {
            Some((_, known)) => *known = name.into(),
            None => self.components.push((exported.into(), name.into())),
        }
    }
}

fn name_of_file(file: &str) -> &str {
    let stem = name_of(file).split('.').next().unwrap_or_default();
    if stem == "index" {
        name_of(folder_of(file))
    } else {
        stem
    }
}

fn is_component(name: &str, declared: &Declared) -> bool {
    static CAPITAL: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"^\p{Lu}").expect("a pattern"));
    CAPITAL.is_match(name)
        && declared
            .get(name)
            .is_some_and(|node| renders_in(*node, declared, &mut HashSet::new()))
}

/// Whether a declaration is a function that gives elements, or wraps one (`memo`, `forwardRef` and their like).
fn renders_in(given: Node, declared: &Declared, seen: &mut HashSet<usize>) -> bool {
    if !seen.insert(given.id) {
        return false;
    }
    if let Kind::Declarator { .. } = given.kind() {
        return names_element(given.type_of())
            || given
                .last()
                .is_some_and(|value| renders_in(value, declared, seen));
    }
    let node = given.unwrapped();
    match node.kind() {
        Kind::Identifier(name) => declared
            .get(name)
            .is_some_and(|to| renders_in(*to, declared, seen)),
        Kind::Call => node.arguments().any(|one| renders_in(one, declared, seen)),
        Kind::FunctionDeclaration(_) | Kind::FunctionExpression(_) | Kind::Arrow => {
            let mut body = node.last().into_iter().flat_map(Node::walk);
            names_element(node.type_of()) || body.any(makes_element)
        }
        _ => false,
    }
}

fn makes_element(node: Node) -> bool {
    let called = match node.kind() {
        Kind::Element => return true,
        Kind::Call => node.first(),
        _ => None,
    };
    called.is_some_and(|called| {
        let of = match called.kind() {
            Kind::Member { .. } => called.first().and_then(Node::name),
            _ => None,
        };
        called.name() == Some("createElement") && of != Some("document")
    })
}

/// Whether a type says that something is a component, or that it gives an element.
fn names_element(r#type: Option<Node>) -> bool {
    let mut names = r#type.into_iter().flat_map(Node::walk).map(Node::kind);
    names.any(|kind| match kind {
        Kind::Identifier(name) => matches!(
            name,
            "FC" | "VFC" | "FunctionComponent" | "ReactNode" | "ReactElement" | "Element"
        ),
        _ => false,
    })
}
