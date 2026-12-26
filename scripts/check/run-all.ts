// Run every check of the design system once and say, per check, whether it passed.
//
//   npm run check:all [-- --fast] [-- --only ui|drawing|layout]
//   npm run check:all -- --changed [--list]
//   node scripts/check/run-all.ts [--fast] [--only ui|drawing|layout]
//
// --changed runs only the checks that cover what differs from origin/main, committed or not, by the table in plan.ts;
// with --list it only says which.
// --fast leaves out the 1600 x 900 and dark repeats and the full theme pass (about a minute and a
// half less). Full output of each check goes to _check_shots/logs/<name>.txt. Exit code 0 when all passed.
// The catalogue and the template viewer are served: the app is built once and one `vite preview` serves it to every
// check (served.ts, DESIGN_SYSTEM_URL); it stops when the run ends.
// One run at a time on a PC: a second one, from any worktree, says what it waits for and starts after it (turn.ts).
import { execFileSync, spawn, spawnSync, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { ROOT, SHOTS, SILENT } from './edge.ts';
import { choose, lines, NEXT, plan, type Check, type System } from './plan.ts';
import * as served from './served.ts';
import { HOLD, turn } from './turn.ts';

const LOGS = path.join(SHOTS, 'logs');

/** The longest one check may take; a check that hangs is stopped and fails, and the rest still run. */
const LONGEST = 10 * 60_000;

/** Ends a check and everything it started, and comes back when they are gone: asked for five seconds, then killed. At
    SIGTERM a check only asks its browser to close (Playwright), and waits without end for one that hangs.
    They are found by parent, however deep, since a browser leads a process group of its own; and kept with the time
    they started, since one whose parent is gone has another parent, and a number set free is given out again. */
function endAll(c: ChildProcess): void {
  const known = new Map<string, string>();
  const ended = c.exitCode !== null || c.signalCode !== null; // its number may be another's by now
  for (let i = 0; i < 40; i++) {
    const { stdout } = spawnSync('ps', ['-axo', 'pid=,ppid=,stat=,lstart='], { encoding: 'utf8' });
    const running = [...stdout.matchAll(/^ *(\d+) +(\d+) +([^Z\s]\S*) +(.+?) *$/gm)].map(
      ([, pid, parent, , since]) => ({ pid: pid!, parent, since: since! }),
    );
    const left = running.filter(
      (p) => known.get(p.pid) === p.since || (!ended && p.pid === String(c.pid)),
    );
    // the loop goes on over what it adds
    for (const one of left)
      left.push(...running.filter((p) => p.parent === one.pid && !left.includes(p)));
    if (!left.length) break;
    for (const { pid, since } of left) {
      known.set(pid, since);
      try {
        process.kill(Number(pid), i < 20 ? 'SIGTERM' : 'SIGKILL');
      } catch {
        // ended meanwhile
      }
    }
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 250); // it also runs while this process exits
  }
  // what got away before this may still hold them, and the check would not count as ended
  c.stdout?.destroy();
  c.stderr?.destroy();
}

/** A command to its end: what it printed, and whether it ended well. The rest of this process goes on meanwhile, so a
    run waiting for its turn is answered. */
function sh(cmd: string[]): Promise<{ out: string; status: number | null }> {
  const [exe, ...args] = cmd as [string, ...string[]];
  // npm is npm.cmd on Windows, which only a shell starts (given as one line: its words need no quoting)
  const c =
    exe === 'npm'
      ? spawn(cmd.join(' '), { cwd: ROOT, shell: true })
      : spawn(exe, args, { cwd: ROOT });
  const parts: Buffer[] = [];
  c.stdout.on('data', (d: Buffer) => parts.push(d));
  c.stderr.on('data', (d: Buffer) => parts.push(d));
  // with everything it started: npm's checks and a check's browser are children of their own
  const stop = () =>
    process.platform === 'win32'
      ? void spawnSync('taskkill', ['/pid', String(c.pid), '/T', '/F'])
      : endAll(c);
  process.on('exit', stop);
  const timer = setTimeout(() => {
    parts.push(Buffer.from(`\nstopped after ${LONGEST / 60_000} minutes`));
    stop();
  }, LONGEST);
  return new Promise((done) => {
    const end = (status: number | null, more = '') => {
      clearTimeout(timer);
      process.off('exit', stop);
      done({ out: Buffer.concat(parts).toString('utf8') + more, status });
    };
    c.on('error', (e) => end(null, String(e)));
    c.on('close', (status) => end(status));
  });
}

async function run(checks: Check[], failed: string[]): Promise<void> {
  for (const [name, cmd, ok] of checks) {
    const t = Date.now();
    const { out, status } = await sh(cmd);
    const log =
      name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '') + '.txt';
    fs.writeFileSync(path.join(LOGS, log), out, 'utf8');
    const good = status === 0 && ok(out);
    const tail = lines(out).at(-1)?.trim() ?? '';
    console.log(
      `${good ? 'ok  ' : 'FAIL'} ${name.padEnd(32)} ${((Date.now() - t) / 1000).toFixed(0).padStart(5)}s  ${tail.slice(0, 90)}`,
    );
    for (const l of lines(out)) if (l.includes(SILENT)) console.log(`     ${l.trim()}`);
    if (!good) failed.push(name);
  }
}

/** The checks to the end, one at a time, and what came of them; `of` ends the last line of a part of the plan. */
async function runAll(checks: Check[], of: string): Promise<void> {
  fs.mkdirSync(LOGS, { recursive: true });
  const failed: string[] = [];
  const pages = checks.length > 1; // `npm run check` alone opens no browser: it needs no turn and no pages
  if (pages) await turn(HOLD.all, 'check:all');
  const t = Date.now();
  const server = pages ? await served.start() : undefined;
  if (server) {
    process.env[served.ENV] = server.url;
    console.log(
      `ok   ${'build and serve the pages'.padEnd(32)} ${((Date.now() - t) / 1000).toFixed(0).padStart(5)}s  ${server.url}`,
    );
  }
  try {
    await run(checks, failed);
  } finally {
    if (server) served.stop(server.proc);
  }
  const took = Math.round((Date.now() - t) / 1000);
  console.log(`${Math.floor(took / 60)} min ${took % 60} s`);
  console.log(
    (!failed.length ? 'all passed' : `${failed.length} failed: ` + failed.join(', ')) +
      (of && `, ${checks.length}${of}`),
  );
  process.exitCode = failed.length ? 1 : 0;
}

/** Every file that differs from where this work left origin/main: committed, staged, unstaged or new. Git writes the
    paths with "/" on every system. */
function changedFiles(): string[] {
  const git = (...args: string[]) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' });
  const base = git('merge-base', 'origin/main', 'HEAD').trim();
  const names =
    git('diff', '--name-only', '--no-renames', '-z', base) +
    git('ls-files', '--others', '--exclude-standard', '-z');
  return names.split('\0').filter(Boolean);
}

/** The checks that cover the changed files; says which, for which file, and which of the full plan it leaves out. */
function changed(all: Check[]): Check[] {
  const files = changedFiles();
  const every = [...all, ...NEXT];
  const asked = choose(files, every);
  console.log(
    `${files.length} files changed since origin/main; runs ${asked.size} of ${every.length}:`,
  );
  for (const [name, [first, ...more]] of asked)
    console.log(
      `  ${name.padEnd(48)} ${first ?? 'always'}${more.length ? ` and ${more.length} more` : ''}`,
    );
  const left = all.filter(([name]) => !asked.has(name));
  if (left.length) {
    console.log('leaves out, since no changed file asks for them (they run before a release):');
    for (const [name] of left) console.log(`  ${name}`);
  }
  const full = files.filter((file) => all.every(([name]) => asked.get(name)?.includes(file)));
  if (full.length)
    console.log(
      `the full set, for ${full.join(', ')}: shared by every part, or in no row of COVERS (scripts/check/plan.ts)`,
    );
  return every.filter(([name]) => asked.has(name));
}

const { values: a } = parseArgs({
  options: {
    fast: { type: 'boolean', default: false },
    only: { type: 'string' },
    changed: { type: 'boolean', default: false },
    list: { type: 'boolean', default: false },
  },
});
if (a.only !== undefined && !['ui', 'drawing', 'layout'].includes(a.only)) {
  console.log('--only: one of ui, drawing, layout');
  process.exit(2);
}
if (a.changed ? a.fast || a.only !== undefined : a.list) {
  console.log('--changed goes without --fast and --only, and --list only with --changed');
  process.exit(2);
}
const all = plan(a.fast, a.only as System | undefined);
const checks = a.changed ? changed(all) : all;
if (!a.list) await runAll(checks, checks.length < all.length ? ` of ${all.length} checks` : '');
