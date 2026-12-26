//! The last reading of a script: with the types of Flow. Its nodes bear Babel's names, or nearly.

use super::{Entry, Kind, Node};
use hermes_parser::ast::context::GCLock;
use hermes_parser::ast::node::Node as Flow;
use hermes_parser::ast::visitor::Visitor;
use hermes_parser::{ParseFlags, parse};

pub fn read_flow<T>(text: &str, work: impl FnOnce(Node) -> T) -> Option<T> {
    let flags = ParseFlags {
        parse_flow_component_syntax: true,
        parse_jsx: true,
        ..ParseFlags::default()
    };
    let mut read = parse(text, flags).ok()?;
    Some(read.with_program(|names, program| {
        let nodes = Vec::new();
        let mut tree = Tree { names, nodes };
        tree.add(program, 0);
        work(Node {
            all: &tree.nodes,
            id: 0,
        })
    }))
}

struct Tree<'t, 'c, 'd> {
    names: &'t GCLock<'c, 'd>,
    nodes: Vec<Entry<'t>>,
}

impl<'t> Tree<'t, '_, '_> {
    fn add(&mut self, node: &'t Flow<'t>, parent: usize) {
        if let Flow::ExportNamespaceSpecifier(it) = node {
            return self.add(it.exported, parent);
        }
        let within = self.nodes.get(parent).map(|entry| entry.kind);
        let id = self.open(kind_of(self.names, node, within), node, parent);
        let function = match node {
            Flow::FunctionDeclaration(it) => Some((it.id, &it.params, it.return_type, it.body)),
            Flow::FunctionExpression(it) => Some((it.id, &it.params, it.return_type, it.body)),
            Flow::ArrowFunctionExpression(it) => Some((None, &it.params, it.return_type, it.body)),
            _ => None,
        };
        if let Some((name, given, returns, body)) = function {
            if let Some(name) = name {
                self.add(name, id);
            }
            let parameters = self.open(Kind::Parameters, node, id);
            for one in given.iter() {
                if let Flow::AssignmentPattern(_) = one {
                    self.add(one, parameters);
                } else {
                    let parameter = self.open(Kind::Other, one, parameters);
                    self.add_typed(one, parameter);
                    self.close(parameter);
                }
            }
            self.close(parameters);
            for one in returns.into_iter().chain([body]) {
                self.add(one, id);
            }
        } else {
            let mut within = Within(Vec::new());
            node.visit_children(&mut within);
            if let Some(of) = type_of(node) {
                within.0.retain(|&one| !std::ptr::eq(one, of));
            }
            // the parser gives a variable's value before its name; of a template the pieces come first here too
            if !matches!(node, Flow::TemplateLiteral(_)) {
                within.0.sort_by_key(|one| one.range().start.offset);
            }
            for one in within.0 {
                self.add_typed(one, id);
            }
        }
        self.close(id);
    }

    /// A name or a pattern, and its type behind it: the parser has that inside.
    fn add_typed(&mut self, node: &'t Flow<'t>, parent: usize) {
        for one in std::iter::once(node).chain(type_of(node)) {
            self.add(one, parent);
        }
    }

    fn open(&mut self, kind: Kind<'t>, node: &Flow, parent: usize) -> usize {
        let range = node.range();
        let (mut start, mut end) = (range.start.offset, range.end.offset);
        if let Flow::TemplateElement(it) = node {
            // without the marks before and behind it
            start += 1;
            end -= if it.tail.get() { 1 } else { 2 };
        }
        self.nodes.push(Entry {
            kind,
            start,
            end,
            parent: parent as u32,
            last: 0,
        });
        self.nodes.len() - 1
    }

    fn close(&mut self, id: usize) {
        self.nodes[id].last = self.nodes.len() as u32 - 1;
    }
}

fn type_of<'t>(node: &'t Flow<'t>) -> Option<&'t Flow<'t>> {
    match node {
        Flow::Identifier(it) => it.type_annotation,
        Flow::ObjectPattern(it) => it.type_annotation,
        Flow::ArrayPattern(it) => it.type_annotation,
        _ => None,
    }
}

struct Within<'t>(Vec<&'t Flow<'t>>);

impl<'t> Visitor<'t> for Within<'t> {
    fn visit_node(&mut self, node: &'t Flow<'t>) {
        self.0.push(node);
    }
}

fn kind_of<'t>(
    names: &'t GCLock<'_, '_>,
    node: &'t Flow<'t>,
    within: Option<Kind<'t>>,
) -> Kind<'t> {
    let called = |id: Option<&'t Flow<'t>>| match id {
        Some(Flow::Identifier(it)) => Some(it.name_str(names)),
        _ => None,
    };
    match node {
        Flow::Identifier(it) => Kind::Identifier(it.name_str(names)),
        Flow::JSXIdentifier(it) => Kind::Identifier(it.name_str(names)),
        Flow::StringLiteral(_) if within == Some(Kind::Directive) => Kind::Other,
        Flow::StringLiteral(it) => Kind::String(it.try_value_str(names).unwrap_or_default()),
        Flow::JSXStringLiteral(it) => Kind::String(it.try_value_str(names).unwrap_or_default()),
        Flow::NumericLiteral(it) => Kind::Number(it.value.get()),
        Flow::TemplateLiteral(_) => Kind::Template,
        Flow::TemplateElement(_) => Kind::Piece,
        Flow::BinaryExpression(it) => match it.operator_str(names) {
            "+" => Kind::Sum,
            "==" | "!=" | "===" | "!==" | "<" | "<=" | ">" | ">=" | "in" => Kind::Comparison,
            _ => Kind::Other,
        },
        Flow::UnaryExpression(it) => Kind::Unary {
            minus: it.operator_str(names) == "-",
        },
        Flow::LogicalExpression(_) => Kind::Logical,
        Flow::ConditionalExpression(_) => Kind::Conditional,
        Flow::ArrayExpression(_) => Kind::Array,
        Flow::ObjectExpression(_) => Kind::Object,
        Flow::SpreadElement(_) => Kind::Spread,
        Flow::Property(it) => {
            let computed = it.computed.get();
            if it.method.get() || it.kind_str(names) != "init" {
                Kind::Method { computed }
            } else {
                Kind::Property { computed }
            }
        }
        Flow::MemberExpression(it) => Kind::Member {
            computed: it.computed.get(),
        },
        Flow::OptionalMemberExpression(it) => Kind::Member {
            computed: it.computed.get(),
        },
        Flow::CallExpression(_) => Kind::Call,
        Flow::NewExpression(_) => Kind::New,
        Flow::TypeParameterInstantiation(_) => Kind::TypeArguments,
        Flow::ImportExpression(_) => Kind::ImportCall,
        Flow::AssignmentExpression(_) => Kind::Assignment,
        Flow::AssignmentPattern(_) => Kind::Default,
        Flow::VariableDeclaration(_) => Kind::Variables,
        Flow::VariableDeclarator(it) => Kind::Declarator {
            set: it.init.is_some(),
        },
        Flow::ClassProperty(_) => Kind::ClassProperty,
        Flow::MethodDefinition(_) => Kind::ClassMethod,
        Flow::ClassDeclaration(it) => Kind::Class(called(it.id)),
        Flow::ClassExpression(it) => Kind::Class(called(it.id)),
        Flow::SwitchCase(_) => Kind::Case,
        Flow::AsExpression(_) | Flow::AsConstExpression(_) => Kind::As,
        Flow::TypeAnnotation(_) => Kind::TypeOf,
        Flow::FunctionDeclaration(it) => Kind::FunctionDeclaration(called(it.id)),
        Flow::FunctionExpression(it)
            if !matches!(within, Some(Kind::Method { .. } | Kind::ClassMethod)) =>
        {
            Kind::FunctionExpression(called(it.id))
        }
        Flow::ArrowFunctionExpression(_) => Kind::Arrow,
        Flow::Decorator(_) => Kind::Decorator,
        Flow::ExpressionStatement(it) if it.try_directive_str(names).is_some() => Kind::Directive,
        Flow::JSXAttribute(_) => Kind::Attribute,
        Flow::JSXExpressionContainer(_) => Kind::Container,
        Flow::JSXElement(_) | Flow::JSXFragment(_) => Kind::Element,
        Flow::ImportDeclaration(it) => Kind::Import {
            types: it.import_kind_str(names) == "type",
        },
        Flow::ImportSpecifier(it) => Kind::ImportName {
            types: it.import_kind_str(names) == "type",
        },
        Flow::ImportDefaultSpecifier(_) => Kind::ImportDefault,
        Flow::ImportNamespaceSpecifier(_) => Kind::ImportAll,
        Flow::ExportAllDeclaration(_) => Kind::ExportAll,
        Flow::ExportNamedDeclaration(it) => match it.specifiers.iter().next() {
            Some(Flow::ExportNamespaceSpecifier(_)) => Kind::ExportAllAs,
            _ => Kind::ExportNamed,
        },
        Flow::ExportSpecifier(_) => Kind::ExportName,
        Flow::ExportDefaultDeclaration(_) => Kind::ExportDefault,
        _ => Kind::Other,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::code::script::read_script;

    /// Each node that is asked for: what it is, where it stands and how deep.
    fn shape(root: Node) -> Vec<(String, usize, usize, usize)> {
        let mut deep = vec![0; root.count()];
        let mut found = Vec::new();
        for one in root.walk() {
            deep[one.id] = one.parent().map_or(0, |parent| deep[parent.id]);
            if one.kind() == Kind::Other {
                continue;
            }
            deep[one.id] += 1;
            // where the brackets of the parameters stand this parser does not say, and nothing asks
            let (start, end) = match one.kind() {
                Kind::Parameters => (0, 0),
                _ => (one.start(), one.end()),
            };
            found.push((format!("{:?}", one.kind()), start, end, deep[one.id]));
        }
        found
    }

    #[test]
    fn a_script_without_types_has_the_tree_the_other_parser_gives_it() {
        let text = r#"'use strict';
import a, { b as c, d } from 'é';
import * as e from 'y';
export * from 'z';
export * as f from 'z';
export { g as h };
export default @i class I extends J { k = 1; static l() { return `m😀${n}o${p}`; } }
const { q = 2, r: [s] } = { 't': -3, u() {}, get v() { return w; }, ['x']: 1, ...y };
function z(a, b = 1, { c }) { if (a < b || a instanceof b) return a ? b : c + 'd'; }
const A = async (a) => <B c="d" {...e}><>{f}</></B>;
let k = function l() { return class {}; }, m;
a.b.c = new D(1, ...e);
g?.h(1).i(2);
j['k'](import('i'));
switch (l) { case 'm': [1, 0x10] }
"#;
        let one = read_script("a.js", text, shape).expect("a tree");
        let other = read_flow(text, shape).expect("a tree");
        assert_eq!(one, other);
        assert!(one.len() > 100, "{}", one.len());
    }

    #[test]
    fn the_type_of_a_name_stands_behind_it() {
        let text = "const a: ?B = (1: any); const c = (d: ?E = 2, f: ?G): ?H => 3;";
        let kinds = read_flow(text, |root| {
            let of: Vec<Node> = root
                .walk()
                .filter(|one| matches!(one.kind(), Kind::Declarator { .. } | Kind::Arrow))
                .collect();
            let given = of[2].first().expect("the parameters");
            let text =
                |node: Node| format!("{:?}", node.children().map(Node::kind).collect::<Vec<_>>());
            [of[0], of[2], given, given.first().expect("one")].map(text)
        });
        assert_eq!(
            kinds.expect("a tree"),
            [
                r#"[Identifier("a"), TypeOf, Other]"#,
                "[Parameters, TypeOf, Number(3.0)]",
                "[Default, Other]",
                r#"[Identifier("d"), TypeOf, Number(2.0)]"#,
            ]
        );
    }
}
