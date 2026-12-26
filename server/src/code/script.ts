import type { ParserOptions } from '@babel/parser';

/* JavaScript and TypeScript files as syntax trees, read loosely: no package of the project is needed, and a tree is
   walked by its shape alone. */

export interface Node {
  type: string;
  start: number;
  end: number;
  [key: string]: unknown;
}

type Plugins = NonNullable<ParserOptions['plugins']>;

let parse: typeof import('@babel/parser').parse | undefined;
/** Loads the parser, before the first `parseScript`: it takes some 7 MB of memory, and most of the time nobody reads code. */
export async function loadParser(): Promise<void> {
  ({ parse } = await import('@babel/parser'));
}

/** The tree of a script, or null when no reading of it parses. */
export function parseScript(file: string, text: string): Node | null {
  if (!parse) throw new Error('loadParser comes before parseScript');
  const tries: Plugins[] = /\.[cm]?ts$/i.test(file)
    ? [['typescript']]
    : /\.tsx$/i.test(file)
      ? [['typescript', 'jsx']]
      : [['jsx'], ['jsx', 'flow']];
  for (const plugins of tries) {
    try {
      return parse(text, {
        sourceType: 'unambiguous',
        errorRecovery: true,
        allowReturnOutsideFunction: true,
        plugins: [...plugins, 'decorators'],
      }).program as unknown as Node;
    } catch {
      // the next reading, if there is one
    }
  }
  return null;
}

const isNode = (value: unknown): value is Node =>
  !!value && typeof value === 'object' && typeof (value as Node).type === 'string';

const NOT_CHILDREN = new Set([
  ...['loc', 'extra', 'errors'],
  ...['comments', 'leadingComments', 'innerComments', 'trailingComments'],
]);
/** Asked of every node of a project's code, some million times: no list is made that is thrown away at once. */
export function childrenOf(node: Node): Node[] {
  const children: Node[] = [];
  for (const key in node) {
    const value = node[key];
    if (!value || typeof value !== 'object' || NOT_CHILDREN.has(key)) continue;
    if (Array.isArray(value)) {
      for (const one of value) if (isNode(one)) children.push(one);
    } else if (isNode(value)) children.push(value);
  }
  return children;
}

/** Visits a node and everything in it, in the order of the text. Without recursion: a minified file nests deeper than
    the stack allows. */
export function walk(root: Node, visit: (node: Node) => void): void {
  const left = [root];
  for (let node = left.pop(); node; node = left.pop()) {
    visit(node);
    const next = childrenOf(node);
    for (let i = next.length - 1; i >= 0; i -= 1) left.push(next[i]!);
  }
}

/** What each node stands in. */
export function parentsOf(root: Node): Map<Node, Node> {
  const parents = new Map<Node, Node>();
  walk(root, (node) => {
    for (const child of childrenOf(node)) parents.set(child, node);
  });
  return parents;
}

/** A node without what only wraps it: brackets, `as`, `satisfies`, `!`. */
export function unwrapped(node: Node): Node {
  while (
    /^(TS(As|Satisfies|NonNull)Expression|TSTypeAssertion|ParenthesizedExpression)$/.test(node.type)
  )
    node = node.expression as Node;
  return node;
}

/** The name a key or a name gives: `a`, `'a'`, and `a` of `x.a`; undefined for a computed one. */
export function nameOf(node: unknown): string | undefined {
  if (!isNode(node)) return undefined;
  if (/^(JSX)?Identifier$/.test(node.type)) return node.name as string;
  if (node.type === 'StringLiteral') return node.value as string;
  if (!/^(Optional)?MemberExpression$/.test(node.type)) return undefined;
  const { property } = node as unknown as { property: Node };
  return node.computed && property.type !== 'StringLiteral' ? undefined : nameOf(property);
}
