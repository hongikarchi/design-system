// Holds what a server said to the types of contracts/operations.ts, for server-answers.ts: the compiler reads the
// answers as values of those types, and the forms the tools ask for as types of their own. A server in TypeScript is
// held to the contract by its own types; one in another language by this alone.
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { ROOT } from './edge.ts';
import { put } from './server-ask.ts';

/** An answer, and the type the contract gives it. */
export type Formed = [type: string, answer: unknown];

/** A list with one of each kind: what differs in its texts and numbers only is of the same form. */
function thin(value: unknown): unknown {
  if (!value || typeof value !== 'object') return value;
  if (!Array.isArray(value))
    return Object.fromEntries(Object.entries(value).map(([key, one]) => [key, thin(one)]));
  const kinds = new Map(value.map(thin).map((one) => [formOf(one), one]));
  return [...kinds.values()];
}
/** A word stays as it is: it may be one of a few the contract names. */
const formOf = (value: unknown): string =>
  JSON.stringify(value, (_, one: unknown) =>
    typeof one === 'number' || (typeof one === 'string' && !/^[a-z_]{1,24}$/.test(one))
      ? typeof one
      : one,
  );

interface Schema {
  type: string;
  enum?: string[];
  properties?: Record<string, Schema>;
  required?: string[];
  items?: Schema;
  additionalProperties?: false | Schema;
}
export interface Tool {
  name: string;
  inputSchema: Schema;
}
/** The type of what a tool takes. */
function typeOf(schema: Schema): string {
  if (schema.enum) return schema.enum.map((one) => JSON.stringify(one)).join(' | ');
  if (schema.type === 'integer') return 'number';
  if (schema.type === 'array') return `(${typeOf(schema.items!)})[]`;
  if (schema.type !== 'object') return schema.type;
  if (!schema.properties) return `Record<string, ${typeOf(schema.additionalProperties as Schema)}>`;
  const fields = Object.entries(schema.properties).map(
    ([key, one]) => `${key}${schema.required?.includes(key) ? '' : '?'}: ${typeOf(one)}`,
  );
  return `{ ${fields.join('; ')} }`;
}

const HEAD = `import type * as C from ${JSON.stringify(path.join(ROOT, 'contracts', 'operations.ts').replaceAll('\\', '/'))};
type Answer<N extends C.OperationName> = Awaited<ReturnType<C.Operations[N]>>;
/** An answer of the API that is none of an operation's. */
type Refused = C.ApiErrorBody & { status: number };
type Deep<T> = T extends object ? { [K in keyof T]: Deep<T[K]> } : T;
type Steps = 'dry_run' | 'preview';
type Input<N extends C.OperationName> = NonNullable<Parameters<C.Operations[N]>[0]>;
/** What the contract says goes in, without the two steps of a write: those are the same for each. */
type Given<N extends C.OperationName> = Parameters<C.Operations[N]> extends [] ? {} : C.Operations[N] extends C.Write<any> ? Omit<Input<N>, Steps> : Input<N>;
type Same<A, B> = (<T>() => T extends Deep<A> ? 1 : 2) extends <T>() => T extends Deep<B> ? 1 : 2 ? true : false;
`;

/** What the compiler has against them, a line for each. */
export function faultsOf(folder: string, answers: Formed[], tools: Tool[]): string[] {
  const seen = new Set<string>();
  const lines = answers.flatMap(([type, answer]) => {
    const one = thin(answer);
    const form = type + formOf(one);
    if (seen.has(form)) return [];
    seen.add(form);
    return [`export const a${seen.size}: ${type} = ${JSON.stringify(one)};`];
  });
  for (const { name, inputSchema } of tools) {
    const { dry_run, preview, ...rest } = inputSchema.properties!;
    const taken = dry_run ? { ...inputSchema, properties: rest } : inputSchema;
    lines.push(`export const ${name}: Same<Given<'${name}'>, ${typeOf(taken)}> = true;`);
  }
  put(folder, { 'answers.ts': HEAD + lines.join('\n') + '\n' });
  const { stdout } = spawnSync(
    process.execPath,
    [
      path.join(ROOT, 'node_modules', 'typescript', 'bin', 'tsc'),
      ...'--ignoreConfig --noEmit --strict --target es2023 --module nodenext --allowImportingTsExtensions'.split(
        ' ',
      ),
      ...['--types', '', '--pretty', 'false', path.join(folder, 'answers.ts')],
    ],
    { encoding: 'utf8', windowsHide: true },
  );
  return stdout.split(/\r?\n/).filter((line) => line.trim());
}
