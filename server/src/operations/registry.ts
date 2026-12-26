// `{ z }` would bring every language zod speaks into the packed program
import * as z from 'zod';
import type { Operations, OperationName, Source } from '../../../contracts/operations.ts';
import { refuse } from '../errors.ts';
import type { Program } from '../program.ts';
import { openProject, type OpenProject } from '../project/project-list.ts';
import type { Plan } from '../write/writes.ts';

/* What an operation is. One defined here and listed in index.ts is an API route and an MCP tool of the same name
   (http.ts and mcp.ts go through the list); nothing else has to be written for it. */

export interface Call {
  program: Program;
  source: Source;
}
export interface Operation {
  name: OperationName;
  /** What an agent reads: what it reads or changes, and what to call before it. */
  description: string;
  input: z.ZodObject;
  readOnly: boolean;
  /** Whether it writes into a project, in the two steps of write/writes.ts. */
  writes: boolean;
  run(call: Call, input: Record<string, unknown>): Promise<unknown>;
}

type Shape = z.ZodRawShape;
type Input<S extends Shape> = z.output<z.ZodObject<S>>;
type Answer<N extends OperationName> = Awaited<ReturnType<Operations[N]>>;

/** The input every operation on a project begins with. */
export const project = z.string().describe('The id of a linked project.');

/** What to call first, said the same way for every tool. */
const before = (shape: Shape): string =>
  ['project', 'preset']
    .filter((key) => key in shape)
    .map((key) => ` Call list_${key}s first for the id of \`${key}\`.`)
    .join('');

/** An operation that writes nothing into a project's root. `changesList` marks the two that change the program's own
    list of projects. */
export function defineOperation<N extends OperationName, S extends Shape>(operation: {
  name: N;
  description: string;
  input: S;
  changesList?: boolean;
  run(call: Call, input: Input<S>): Promise<Answer<N>> | Answer<N>;
}): Operation {
  const { name, description, input, changesList = false, run } = operation;
  return {
    name,
    description: description + before(input),
    input: z.strictObject(input),
    readOnly: !changesList,
    writes: false,
    run: async (call, given) => run(call, given as Input<S>),
  };
}

/** An operation that writes into a project's root. It only works out its change, from what is on disk: the two steps,
    the diff, the checks and the writing are the program's (write/writes.ts). `plan` refuses by throwing. */
export function defineWrite<N extends OperationName, S extends Shape>(operation: {
  name: N;
  description: string;
  /** Without `project`, `dry_run` and `preview`, which every write takes. */
  input: S;
  /** What it is asked to change, in a few words, for the activity. */
  subject(input: Input<S>): string;
  plan(project: OpenProject, input: Input<S>, call: Call): Plan | Promise<Plan>;
}): Operation {
  const { name, description, input, subject, plan } = operation;
  return {
    name,
    description:
      description +
      before({ project, ...input }) +
      ` Takes two calls: ${name} with \`dry_run: true\` gives the change and a \`preview\` id and writes nothing; show` +
      ' the change, and say what `left_out` says is missing from it (get_preview reads that), then call it again with the same input and that `preview` to write exactly that diff.',
    input: z.strictObject({
      project,
      ...input,
      dry_run: z.boolean().optional().describe('True: only show what would change.'),
      preview: z.string().optional().describe('The id the dry run gave: write that diff.'),
    }),
    readOnly: false,
    writes: true,
    async run(call, given) {
      const open = await openProject(call.program.projects, given.project as string);
      return call.program.writes.run({
        operation: name,
        project: open,
        input: given,
        subject: subject(given as Input<S>),
        source: call.source,
        plan: () => plan(open, given as Input<S>, call),
      });
    },
  };
}

/** Runs an operation on input from outside: the one way in for the API and for MCP. */
export const runOperation = (operation: Operation, call: Call, input: unknown): Promise<unknown> =>
  call.program.work.during(async () => {
    const read = operation.input.safeParse(input ?? {});
    if (!read.success) {
      const problems = read.error.issues.map(
        (issue) => `${issue.path.join('.') || operation.name}: ${issue.message}`,
      );
      throw refuse('invalid_input', `The input is not right. ${problems.join('; ')}.`, problems);
    }
    return operation.run(call, read.data);
  });
