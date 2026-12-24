// Run every check of the design system once and say, per check, whether it passed.
//
//   npm run check:all [-- --fast] [-- --only ui|drawing|layout]
//   node scripts/check/run-all.ts [--fast] [--only ui|drawing|layout]
//
// --fast leaves out the 1600 x 900 and dark repeats and the full theme pass (about a minute and a
// half less). Full output of each check goes to _check_shots/logs/<name>.txt. Exit code 0 when all passed.
// The catalogue and the template viewer are served: the app is built once and one `vite preview` serves it to every
// check (served.ts, DESIGN_SYSTEM_URL); it stops when the run ends.
// One run at a time on a PC: a second one, from any worktree, says what it waits for and starts after it (turn.ts).
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { ROOT, SHOTS, SILENT } from './edge.ts';
import * as served from './served.ts';
import { HOLD, turn } from './turn.ts';

const CHECK = 'scripts/check';
const TPL = CHECK;
const LOGS = path.join(SHOTS, 'logs');
const NODE = [process.execPath];
const TEMPLATES = (
  'cover cover/wide bleed bleed/wide statement statement/wide picture-text picture-text/wide plan-key plan-key/wide picture-row picture-row/wide ' +
  'terms terms/wide schedule schedule/wide work-table work-table/wide roles roles/wide profile profile/wide closing closing/wide ' +
  'opener building map-tiles comparison comparison/wide phases phases/wide time-axis time-axis/wide contents big-number card-grid stage-card flow picture-wall'
).split(' ');

type Ok = (out: string) => boolean;
type System = 'ui' | 'drawing' | 'layout';

const lines = (out: string) =>
  out
    .trim()
    .split(/\r?\n/)
    .filter((l) => l.trim());

function lastOk(out: string): boolean {
  const last = lines(out).at(-1)?.trim();
  return last !== undefined && (last === 'OK' || /^(\d+) of \1 ok$/.test(last));
}

function tplOk(out: string): boolean {
  const rows = out.split(/\r?\n/).filter((l) => l.includes('| past the page'));
  return (
    rows.length > 0 &&
    out.includes('errors: []') &&
    rows.every((l) => l.includes('past the page 0') && l.includes('nothing'))
  );
}

const count = (s: string, part: string) => s.split(part).length - 1;

function plan(fast: boolean, only: System | undefined): [string, string[], Ok][] {
  const c: [string, string[], Ok][] = [];
  const add = (sys: System | null, name: string, cmd: string[], ok: Ok = lastOk) => {
    if (only === undefined || only === sys) c.push([name, cmd, ok]);
  };
  add(null, 'npm run check (types, tests, format, structure)', ['npm', 'run', 'check'], (o) =>
    o.includes('structure: 0 errors'),
  );
  add(null, 'look rules', [...NODE, `${CHECK}/lint-look.ts`]);
  for (const s of ['ui', 'drawing', 'layout'] as const) {
    add(s, `cells ${s} 1920`, [
      ...NODE,
      `${CHECK}/check.ts`,
      '--app',
      '--topic',
      `sys:${s}`,
      '--size',
      '1920x1080',
    ]);
    if (!fast)
      add(s, `cells ${s} 1600 dark`, [
        ...NODE,
        `${CHECK}/check.ts`,
        '--app',
        '--topic',
        `sys:${s}`,
        '--size',
        '1600x900',
        '--theme',
        'dark',
      ]);
  }
  add('ui', 'touch targets 390', [...NODE, `${CHECK}/touch-targets.ts`]);
  add('ui', 'touch targets 320', [...NODE, `${CHECK}/touch-targets.ts`, '--width', '320']);
  add(null, 'catalogue presses 1920', [...NODE, `${CHECK}/app-drive.ts`]);
  if (!fast)
    add(null, 'catalogue presses 1600 dark', [
      ...NODE,
      `${CHECK}/app-drive.ts`,
      '--size',
      '1600x900',
      '--theme',
      'dark',
    ]);
  add(null, 'open project presses', [...NODE, `${CHECK}/program-drive.ts`]);
  add(null, 'a real folder through the server', [...NODE, `${CHECK}/server-drive.ts`]);
  add(null, 'values from code keep the look', [...NODE, `${CHECK}/from-code-look.ts`]);
  add('ui', 'app frame sticky header 1440, 390', [...NODE, `${CHECK}/frame-sticky.ts`]);
  add('ui', 'single-column frame fits the window 1440, 390', [
    ...NODE,
    `${CHECK}/single-column-height.ts`,
  ]);
  add('ui', 'overlays: focus, top layer', [...NODE, `${CHECK}/overlays.ts`]);
  add('ui', 'split view banners, grouped list by keys', [...NODE, `${CHECK}/banner-list.ts`]);
  add('ui', 'typed fields 16px under touch', [...NODE, `${CHECK}/touch-fields.ts`]);
  add('drawing', 'drawing marks per property', [...NODE, `${CHECK}/draw-props-probe.ts`]);
  add('drawing', 'drawing preview fits', [...NODE, `${CHECK}/pv-fit-probe.ts`]);
  add(
    'drawing',
    'drawing preview scrolls',
    [...NODE, `${CHECK}/pv-scroll-probe.ts`],
    (o) =>
      count(o, '"leftOk":true') >= 2 && count(o, '"topOk":true') >= 2 && o.includes('errors: []'),
  );
  add(
    'layout',
    'templates 1920',
    [...NODE, `${TPL}/tpl-shot.ts`, '1920', '1080', ...TEMPLATES],
    tplOk,
  );
  if (!fast)
    add(
      'layout',
      'templates 1600',
      [...NODE, `${TPL}/tpl-shot.ts`, '1600', '900', ...TEMPLATES],
      tplOk,
    );
  add('layout', 'template viewer presses', [...NODE, `${TPL}/tpl-act.ts`], (o) =>
    o.includes('errors: []'),
  );
  add('layout', 'packed deck opens alone', [...NODE, 'scripts/pack/check-packed.ts']);
  add(null, 'sample theme, templates', [...NODE, `${CHECK}/theme-shot.ts`, 'sample', 'templates']);
  add(null, 'dark theme, templates', [...NODE, `${CHECK}/theme-shot.ts`, 'dark', 'templates']);
  if (!fast) add(null, 'sample theme, every topic', [...NODE, `${CHECK}/theme-shot.ts`, 'sample']);
  return c;
}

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

async function run(checks: [string, string[], Ok][], failed: string[]): Promise<void> {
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

const { values: a } = parseArgs({
  options: { fast: { type: 'boolean', default: false }, only: { type: 'string' } },
});
if (a.only !== undefined && !['ui', 'drawing', 'layout'].includes(a.only)) {
  console.log('--only: one of ui, drawing, layout');
  process.exit(2);
}
fs.mkdirSync(LOGS, { recursive: true });
const failed: string[] = [];
await turn(HOLD.all, 'check:all');
const t = Date.now();
const server = await served.start();
process.env[served.ENV] = server.url;
console.log(
  `ok   ${'build and serve the pages'.padEnd(32)} ${((Date.now() - t) / 1000).toFixed(0).padStart(5)}s  ${server.url}`,
);
try {
  await run(plan(a.fast, a.only as System | undefined), failed);
} finally {
  served.stop(server.proc);
}
const took = Math.round((Date.now() - t) / 1000);
console.log(`${Math.floor(took / 60)} min ${took % 60} s`);
console.log(!failed.length ? 'all passed' : `${failed.length} failed: ` + failed.join(', '));
process.exitCode = failed.length ? 1 : 0;
