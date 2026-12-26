import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { expect, onTestFinished } from 'vitest';
import type {
  OperationName,
  Operations,
  Preview,
  ProgramEvent,
  Written,
} from '../../contracts/operations.ts';
import { errorBody } from '../src/errors.ts';
import { startServer } from '../src/http.ts';
import { operations } from '../src/operations/index.ts';
import { runOperation } from '../src/operations/registry.ts';
import { createProgram, type Program } from '../src/program.ts';
import { BESIDE, INSTEAD, NOT_THERE, startOther, type OtherServer } from './other-server.ts';

/* Small projects in a temporary folder, each a git repository of its own and gone when its test ends. */

export type Files = Record<string, string | Buffer>;

export const WEB: Files = {
  'src/tokens/tokens.css': `/* the values */
:root {
  --color-accent: #d0664a; /* the one point colour */
  --color-focus: var(--color-accent);
  --color-veil: color-mix(in srgb, var(--color-focus) 20%, transparent);
  --space-8: 8px;
  --type-body-font-family: 'Noto Sans KR', sans-serif;
  --type-body-font-size: 16px;
  --size-control: 30px;
  --motion-fast: 120ms;
}
:root[data-theme='dark'],
:root[data-mode='dark'] {
  --color-accent: #e48a6c;
}
`,
  'src/components/button/Button.tsx': `import './Button.css';\nexport const Button = () => <button className="button" />;\n`,
  'src/components/button/Button.css': `/* not var(--color-veil) */\n.button { color: var(--color-focus); padding: var(--space-8); }\n`,
  'src/components/card/Card.tsx': `import { Button } from '../button/Button';\nexport const Card = () => <Button />;\n`,
  'src/pages/Home.tsx': `import { Card } from '@/components/card/Card';\nexport const Home = () => <Card />;\n`,
  'tsconfig.json': `{\n  // short names\n  "compilerOptions": { "paths": { "@/*": ["./src/*"] }, }\n}\n`,
  'package.json': `{ "dependencies": { "react": "19.0.0" } }\n`,
};

/** The first lines of the web template's tokens.css before a design system is set. */
export const PLACEHOLDER = `/* Design system: not set (docs/DESIGN.md). These are neutral placeholder values, not a look.
   A design system replaces this file and tokens.ts together; tokens.test.ts holds the two in step. */
:root {
  --color-text: #111111;
}
`;

export const git = (folder: string, ...args: string[]): string =>
  execFileSync(
    'git',
    ['-c', 'user.name=test', '-c', 'user.email=test@example.com', '-C', folder, ...args],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] },
  );

/** An empty folder that goes when the test ends. */
export function tempFolder(): string {
  const folder = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'design-system-')));
  onTestFinished(() => {
    try {
      fs.rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    } catch {
      /* held for a moment by another program (a virus scan): the system's temporary folder keeps it */
    }
  });
  return folder;
}

export function write(root: string, files: Files): void {
  for (const [file, content] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), content);
  }
}
export const read = (root: string, file: string): string =>
  fs.readFileSync(path.join(root, file), 'utf8');

/** A repository with these files, all committed on `main`. */
export function makeProject(files: Files): string {
  const root = path.join(tempFolder(), 'site');
  fs.mkdirSync(root);
  write(root, files);
  git(root, 'init', '-q', '-b', 'main');
  git(root, '-c', 'core.autocrlf=false', 'add', '-A');
  git(root, 'commit', '-q', '-m', 'start');
  return root;
}

/** A program with a settings folder of its own and a clock the test moves. */
export function makeProgram(): { program: Program; clock: { now: number }; folder: string } {
  const clock = { now: Date.UTC(2026, 0, 1) };
  const folder = tempFolder();
  return { program: createProgram(folder, () => clock.now), clock, folder };
}

/** The code a refusal carries. */
export async function codeOf(task: () => unknown): Promise<string> {
  try {
    await task();
  } catch (error) {
    return (error as { code?: string }).code ?? String(error);
  }
  return 'no error';
}

type Answer<N extends OperationName> = Awaited<ReturnType<Operations[N]>>;
type Ask = (name: OperationName, input: object) => Promise<unknown>;

/** What came of it, as the address sends it; ids and times are each server's own. */
const outcome = async (asked: Promise<unknown>): Promise<unknown> => {
  const said = await asked.catch((error: unknown) => ({ refused: errorBody(error) }));
  if (said === NOT_THERE) return said;
  return JSON.stringify(said ?? null)
    .replace(/\b[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}\b/g, '<id>')
    .replace(/\b\d{4}-\d\d-\d\dT[\d:.]+Z/g, '<time>');
};
/** Asks this code, and the server beside it whatever writes nothing: the two have to say the same. */
function asBeside(own: Ask, other: Ask): Ask {
  /** A preview's id in this code, and the other server's of the same one while it is not written. */
  const previews = new Map<string, string>();
  return async (name, input) => {
    const { preview } = input as { preview?: string };
    const { writes } = operations.find((one) => one.name === name)!;
    // only this code writes: the other server knows no write
    if (name === 'undo_write' || name === 'list_activity' || (writes && preview)) {
      previews.delete(preview ?? '');
      return own(name, input);
    }
    // the other first: it starts with this code's list of projects, which this code may now change
    const theirs = other(name, preview ? { ...input, preview: previews.get(preview) } : input);
    const twin = await outcome(theirs);
    const mine = own(name, input);
    const said = await outcome(mine);
    if (twin !== NOT_THERE && !(name === 'get_preview' && preview && !previews.has(preview))) {
      expect(JSON.parse(twin as string)).toEqual(JSON.parse(said as string));
      expect(twin).toBe(said);
      if (writes && !(said as string).startsWith('{"refused"'))
        previews.set(((await mine) as Preview).preview!, ((await theirs) as Preview).preview!);
    }
    return mine;
  };
}

/** A linked project and what a caller does with it. */
export const linked = (files: Files) => link(makeProject(files));
/** The same of a folder that is there. */
export function link(root: string) {
  const { program, clock, folder } = makeProgram();
  const { id } = program.projects.add('Site', root);
  // started at the first question: the test may have linked more and named its preset by then
  let started: Promise<OtherServer> | undefined;
  const other = (server: string): Promise<OtherServer> => {
    const settings = server === INSTEAD ? folder : tempFolder();
    if (settings !== folder && !started)
      fs.copyFileSync(path.join(folder, 'projects.json'), path.join(settings, 'projects.json'));
    return (started ??= startOther(path.resolve(server), settings, program.presets[0]!.root));
  };
  const asked =
    (server: string): Ask =>
    async (name, input) =>
      (await other(server)).ask(name, input);
  const own: Ask = (name, input) =>
    runOperation(
      operations.find((one) => one.name === name)!,
      { program, source: 'screen' },
      input,
    );
  const ask = INSTEAD ? asked(INSTEAD) : BESIDE ? asBeside(own, asked(BESIDE)) : own;
  const call = <N extends OperationName>(name: N, input: object = {}): Promise<Answer<N>> =>
    ask(name, input) as Promise<Answer<N>>;
  const listen = async (listener: (event: ProgramEvent) => void): Promise<() => void> =>
    INSTEAD ? (await other(INSTEAD)).listen(listener) : program.listen(listener);
  /** The address of the server the test is of. */
  const serve = async (): Promise<string> => {
    if (INSTEAD) return (await other(INSTEAD)).url;
    const { url, close } = await startServer(program, 0);
    onTestFinished(close);
    return url;
  };
  const read = <N extends OperationName>(name: N): Promise<Answer<N>> =>
    call(name, { project: id });
  const preview = (name: OperationName, input: object): Promise<Preview> =>
    call(name, { project: id, ...input, dry_run: true }) as Promise<unknown> as Promise<Preview>;
  /** Both steps of a write. */
  const commit = async (
    name: OperationName,
    input: object,
  ): Promise<Preview & { written: string[] }> => {
    const shown = await preview(name, input);
    const done = (await call(name, { project: id, ...input, preview: shown.preview })) as unknown;
    return { ...shown, written: (done as Written).files };
  };
  return { root, id, program, clock, call, listen, serve, read, preview, commit };
}
