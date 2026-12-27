//! JavaScript and TypeScript files as trees, read loosely: no package of the project is needed, and a tree is walked by
//! its shape alone. The shape is the one Babel gives, so that what is asked of it is the same as in the Node server.

mod flow;

use oxc_allocator::Allocator;
use oxc_ast::AstKind;
use oxc_ast::ast::{BinaryOperator, FunctionType, PropertyKey, UnaryOperator};
use oxc_ast_visit::Visit;
use oxc_parser::{ParseOptions, Parser};
use oxc_span::{GetSpan, SourceType};

/// What a node is, as far as anything here asks for it.
#[derive(Clone, Copy, PartialEq, Debug)]
pub enum Kind<'a> {
    /// Also one of JSX.
    Identifier(&'a str),
    String(&'a str),
    Number(f64),
    /// Its pieces come first, then what is written between them.
    Template,
    Piece,
    Sum,
    Comparison,
    Unary {
        minus: bool,
    },
    Logical,
    Conditional,
    Array,
    Object,
    Spread,
    /// Also one of a pattern.
    Property {
        computed: bool,
    },
    Method {
        computed: bool,
    },
    Member {
        computed: bool,
    },
    /// Not one that `?.` may leave out.
    Call,
    New,
    TypeArguments,
    /// `import(…)`.
    ImportCall,
    Assignment,
    /// What stands on the left has the right as its default.
    Default,
    Variables,
    Declarator {
        set: bool,
    },
    ClassProperty,
    ClassMethod,
    Class(Option<&'a str>),
    Case,
    /// `as` and `satisfies`, with the type last.
    As,
    NonNull,
    /// `<T>x`, with the type first.
    Assertion,
    Instantiation,
    /// `: T`.
    TypeOf,
    FunctionDeclaration(Option<&'a str>),
    FunctionExpression(Option<&'a str>),
    Arrow,
    /// One child for each, whose first is its name or its pattern.
    Parameters,
    ThisParameter,
    Decorator,
    Directive,
    Attribute,
    Container,
    Element,
    Import {
        types: bool,
    },
    /// The name there, then the name here.
    ImportName {
        types: bool,
    },
    ImportDefault,
    ImportAll,
    ExportAll,
    /// `export * as name from`.
    ExportAllAs,
    ExportNamed,
    /// The name there, then the name it is given.
    ExportName,
    ExportDefault,
    Other,
}

struct Entry<'a> {
    kind: Kind<'a>,
    start: u32,
    end: u32,
    parent: u32,
    /// The last node inside it, or itself.
    last: u32,
}

/// A node of a file's tree. The nodes lie in the order they are met, each before what is in it.
#[derive(Clone, Copy)]
pub struct Node<'t> {
    all: &'t [Entry<'t>],
    pub id: usize,
}

impl PartialEq for Node<'_> {
    fn eq(&self, other: &Self) -> bool {
        self.id == other.id
    }
}

impl<'t> Node<'t> {
    fn at(self, id: usize) -> Self {
        Node { id, ..self }
    }

    fn entry(self) -> &'t Entry<'t> {
        &self.all[self.id]
    }

    pub fn kind(self) -> Kind<'t> {
        self.entry().kind
    }

    pub fn start(self) -> usize {
        self.entry().start as usize
    }

    pub fn end(self) -> usize {
        self.entry().end as usize
    }

    pub fn parent(self) -> Option<Self> {
        (self.id > 0).then(|| self.at(self.entry().parent as usize))
    }

    /// What it stands in, the nearest first.
    pub fn around(self) -> impl Iterator<Item = Self> {
        std::iter::successors(self.parent(), |node| node.parent())
    }

    /// How many nodes the file has.
    pub fn count(self) -> usize {
        self.all.len()
    }

    /// The node and everything in it.
    pub fn walk(self) -> impl Iterator<Item = Self> {
        (self.id..=self.entry().last as usize).map(move |id| self.at(id))
    }

    pub fn children(self) -> impl Iterator<Item = Self> {
        let last = self.entry().last as usize;
        let within = move |id: usize| (id <= last).then(|| self.at(id));
        std::iter::successors(within(self.id + 1), move |child| {
            within(child.entry().last as usize + 1)
        })
    }

    /// Its first child: a key, a name, the left side, what is called.
    pub fn first(self) -> Option<Self> {
        self.children().find(|one| one.kind() != Kind::Decorator)
    }

    /// Its last child: a value, the right side, a function's body.
    pub fn last(self) -> Option<Self> {
        self.children().last()
    }

    /// What a call or a `new` is given.
    pub fn arguments(self) -> impl Iterator<Item = Self> {
        let given = self.children().skip(1);
        given.filter(|one| one.kind() != Kind::TypeArguments)
    }

    /// The type that stands behind a variable's name, or behind a function's parameters.
    pub fn type_of(self) -> Option<Self> {
        self.children().find(|one| one.kind() == Kind::TypeOf)
    }

    /// Without what only wraps it: `as`, `satisfies`, `!`. Brackets are no node.
    pub fn unwrapped(self) -> Self {
        let mut node = self;
        loop {
            let inner = match node.kind() {
                Kind::As | Kind::NonNull => node.first(),
                Kind::Assertion => node.last(),
                _ => None,
            };
            let Some(inner) = inner else {
                return node;
            };
            node = inner;
        }
    }

    /// The name a key or a name gives: `a`, `'a'`, and `a` of `x.a`; nothing for a computed one.
    pub fn name(self) -> Option<&'t str> {
        match self.kind() {
            Kind::Identifier(name) | Kind::String(name) => Some(name),
            Kind::Member { computed } => {
                let property = self.last()?;
                match property.kind() {
                    Kind::String(name) => Some(name),
                    Kind::Identifier(name) if !computed => Some(name),
                    _ => None,
                }
            }
            _ => None,
        }
    }
}

/// Gives the tree of a script to `work`; nothing when no reading of it parses.
pub fn read_script<T>(file: &str, text: &str, work: impl FnOnce(Node) -> T) -> Option<T> {
    let ending = file.rsplit_once('.').map_or("", |(_, ending)| ending);
    let typed = SourceType::tsx().with_unambiguous(true);
    let plain = SourceType::unambiguous().with_jsx(true);
    let (kinds, flow): (&[SourceType], _) = match &*ending.to_ascii_lowercase() {
        "ts" | "cts" | "mts" => (&[SourceType::ts().with_unambiguous(true)], false),
        "tsx" => (&[typed], false),
        // The types of Flow look like those of TypeScript in most files; only the others need its own parser.
        _ => (&[plain, typed], true),
    };
    let options = ParseOptions {
        allow_return_outside_function: true,
        preserve_parens: false,
        ..ParseOptions::default()
    };
    if deepest(text) > DEEPEST {
        return None;
    }
    for &kind in kinds {
        let allocator = Allocator::default();
        let read = Parser::new(&allocator, text, kind)
            .with_options(options)
            .parse();
        if read.fatal_error {
            continue;
        }
        let mut tree = Tree::default();
        tree.visit_program(&read.program);
        if !tree.unread {
            return Some(work(Node {
                all: &tree.nodes,
                id: 0,
            }));
        }
    }
    if flow {
        return flow::read_flow(text, work);
    }
    None
}

/// The parser calls itself for each bracket, and the stack ends the program where it ends (`files::each_deep`): a
/// megabyte of brackets needs more than there is. Babel gives up after some thousand.
const DEEPEST: usize = 10_000;

/// How many brackets are open at once, at most; those in a text count too.
fn deepest(text: &str) -> usize {
    let mut open = 0_usize;
    let mut most = 0;
    for byte in text.bytes() {
        match byte {
            b'(' | b'[' | b'{' => {
                open += 1;
                most = most.max(open);
            }
            b')' | b']' | b'}' => open = open.saturating_sub(1),
            _ => {}
        }
    }
    most
}

/// Makes the tree while the parser's own is visited.
#[derive(Default)]
struct Tree<'a> {
    nodes: Vec<Entry<'a>>,
    /// Those that are not at their end yet.
    open: Vec<usize>,
    /// Where each chain begins that is not at its end yet, and which of its parts have a `?.` before them.
    chains: Vec<usize>,
    optional: Vec<usize>,
    /// Babel gives such a file up.
    unread: bool,
}

impl<'a> Tree<'a> {
    fn kind_of(&self, node: AstKind<'a>) -> Kind<'a> {
        let within = self.open.last().map(|&id| self.nodes[id].kind);
        let computed = |key: &PropertyKey| key.is_expression();
        match node {
            AstKind::IdentifierName(it) => Kind::Identifier(it.name.as_str()),
            AstKind::IdentifierReference(it) => Kind::Identifier(it.name.as_str()),
            AstKind::BindingIdentifier(it) => Kind::Identifier(it.name.as_str()),
            AstKind::JSXIdentifier(it) => Kind::Identifier(it.name.as_str()),
            AstKind::TSIndexSignatureName(it) => Kind::Identifier(it.name.as_str()),
            AstKind::StringLiteral(_) if within == Some(Kind::Directive) => Kind::Other,
            AstKind::StringLiteral(it) => Kind::String(it.value.as_str().unwrap_or_default()),
            AstKind::NumericLiteral(it) => Kind::Number(it.value),
            AstKind::TemplateLiteral(_) => Kind::Template,
            AstKind::TemplateElement(_) => Kind::Piece,
            AstKind::BinaryExpression(it) => match it.operator {
                BinaryOperator::Addition => Kind::Sum,
                BinaryOperator::Instanceof => Kind::Other,
                other if other.is_compare() || other.is_equality() || other.is_in() => {
                    Kind::Comparison
                }
                _ => Kind::Other,
            },
            AstKind::PrivateInExpression(_) => Kind::Comparison,
            AstKind::UnaryExpression(it) => Kind::Unary {
                minus: it.operator == UnaryOperator::UnaryNegation,
            },
            AstKind::LogicalExpression(_) => Kind::Logical,
            AstKind::ConditionalExpression(_) => Kind::Conditional,
            AstKind::ArrayExpression(_) => Kind::Array,
            AstKind::ObjectExpression(_) => Kind::Object,
            AstKind::SpreadElement(_) => Kind::Spread,
            AstKind::ObjectProperty(it) => Kind::Property {
                computed: computed(&it.key),
            },
            AstKind::BindingProperty(it) => Kind::Property {
                computed: computed(&it.key),
            },
            AstKind::AssignmentTargetPropertyProperty(it) => Kind::Property {
                computed: computed(&it.name),
            },
            AstKind::AssignmentTargetPropertyIdentifier(it) if it.init.is_some() => Kind::Default,
            AstKind::AssignmentTargetPropertyIdentifier(_) => Kind::Property { computed: false },
            AstKind::ObjectMethodProperty(it) => Kind::Method {
                computed: computed(&it.key),
            },
            AstKind::StaticMemberExpression(_) | AstKind::PrivateFieldExpression(_) => {
                Kind::Member { computed: false }
            }
            AstKind::ComputedMemberExpression(_) => Kind::Member { computed: true },
            AstKind::CallExpression(_) => Kind::Call,
            AstKind::NewExpression(_) => Kind::New,
            AstKind::TSTypeParameterInstantiation(_) => Kind::TypeArguments,
            AstKind::ImportExpression(_) => Kind::ImportCall,
            AstKind::AssignmentExpression(_) => Kind::Assignment,
            AstKind::AssignmentPattern(_) | AstKind::AssignmentTargetWithDefault(_) => {
                Kind::Default
            }
            AstKind::FormalParameter(it) if it.initializer.is_some() => Kind::Default,
            AstKind::VariableDeclaration(_) => Kind::Variables,
            AstKind::VariableDeclarator(it) => Kind::Declarator {
                set: it.init.is_some(),
            },
            AstKind::PropertyDefinition(it) if it.key.is_private_identifier() => Kind::Other,
            AstKind::PropertyDefinition(_) => Kind::ClassProperty,
            AstKind::MethodDefinition(_) => Kind::ClassMethod,
            AstKind::Class(it) => Kind::Class(it.id.as_ref().map(|id| id.name.as_str())),
            AstKind::SwitchCase(_) => Kind::Case,
            AstKind::TSAsExpression(_) | AstKind::TSSatisfiesExpression(_) => Kind::As,
            AstKind::TSNonNullExpression(_) => Kind::NonNull,
            AstKind::TSTypeAssertion(_) => Kind::Assertion,
            AstKind::TSInstantiationExpression(_) => Kind::Instantiation,
            AstKind::TSTypeAnnotation(_) => Kind::TypeOf,
            AstKind::Function(it) => {
                let name = it.id.as_ref().map(|id| id.name.as_str());
                match it.r#type {
                    FunctionType::FunctionDeclaration => Kind::FunctionDeclaration(name),
                    FunctionType::FunctionExpression
                        if !matches!(within, Some(Kind::Method { .. } | Kind::ClassMethod)) =>
                    {
                        Kind::FunctionExpression(name)
                    }
                    _ => Kind::Other,
                }
            }
            AstKind::ArrowFunctionExpression(_) => Kind::Arrow,
            AstKind::FormalParameters(_) => Kind::Parameters,
            AstKind::TSThisParameter(_) => Kind::ThisParameter,
            AstKind::Decorator(_) => Kind::Decorator,
            AstKind::Directive(_) => Kind::Directive,
            AstKind::JSXAttribute(_) => Kind::Attribute,
            AstKind::JSXExpressionContainer(_) => Kind::Container,
            AstKind::JSXElement(_) | AstKind::JSXFragment(_) => Kind::Element,
            AstKind::ImportDeclaration(it) => Kind::Import {
                types: it.import_kind.is_type(),
            },
            AstKind::ImportSpecifier(it) => Kind::ImportName {
                types: it.import_kind.is_type(),
            },
            AstKind::ImportDefaultSpecifier(_) => Kind::ImportDefault,
            AstKind::ImportNamespaceSpecifier(_) => Kind::ImportAll,
            AstKind::ExportAllDeclaration(it) if it.exported.is_some() => Kind::ExportAllAs,
            AstKind::ExportAllDeclaration(_) => Kind::ExportAll,
            AstKind::ExportDeclaration(_)
            | AstKind::ExportNamedDeclaration(_)
            | AstKind::ExportFromDeclaration(_) => Kind::ExportNamed,
            AstKind::ExportSpecifier(_) => Kind::ExportName,
            AstKind::ExportDefaultDeclaration(_) => Kind::ExportDefault,
            _ => Kind::Other,
        }
    }
}

impl<'a> Visit<'a> for Tree<'a> {
    fn enter_node(&mut self, node: AstKind<'a>) {
        let id = self.nodes.len();
        let optional = match node {
            AstKind::ChainExpression(_) => return self.chains.push(id),
            AstKind::CallExpression(it) => it.optional,
            AstKind::StaticMemberExpression(it) => it.optional,
            AstKind::ComputedMemberExpression(it) => it.optional,
            AstKind::PrivateFieldExpression(it) => it.optional,
            AstKind::AccessorProperty(_) => {
                self.unread = true;
                false
            }
            _ => false,
        };
        if optional {
            self.optional.push(id);
        }
        let span = node.span();
        self.nodes.push(Entry {
            kind: self.kind_of(node),
            start: span.start,
            end: span.end,
            parent: self.open.last().map_or(0, |&id| id as u32),
            last: 0,
        });
        self.open.push(id);
    }

    fn leave_node(&mut self, node: AstKind<'a>) {
        if let AstKind::ChainExpression(_) = node {
            let from = self.chains.pop().unwrap_or_default();
            // what a part of a chain stands on comes right behind it, so the last `?.` in the list is the first written
            let own = self.optional.partition_point(|&id| id < from);
            let first = self.optional.last().copied().unwrap_or_default();
            for part in self.nodes.iter_mut().take(first + 1).skip(from) {
                if part.kind == Kind::Call {
                    part.kind = Kind::Other;
                }
            }
            self.optional.truncate(own);
            return;
        }
        if let Some(id) = self.open.pop() {
            self.nodes[id].last = self.nodes.len() as u32 - 1;
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn is_read(file: &str, text: &str) -> bool {
        read_script(file, text, |_| ()).is_some()
    }

    #[test]
    fn a_script_is_read_in_every_form_its_ending_allows() {
        for (file, text) in [
            ("a.js", "return <b>{x}</b>"),
            ("a.js", "import type { A } from 'a'; let a: A = 1;"),
            (
                "a.js",
                "type A = {| +a: ?string |}; const f = (x: ?A): any => (x: any);",
            ),
            ("a.jsx", "component A(b: ?C) { <b /> }"),
            ("a.cjs", "await = 1; const x = require('x')"),
            ("a.JSX", "await import('x'); <A<B> c />"),
            (
                "a.ts",
                "const a = <A>b; @c class D { constructor(private e) {} }",
            ),
            ("a.tsx", "const a = <A,>(b: A) => <b />"),
        ] {
            assert!(is_read(file, text), "{file}: {text}");
        }
        for (file, text) in [
            ("a.js", "const = 1"),
            ("a.js", "let a: {||}; await a;"),
            ("a.ts", "let a: {||};"),
            ("a.ts", "const a = <b></b>"),
            ("a.tsx", "class A { accessor b = 1 }"),
        ] {
            assert!(!is_read(file, text), "{file}: {text}");
        }
    }

    #[test]
    fn a_script_with_more_brackets_open_than_the_stack_holds_is_given_up() {
        let nested = |deep: usize| format!("x={}{}", "[".repeat(deep), "]".repeat(deep));
        assert_eq!(deepest(&nested(7)), 7);
        assert_eq!(deepest("([{}])}}}()"), 3);
        assert!(!is_read("a.js", &nested(DEEPEST + 1)));
        assert!(is_read("a.js", &"[];".repeat(DEEPEST + 1)));
    }
}
