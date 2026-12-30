import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { onTestFinished } from 'vitest';
import type {
  OperationName,
  Operations,
  Preview,
  ProgramEvent,
  Written,
} from '../../contracts/operations.ts';
import { startServer, type RunningServer } from './running-server.ts';

/* Small projects in a temporary folder, each a git repository of its own and gone when its test ends, and the program's
   server, as it is given out, that is asked about them (docs/rust-server.md). */

/** This repository: the preset, as it is in a checkout. */
export const ROOT = path.resolve(import.meta.dirname, '../..');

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
/** What only some tests need of the server. */
export interface Trial {
  /** The folder of its preset; without one, this repository. */
  preset?: string;
  /** Where Claude's and Codex's settings are looked for; without one, an empty folder. */
  home?: string;
}

/** A linked project and what a caller does with it. */
export const linked = (files: Files, trial?: Trial) => link(makeProject(files), trial);
/** The same of a folder that is there. */
export function link(root: string, trial: Trial = {}) {
  const settings = tempFolder();
  const id = 'site';
  const projects = [{ id, name: 'Site', root }];
  /** Links another folder without asking the server, which has not started yet. */
  const add = (id: string, root: string): void => void projects.push({ id, name: id, root });
  // started at the first question: the test may have linked more by then
  let started: Promise<RunningServer> | undefined;
  const start = (): Promise<RunningServer> => {
    if (!started) {
      write(settings, { 'projects.json': JSON.stringify({ version: 1, projects }) });
      started = startServer({
        DESIGN_SYSTEM_DATA: settings,
        DESIGN_SYSTEM_PRESET: trial.preset ?? ROOT,
        DESIGN_SYSTEM_HOME: trial.home ?? tempFolder(),
      });
    }
    return started;
  };
  const call = async <N extends OperationName>(name: N, input: object = {}): Promise<Answer<N>> =>
    (await start()).ask(name, input) as Promise<Answer<N>>;
  const listen = async (listener: (event: ProgramEvent) => void): Promise<() => void> =>
    (await start()).listen(listener);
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
  return { root, id, add, start, call, listen, read, preview, commit };
}
