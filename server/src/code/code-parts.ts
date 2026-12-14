import path from 'node:path';
import type { CodePart } from '../../../contracts/operations.ts';
import { projectFiles } from '../project/git.ts';
import { readAddresses } from '../project/imports.ts';
import type { ProjectLayout } from '../project/layout.ts';
import { readParts } from '../project/parts.ts';
import { readCode } from './code-files.ts';
import { nameOf, parseScript, unwrapped, walk, type Node } from './script.ts';

/* `list_code_parts` (docs/SPEC.md, "Building a design system back from code"): which components a project's code
   exports, and which files import each, by its name and through the files that only pass it on. */

/** What a file takes from an address: the name it has there, or `*` for everything. */
interface Taken {
  address: string;
  name: string;
}
interface ScriptFile {
  /** Its components: the name each is called by, for each name it is exported under. */
  components: Map<string, string>;
  imports: Taken[];
  /** What it exports of another file, by the name it gives it; `*` passes on everything. */
  passes: (Taken & { as: string })[];
}

const SCRIPT = /\.[cm]?[jt]sx?$/i;
const WITH_JSX = /\.[jt]sx$/i;

export async function readCodeParts(
  project: ProjectLayout,
): Promise<{ parts: CodePart[]; skipped: string[] }> {
  const { root } = project;
  const tracked = await projectFiles(root, { tracked: true });
  const scripts = new Map<string, ScriptFile>();
  const skipped = await readCode(
    root,
    tracked.filter((file) => SCRIPT.test(file)),
    'script',
    (file, text) => {
      const program = parseScript(file, text);
      return { found: program && readScript(file, program), whole: !!program };
    },
    (file, script) => script && scripts.set(file, script),
  );

  const find = readAddresses(root, tracked);
  const users = new Map<string, Set<string>>();
  const idOf = (file: string, name: string): string => `${file}\n${name}`;
  /** Counts a file as a user of what it takes, followed through the files that pass it on. */
  const use = (user: string, from: string, { address, name }: Taken, seen: Set<string>): void => {
    for (const target of find(from, address)) {
      const script = scripts.get(target);
      const step = idOf(target, name);
      if (!script || seen.has(step)) continue;
      seen.add(step);
      for (const [exported, component] of script.components) {
        if (name !== '*' && name !== exported) continue;
        const id = idOf(target, component);
        users.set(id, (users.get(id) ?? new Set()).add(user));
      }
      for (const pass of script.passes) {
        if (pass.as === '*') use(user, target, { ...pass, name }, seen);
        else if (name === '*' || name === pass.as) use(user, target, pass, seen);
      }
    }
  };
  for (const [file, { imports }] of scripts)
    for (const taken of imports) use(file, file, taken, new Set());

  const own = new Set((await readParts(project)).flatMap((part) => part.files));
  const parts = [...scripts]
    .filter(([file]) => WITH_JSX.test(file) && !own.has(file))
    .flatMap(([file, { components }]) =>
      [...new Set(components.values())].map((name): CodePart => {
        const usedBy = [...(users.get(idOf(file, name)) ?? [])].filter((user) => user !== file);
        return { name, file, used_by: usedBy.sort() };
      }),
    )
    .sort((a, b) => a.name.localeCompare(b.name, 'en') || a.file.localeCompare(b.file, 'en'));
  return { parts, skipped };
}

function readScript(file: string, program: Node): ScriptFile {
  const script: ScriptFile = { components: new Map(), imports: [], passes: [] };
  const body = program.body as Node[];
  const source = (node: Node): string => (node.source as Node).value as string;
  const list = (value: unknown): Node[] => (value as Node[] | undefined) ?? [];

  // what the file declares at its top level, and what it imports
  const declared = new Map<string, Node>();
  const imported = new Map<string, Taken>();
  for (const statement of body) {
    if (statement.type === 'ImportDeclaration') {
      if (statement.importKind === 'type') continue;
      for (const one of list(statement.specifiers)) {
        if (one.importKind === 'type') continue;
        const name =
          one.type === 'ImportSpecifier'
            ? nameOf(one.imported)!
            : one.type === 'ImportDefaultSpecifier'
              ? 'default'
              : '*';
        const taken = { address: source(statement), name };
        imported.set(nameOf(one.local)!, taken);
        script.imports.push(taken);
      }
      continue;
    }
    const node = (
      /^Export(Named|Default)Declaration$/.test(statement.type)
        ? (statement.declaration ?? statement)
        : statement
    ) as Node;
    const name = node.type === 'FunctionDeclaration' ? nameOf(node.id) : undefined;
    if (name) declared.set(name, node);
    if (node.type === 'VariableDeclaration')
      for (const one of list(node.declarations)) {
        const id = nameOf(one.id);
        if (id && one.init) declared.set(id, one);
      }
  }
  walk(program, (node) => {
    const address =
      node.type === 'ImportExpression'
        ? (node.source as Node)
        : node.type === 'CallExpression' &&
            ((node.callee as Node).type === 'Import' || nameOf(node.callee) === 'require')
          ? (node.arguments as Node[])[0]
          : undefined;
    if (address?.type === 'StringLiteral')
      script.imports.push({ address: address.value as string, name: '*' });
  });

  const isComponent = (name: string): boolean =>
    /^\p{Lu}/u.test(name) && declared.has(name) && rendersIn(declared.get(name)!, declared);
  const add = (exported: string, local: string): void => {
    const from = imported.get(local);
    if (from) script.passes.push({ ...from, as: exported });
    else if (isComponent(local)) script.components.set(exported, local);
  };
  for (const statement of body) {
    if (statement.type === 'ExportAllDeclaration')
      script.passes.push({ address: source(statement), name: '*', as: '*' });
    else if (statement.type === 'ExportNamedDeclaration') {
      const declaration = statement.declaration as Node | null;
      if (declaration?.type === 'FunctionDeclaration') {
        const name = nameOf(declaration.id)!;
        add(name, name);
      }
      for (const one of list(declaration?.declarations)) {
        const name = nameOf(one.id);
        if (name) add(name, name);
      }
      for (const one of list(statement.specifiers)) {
        const exported = nameOf(one.exported)!;
        if (!statement.source) add(exported, nameOf(one.local)!);
        else {
          const name = one.type === 'ExportSpecifier' ? nameOf(one.local)! : '*';
          script.passes.push({ address: source(statement), name, as: exported });
        }
      }
    } else if (statement.type === 'ExportDefaultDeclaration') {
      const node = unwrapped(statement.declaration as Node);
      const name = nameOf(node.type === 'Identifier' ? node : node.id);
      if (name) add('default', name);
      else if (rendersIn(node, declared)) {
        // no name of its own: that of what it wraps, or the file's
        const wrapped = list(node.arguments)
          .map(nameOf)
          .find((one) => one && isComponent(one));
        script.components.set('default', wrapped ?? nameOfFile(file));
      }
    }
  }
  return script;
}

const nameOfFile = (file: string): string => {
  const stem = path.posix.basename(file).replace(/\..*$/, '');
  return stem === 'index' ? path.posix.basename(path.posix.dirname(file)) : stem;
};

/** Whether a declaration is a function that gives elements, or wraps one (`memo`, `forwardRef` and their like). */
function rendersIn(given: Node, declared: Map<string, Node>, seen: Set<Node> = new Set()): boolean {
  if (seen.has(given)) return false;
  seen.add(given);
  if (given.type === 'VariableDeclarator')
    return (
      namesElement((given.id as Node).typeAnnotation) ||
      rendersIn(given.init as Node, declared, seen)
    );
  const node = unwrapped(given);
  if (node.type === 'Identifier') {
    const to = declared.get(node.name as string);
    return !!to && rendersIn(to, declared, seen);
  }
  if (node.type === 'CallExpression')
    return (node.arguments as Node[]).some((one) => rendersIn(one, declared, seen));
  if (!/^(Function(Declaration|Expression)|ArrowFunctionExpression)$/.test(node.type)) return false;
  if (namesElement(node.returnType)) return true;
  let renders = false;
  walk(node.body as Node, (one) => {
    if (/^JSX(Element|Fragment)$/.test(one.type)) renders = true;
    else if (one.type === 'CallExpression' && nameOf(one.callee) === 'createElement')
      renders ||= nameOf((one.callee as Node).object) !== 'document';
  });
  return renders;
}

/** Whether a type says that something is a component, or that it gives an element. */
function namesElement(type: unknown): boolean {
  let names = false;
  if (type)
    walk(type as Node, (node) => {
      if (
        node.type === 'Identifier' &&
        /^(FC|VFC|FunctionComponent|ReactNode|ReactElement|Element)$/.test(node.name as string)
      )
        names = true;
    });
  return names;
}
