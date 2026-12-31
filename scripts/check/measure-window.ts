// Measures the packed program as a person has it, so that two versions of its window can be compared (issue #778): the
// time from its start until its page can be used, the memory of each of its processes and the work of the processor
// with the page at rest, with the window closed, after the page was let go and, with --long, after ten minutes of
// going through the catalogue and 화면 비교 (#576), and the sizes of what is downloaded and unpacked.
//
//   node scripts/check/measure-window.ts v0.30.0            a release, downloaded; about two minutes, three on a Mac
//   node scripts/check/measure-window.ts <folder>           the built files, or an unpacked or installed program
//   node scripts/check/measure-window.ts v0.30.0 --long     also the ten minutes and what stays after them; about 22
//
// It works on an unpacked copy with a data folder, a port and projects of its own; the person's program is not touched.
// A window comes up several times: leave it alone. It passes nothing and fails nothing: it prints tables.
//
// How it is taken:
// - The copy's page has one script more, `PROBE` below. It says when the page's head is there and drawn, through a
//   preview of a value in a project made for it (the page may speak to nobody but its own server). So no debugger is
//   attached, which would change the figures. The time counts from the start of the window's process: Windows'
//   small launcher before it is not in it.
// - Windows: private working set (the RAM only this process uses) and commit (what it has reserved), from the system's
//   counters. The processes are the window's and all that come from it.
// - macOS: the physical footprint, as Activity Monitor shows it. WebKit's processes belong to the system and not to the
//   program, so those that were not there before the start are counted: open no other window while it runs.
// - Other programs that draw with WebView2 share its files in memory, so their number is said.
// - The figures of a PC that is busy (over 30 %) are marked.
import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { CodeValue, OperationName, Preview, Project } from '../../contracts/operations.ts';
import { REPOSITORY } from '../program/appcast.ts';
import { freePort } from './served.ts';
import { HOLD, turn } from './turn.ts';

const MAC = process.platform === 'darwin';
const LONG = process.argv.includes('--long');
const given = process.argv.slice(2).find((one) => !one.startsWith('--'));
if (!given) throw new Error('name a release (v0.30.0) or a folder');
const MINUTE = 60_000;
/** Starts after the first one. */
const STARTS = 4;
const TOUR = 10 * MINUTE;
/** How long the window stays closed before it is measured. The browser takes back memory in the minutes after, and
    the window lets it rest again at four and a half (issue #610): after the long part it is waited for. */
const CLOSED = LONG ? 6 * MINUTE : 15_000;
/** Seconds after which a closed window lets its page go; 30 minutes for a person. */
const LET_GO = LONG ? 400 : 30;
const BUSY = 30;

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
async function until<T>(what: () => T | Promise<T>, ms: number): Promise<T | undefined> {
  for (const end = Date.now() + ms; Date.now() < end; await wait(100)) {
    const is = await what();
    if (is) return is;
  }
  return undefined;
}
const run = (command: string, ...args: string[]): string =>
  execFileSync(command, args, {
    encoding: 'utf8',
    windowsHide: true,
    maxBuffer: 64 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();
const powershell = (script: string): string =>
  run('powershell', '-NoProfile', '-NonInteractive', '-Command', script);
const mb = (bytes: number): string => (bytes / 1024 / 1024).toFixed(1);
const table = (head: string[], rows: (string | number)[][]): void =>
  console.log(
    ['', head, head.map(() => '---'), ...rows]
      .map((row) => (row ? `| ${(row as string[]).join(' | ')} |` : ''))
      .join('\n'),
  );

/** The page's side; it runs in the copy's page and nowhere else. */
const PROBE = `{
  const pause = (ms) => new Promise((done) => setTimeout(done, ms));
  const drawn = () =>
    new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  const one = (at) => document.querySelector(at);
  const plan = async () => await (await fetch('/measure.json')).json();

  const tell = async (values) => {
    const changes = Object.entries(values).map(([name, value]) => ({
      name: '--probe-' + name,
      value: value + 'px',
    }));
    await fetch('/api/v1/update_value', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ project: (await plan()).project, changes, dry_run: true }),
    });
  };
  /** Presses what at() finds when it is there; what is not there in ten seconds is counted. */
  let missed = 0;
  const press = async (at) => {
    for (let i = 0; i < 100; i++) {
      const el = at();
      if (el) {
        el.click();
        await pause(400);
        return el;
      }
      await pause(100);
    }
    missed += 1;
    return null;
  };
  const named = (text) => () =>
    [...document.querySelectorAll('button')].find(
      (el) => el.textContent?.trim() === text && el.checkVisibility(),
    );
  const tour = async (ms, site) => {
    const end = Date.now() + ms;
    let rounds = 0;
    await press(() => one('#projMenu > button'));
    await press(() => one('#projMenu [data-value="' + site + '"]'));
    for (; Date.now() < end; rounds++) {
      // 화면 비교 of the write, each of its pages, and closed again
      for (let i = 0; i < 2; i++) {
        await press(() => one('[data-screen-go="activity"]'));
        await press(() =>
          [...document.querySelectorAll('.screen tbody tr')]
            .find((row) => row.textContent?.includes('코드에서 찾은 값 저장'))
            ?.querySelector('button'),
        );
        await press(named('화면 비교'));
        await press(() => one('.insp--screen .ui-list__row'));
        for (const el of document.querySelectorAll('.insp--screen .ui-list__row')) {
          el.click();
          await pause(700);
        }
        await press(named('마치기'));
      }
      // every topic of the catalogue, from its top to its foot
      await press(() => one('.rail__b[data-pane-go="tree"]'));
      const topics = [...document.querySelectorAll('.tree__row[data-topic]')];
      if (!topics.length) missed += 1;
      for (const name of new Set(topics.map((el) => el.dataset.topic))) {
        if (Date.now() > end) break;
        one('.tree__row[data-topic="' + name + '"]')?.click();
        await pause(300);
        const last = one('#sheet')?.lastElementChild;
        last?.scrollIntoView({ block: 'end' });
        await pause(300);
      }
      // a value changed and put back
      await press(() => one('.tree__row[data-topic="values"]'));
      const field = one('#values .trow[data-type="color"] .trow__v:not(:disabled)');
      if (!field) missed += 1;
      else {
        const was = field.value;
        for (const value of ['#3366cc', '#cc6633', was]) {
          field.value = value;
          field.dispatchEvent(new Event('input', { bubbles: true }));
          await pause(500);
        }
      }
    }
    await tell({ tour: Date.now(), rounds, missed });
  };
  void (async () => {
    while (!one('#projHead *')) await pause(10);
    await drawn();
    await tell({ load: Date.now() });
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) void drawn().then(() => tell({ shown: Date.now() }));
    });
    // only the long run waits for its tour: a page at rest has no timer of the probe's
    let now = await plan();
    if (now.tour === undefined) return;
    for (; !now.tour; now = await plan()) await pause(1000);
    await tour(now.tour, now.site);
  })();
}
`;

// ---------- the copy, and what is downloaded ----------

const temp = fs.realpathSync.native(
  fs.mkdtempSync(path.join(os.tmpdir(), 'design-system-measure-')),
);
const data = path.join(temp, 'settings');
const nothing = path.join(temp, 'updates');
const unpacked = path.join(temp, 'program');
for (const folder of [data, nothing, unpacked]) fs.mkdirSync(folder);
const MAC_ID = 'com.hongikarchi.design-system.measure';
const FILES = MAC
  ? [
      ['disk image', 'DesignSystem.dmg'],
      ['zip, also the update', 'DesignSystem-mac.zip'],
    ]
  : [
      ['installer', 'DesignSystem.App-win-Setup.exe'],
      ['portable zip', 'DesignSystem.App-win-Portable.zip'],
      ['update, whole', 'DesignSystem.App-*-full.nupkg'],
      ['update, only what changed', 'DesignSystem.App-*-delta.nupkg'],
    ];
const PACK = MAC ? 'DesignSystem-mac.zip' : 'DesignSystem.App-win-Portable.zip';

/** Unpacks what was given into the copy, and gives the sizes of the files that are given out. */
async function take(from: string): Promise<[string, string][]> {
  const sizes: [string, string][] = [];
  const release = /^v\d+\.\d+\.\d+$/.test(from);
  let pack = path.join(temp, PACK);
  if (release) {
    const at = `${REPOSITORY}/releases/download/${from}/`;
    for (const [what, name] of FILES) {
      const answer = await fetch(at + name!.replace('*', from.slice(1)), { method: 'HEAD' });
      sizes.push([what!, answer.ok ? mb(Number(answer.headers.get('content-length'))) : 'none']);
    }
    const answer = await fetch(at + PACK);
    if (!answer.ok) throw new Error(`${PACK} of ${from}: ${answer.status}`);
    fs.writeFileSync(pack, Buffer.from(await answer.arrayBuffer()));
  } else {
    const there = fs.readdirSync(from);
    for (const [what, name] of FILES) {
      const [start, end] = name!.split('*');
      const file = there.find((one) => one.startsWith(start!) && one.endsWith(end ?? ''));
      if (file) sizes.push([what!, mb(fs.statSync(path.join(from, file)).size)]);
    }
    pack = path.join(from, PACK);
  }
  if (fs.existsSync(pack)) {
    if (MAC) run('ditto', '-x', '-k', pack, unpacked);
    // Windows' own: another tar on the way reads no zip
    else
      run(path.join(process.env.SystemRoot!, 'System32', 'tar.exe'), '-xf', pack, '-C', unpacked);
  } else if (MAC) run('ditto', from, path.join(unpacked, path.basename(from)));
  else {
    fs.cpSync(from, unpacked, { recursive: true });
    // without it an update would write into Windows' list of apps (issue #602)
    fs.writeFileSync(path.join(unpacked, '.portable'), '');
  }
  return sizes;
}
const files = (folder: string): string[] =>
  fs
    .readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((one) => one.isFile())
    .map((one) => path.join(one.parentPath, one.name));
const sizeOf = (list: string[]): number =>
  list.reduce((sum, one) => sum + fs.statSync(one).size, 0);

// ---------- the processes ----------

interface One {
  pid: number;
  kind: string;
  /** Bytes: private working set, or the footprint on a Mac. */
  memory: number;
  commit: number;
  /** Seconds of the processor since it began. */
  cpu: number;
}
let program: ChildProcess;
/** WebKit's processes of other programs, on a Mac. */
let others = new Set<number>();
const webkit = (): { pid: number; name: string }[] =>
  run('ps', '-axo', 'pid=,comm=')
    .split('\n')
    .map((line) => /^\s*(\d+)\s+(.*)$/.exec(line)!)
    .filter((line) => line[2]!.includes('com.apple.WebKit.'))
    .map((line) => ({ pid: Number(line[1]), name: line[2]!.split('com.apple.WebKit.').pop()! }));

function look(): One[] {
  if (MAC) {
    const kinds = new Map<number, string>([[program.pid!, 'window']]);
    for (const { pid, name } of webkit())
      if (!others.has(pid))
        kinds.set(
          pid,
          name.startsWith('WebContent')
            ? 'page'
            : name.startsWith('GPU')
              ? 'graphics'
              : 'other web',
        );
    const times = new Map<number, number>();
    for (const line of run('ps', '-axo', 'pid=,ppid=,time=').split('\n')) {
      const [pid, parent, time] = line.trim().split(/\s+/);
      if (Number(parent) === program.pid) kinds.set(Number(pid), 'server');
      times.set(
        Number(pid),
        time!.split(/[:-]/).reduce((sum, part) => sum * 60 + Number(part), 0),
      );
    }
    const units: Record<string, number> = { B: 1, K: 1024, M: 1024 ** 2, G: 1024 ** 3 };
    return run('top', '-l', '1', '-stats', 'pid,mem')
      .split('\n')
      .map((line) => /^(\d+)\*?\s+(\d+)([BKMG])/.exec(line))
      .filter((line) => line && kinds.has(Number(line[1])))
      .map((line) => {
        const pid = Number(line![1]);
        const memory = Number(line![2]) * units[line![3]!]!;
        return { pid, kind: kinds.get(pid)!, memory, commit: 0, cpu: times.get(pid) ?? 0 };
      });
  }
  const rows = JSON.parse(
    powershell(`
      $all = Get-CimInstance Win32_Process -Property ProcessId, ParentProcessId, Name, CommandLine, KernelModeTime, UserModeTime
      $mine = @{ ${program.pid} = $true }
      do { $n = $mine.Count; foreach ($p in $all) { if ($mine[[int]$p.ParentProcessId] -and $p.ProcessId -ne $PID) { $mine[[int]$p.ProcessId] = $true } } } while ($mine.Count -gt $n)
      $uses = @{}; Get-CimInstance Win32_PerfRawData_PerfProc_Process -Property IDProcess, WorkingSetPrivate, PrivateBytes | ForEach-Object { $uses[[int]$_.IDProcess] = $_ }
      ConvertTo-Json -Compress @($all | Where-Object { $mine[[int]$_.ProcessId] -and $uses[[int]$_.ProcessId] } | ForEach-Object {
        $u = $uses[[int]$_.ProcessId]
        [pscustomobject]@{ pid = $_.ProcessId; name = $_.Name; line = $_.CommandLine; memory = $u.WorkingSetPrivate; commit = $u.PrivateBytes; cpu = ($_.KernelModeTime + $_.UserModeTime) / 1e7 } })`),
  ) as { pid: number; name: string; line: string; memory: number; commit: number; cpu: number }[];
  return rows.map(({ pid, name, line, memory, commit, cpu }) => {
    const type = /--type=([\w-]+)/.exec(line ?? '')?.[1];
    const kind =
      pid === program.pid
        ? 'window'
        : /server/i.test(name)
          ? 'server'
          : !/msedgewebview2/i.test(name)
            ? 'other'
            : !type
              ? 'browser'
              : type === 'renderer'
                ? 'page'
                : type === 'gpu-process'
                  ? 'graphics'
                  : 'other web';
    return { pid, kind, memory: Number(memory), commit: Number(commit), cpu };
  });
}

const KINDS = ['window', 'server', 'browser', 'page', 'graphics', 'other web', 'other'];
const figures: (string | number)[][] = [];
const cores = () =>
  os.cpus().reduce(
    (sum, { times }) => ({
      idle: sum.idle + times.idle,
      all: sum.all + times.user + times.nice + times.sys + times.idle + times.irq,
    }),
    { idle: 0, all: 0 },
  );
/** How busy the whole PC is while `what` goes on, in percent. */
async function during<T>(what: () => Promise<T>): Promise<[T, string]> {
  const from = cores();
  const got = await what();
  const to = cores();
  const busy = Math.round(100 * (1 - (to.idle - from.idle) / (to.all - from.all)));
  return [got, `${busy} %${busy > BUSY ? ' (busy)' : ''}`];
}
/** Three looks over ten seconds, the middle one of each kind, and the processor's work between the first and the last. */
async function measure(state: string): Promise<void> {
  const [looks, busy] = await during(async () => {
    const all: { at: number; ones: One[] }[] = [];
    for (let i = 0; i < 3; i++) {
      if (i) await wait(5000);
      all.push({ at: Date.now(), ones: look() });
    }
    return all;
  });
  const middle = (of: (one: One) => number, kind?: string): number =>
    looks
      .map(({ ones }) =>
        ones.filter((one) => !kind || one.kind === kind).reduce((sum, one) => sum + of(one), 0),
      )
      .sort((a, b) => a - b)[1]!;
  const [first, , last] = looks as [(typeof looks)[0], unknown, (typeof looks)[0]];
  const began = new Map(first.ones.map((one) => [one.pid, one.cpu]));
  const work = last.ones.reduce((sum, one) => sum + one.cpu - (began.get(one.pid) ?? one.cpu), 0);
  const cpu = ((100 * work * 1000) / (last.at - first.at)).toFixed(1);
  const cell = (kind?: string) => {
    if (kind && !last.ones.some((one) => one.kind === kind)) return '·';
    const memory = mb(middle((one) => one.memory, kind));
    return MAC ? memory : `${memory} / ${mb(middle((one) => one.commit, kind))}`;
  };
  figures.push([state, ...KINDS.map(cell), cell(), last.ones.length, `${cpu} %`, busy]);
  console.log(`${state}: ${cell()}`);
}

// ---------- the program, as a person drives it ----------

const port = await freePort();
const ask = async <T>(name: OperationName, input: object): Promise<T> => {
  const answer = await fetch(`http://127.0.0.1:${port}/api/v1/${name}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', connection: 'close' },
    body: JSON.stringify(input),
  });
  if (!answer.ok) throw new Error(`${name}: ${await answer.text()}`);
  return (await answer.json()) as T;
};
/** What the probe told since `since`. */
const told = (name: string, since: number, ms: number): Promise<Map<string, number> | undefined> =>
  until(async () => {
    const list = await ask<{ operation: string }[]>('list_activity', { project: ids.probe }).catch(
      () => [],
    );
    for (const entry of list) {
      const all = [...JSON.stringify(entry).matchAll(/\+?\s*--probe-(\w+): (\d+)px/g)]
        .map((one) => [one[1]!, Number(one[2])] as const)
        .filter(([, value]) => value > 0);
      const at = all.find(([key, value]) => key === name && value >= since);
      if (at) return new Map([...all, at]);
    }
    return undefined;
  }, ms);
const ids = { probe: '', site: '' };
let exe = '';
let app = '';
const env = {
  ...process.env,
  DESIGN_SYSTEM_PORT: String(port),
  DESIGN_SYSTEM_DATA: data,
  DESIGN_SYSTEM_UPDATES: nothing,
  DESIGN_SYSTEM_ENGINE_OFF: String(LET_GO),
};
async function start(): Promise<number> {
  if (MAC) others = new Set(webkit().map((one) => one.pid));
  const from = Date.now();
  program = spawn(exe, [], { env, stdio: 'ignore' });
  const at = await told('load', from, 90_000);
  if (!at) throw new Error('the page did not come within 90 seconds');
  return at.get('load')! - from;
}
/** The window's cross, or ⌘W; false where no key may be pressed. */
function close(): boolean {
  if (!MAC) {
    powershell(`
      Add-Type -Namespace Win -Name Close -MemberDefinition '[DllImport("user32.dll")] public static extern bool PostMessage(IntPtr w, int m, IntPtr a, IntPtr b);'
      [void][Win.Close]::PostMessage((Get-Process -Id ${program.pid}).MainWindowHandle, 0x0112, [IntPtr]0xF060, [IntPtr]::Zero)`);
    return true;
  }
  const own = `(first process whose unix id is ${program.pid})`;
  try {
    run(
      'osascript',
      ...['-e', `tell application "System Events" to set frontmost of ${own} to true`],
      ...['-e', 'delay 1'],
      ...['-e', 'tell application "System Events" to keystroke "w" using command down'],
    );
    return true;
  } catch {
    return false;
  }
}
/** Opens the window of the running copy, as a second start or a press in the Dock does. */
async function reopen(): Promise<number | undefined> {
  const from = Date.now();
  if (MAC) run('open', app);
  else spawn(exe, [], { env, stdio: 'ignore' });
  const at = await until(
    async () => (await told('shown', from, 50)) ?? (await told('load', from, 50)),
    60_000,
  );
  return at && Math.max(at.get('shown') ?? 0, at.get('load') ?? 0) - from;
}
const gone = () => program.exitCode !== null || program.signalCode !== null;
async function quit(): Promise<void> {
  if (gone()) return;
  if (MAC) program.kill('SIGTERM');
  else spawn(exe, ['--quit'], { env, stdio: 'ignore' });
  if (await until(gone, 30_000)) return;
  program.kill('SIGKILL'); // its server ends with it
  await until(gone, 10_000);
}

// ---------- made-up projects ----------

function project(name: string, all: Record<string, string>): string {
  const root = path.join(temp, 'projects', name);
  for (const [file, text] of Object.entries(all)) {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), text);
  }
  const git = (...args: string[]) =>
    run('git', '-c', 'user.name=check', '-c', 'user.email=check@example.com', '-C', root, ...args);
  git('init', '-q', '-b', 'main');
  git('add', '-A');
  git('commit', '-q', '-m', 'start');
  return root;
}
const htmlOf = (name: string, i: number): string => `<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><title>${name}</title><link rel="stylesheet" href="css/site.css">
<style>.lead { color: ${['#666666', '#676767'][i % 2]}; font-size: ${17 + (i % 2)}px; }</style></head>
<body><nav class="top"><b>전시장</b></nav><h1>${name}</h1><p class="lead">시험용 화면입니다.</p>
<div class="cards">${Array.from({ length: 150 }, (_, n) => `<div class="card"><svg viewBox="0 0 40 20"><rect width="40" height="20" fill="hsl(${n * 7} 60% 60%)"/></svg><b>작품 ${n + 1}</b><p>설명 ${n + 1}</p></div>`).join('')}</div></body></html>
`;
const siteCss = `body { margin: 0; font-size: 16px; color: #1a1a1a; background: #ffffff; }
.top { padding: 16px 48px; border-bottom: 1px solid #e2e2de; }
.cards { display: grid; grid-template-columns: repeat(4, 1fr); gap: 24px; padding: 48px; }
.card { border: 1px solid #e2e2de; padding: 16px; background: #f5f5f3; }
.card p { margin: 0; font-size: 14px; color: #666666; }
`;
const PAGES = ['index', 'list', 'visit', 'shop', 'news', 'about'];

/** Links the projects with the copy's server alone, so that every start finds them. */
async function link(server: string): Promise<string> {
  const probed = project('probe', {
    'src/tokens/tokens.css': `:root {\n${['load', 'shown', 'tour', 'rounds', 'missed'].map((one) => `  --probe-${one}: 0px;\n`).join('')}}\n`,
  });
  const site = project('site', {
    'css/site.css': siteCss,
    ...Object.fromEntries(PAGES.map((name, i) => [`${name}.html`, htmlOf(name, i)])),
  });
  const alone = spawn(server, ['--with-parent'], {
    env,
    stdio: ['pipe', 'pipe', 'inherit'],
    windowsHide: true,
  });
  const ended = new Promise((done) => alone.once('exit', done));
  await new Promise((done) => alone.stdout.once('data', done));
  ids.probe = (await ask<Project>('create_project', { path: probed })).id;
  ids.site = (await ask<Project>('create_project', { path: site })).id;
  alone.stdin.end();
  await ended;
  return site;
}

// ---------- the run ----------

const free = os.freemem();
// macOS counts what it keeps ready for programs as used
if (!MAC && free < 4 * 1024 ** 3) throw new Error(`only ${mb(free)} MB are free: 4 GB are needed`);
await turn(LONG ? HOLD.all : HOLD.one);
try {
  const release = /^v\d/.test(given);
  const sizes = await take(release ? given : path.resolve(given));
  const all = files(unpacked);
  const ends = (end: RegExp) => all.find((one) => end.test(one));
  exe = ends(MAC ? /Contents\/MacOS\/DesignSystem$/ : /\\DesignSystem\.exe$/) ?? '';
  const server = ends(/[\\/]design-system-server(\.exe)?$/);
  const index = ends(/[\\/]page[\\/]index\.html$/);
  if (!exe || !server || !index) throw new Error(`no program in ${given}`);
  app = path.resolve(exe, '../../..');
  const brought = [server, ...all.filter((one) => /[\\/](page|preset)[\\/]/.test(one))];
  const total = sizeOf(all);
  sizes.push(['unpacked', mb(total)]);
  sizes.push([
    'unpacked, without the server, the page and the preset',
    mb(total - sizeOf(brought)),
  ]);

  // the probe goes into the copy
  const page = path.dirname(index);
  const plan = (tour?: number) =>
    fs.writeFileSync(
      path.join(page, 'measure.json'),
      JSON.stringify({ project: ids.probe, site: ids.site, tour }),
    );
  fs.writeFileSync(path.join(page, 'measure.js'), PROBE);
  fs.writeFileSync(
    index,
    fs
      .readFileSync(index, 'utf8')
      .replace('</head>', '<script type="module" src="/measure.js"></script></head>'),
  );
  // nothing of its own to say or to start with the system
  fs.writeFileSync(
    path.join(data, 'desktop.json'),
    JSON.stringify({ Autostart: false, TrayHintShown: true }),
  );
  const site = await link(server);
  plan();
  if (MAC) {
    const plist = path.join(app, 'Contents', 'Info.plist');
    // another program than the person's, which does not look for updates
    run('plutil', '-replace', 'CFBundleIdentifier', '-string', MAC_ID, plist);
    run('plutil', '-replace', 'SUEnableAutomaticChecks', '-bool', 'NO', plist);
    run('codesign', '--force', '--deep', '--sign', '-', app);
  }

  const times: number[] = [];
  const [, startsBusy] = await during(async () => {
    for (let i = 0; i <= STARTS; i++) {
      if (i) {
        await wait(2000);
        await quit();
        await wait(1000);
      }
      // the last start stays, and in the long run it waits for its tour
      if (i === STARTS && LONG) plan(0);
      times.push(await start());
      console.log(`start ${i + 1}: ${times[i]} ms`);
    }
  });
  await wait(15_000);
  await measure('open, at rest');
  const notOwn = MAC
    ? webkit()
        .filter((one) => others.has(one.pid))
        .map((one) => one.name)
    : [];

  let peak = '';
  if (LONG) {
    const { values } = await ask<{ values: CodeValue[] }>('list_code_values', {
      project: ids.site,
    });
    const input = {
      project: ids.site,
      values: values
        .filter((one) => !one.in_script)
        .map(({ kind, value, name }) => ({ kind, value, name, group: kind })),
    };
    const { preview } = await ask<Preview>('create_values_from_code', { ...input, dry_run: true });
    await ask('create_values_from_code', { ...input, preview });
    const from = Date.now();
    plan(TOUR);
    let most = 0;
    let touched = 0;
    const [done, busy] = await during(async () => {
      for (;;) {
        const over = await told('tour', from, 20_000);
        if (over) return over;
        if (Date.now() - from > TOUR + 3 * MINUTE) throw new Error('the tour did not end');
        // the project changes beside it, as an editor changes it
        fs.appendFileSync(path.join(site, 'css', 'site.css'), `/* ${++touched} */\n`);
        most = Math.max(
          most,
          look()
            .filter((one) => one.kind === 'page')
            .reduce((sum, one) => sum + one.memory, 0),
        );
      }
    });
    peak = `the tour: ${done.get('rounds')} rounds, ${done.get('missed') ?? 0} presses found nothing, the project changed ${touched} times, the page at most ${mb(most)} MB, the PC ${busy}`;
    await wait(45_000); // the browser gives back what a comparison took
    await measure('after ten minutes of use');
  }

  const back: [string, string][] = [];
  if (close()) {
    const closed = Date.now();
    await wait(CLOSED);
    await measure(`closed for ${Math.round((Date.now() - closed) / 1000)} s`);
    // the window looks at intervals of its own
    const kinds = () => look().some((one) => one.kind === 'page');
    let off = false;
    while (!off && Date.now() - closed < LET_GO * 2000 + 15_000) {
      await wait(1000);
      off = !kinds();
    }
    if (off) {
      await wait(5000);
      await measure('closed, the page let go');
    } else figures.push(['closed, the page let go', 'it is not let go here']);
    const took = await reopen();
    back.push([off ? 'opened again, the page let go before' : 'opened again', `${took} ms`]);
    if (off) {
      await wait(5000);
      close();
      await wait(4000);
      back.push(['opened again, the page still there', `${await reopen()} ms`]);
    }
  } else console.log('NOT MEASURED: the closed window, no key may be pressed here');
  await quit();

  const [first, ...rest] = times;
  rest.sort((a, b) => a - b);
  console.log(`\n# ${release ? given : 'the built program'}, ${MAC ? 'macOS' : 'Windows'}`);
  const virtual = process.env.GITHUB_ACTIONS ? ', a virtual machine of GitHub' : '';
  console.log(
    `${os.cpus()[0]!.model.trim()}, ${os.cpus().length} threads, ${Math.round(os.totalmem() / 1024 ** 3)} GB${virtual}; ${MAC ? `macOS ${run('sw_vers', '-productVersion')}` : `${os.version()} ${os.release()}`}`,
  );
  if (!MAC) {
    const [web, scale, count] = JSON.parse(
      powershell(`
        $all = @(Get-CimInstance Win32_Process -Filter "Name='msedgewebview2.exe'" | Where-Object { $_.CommandLine -notmatch '--type=' })
        $at = Get-ChildItem "\${env:ProgramFiles(x86)}\\Microsoft\\EdgeWebView\\Application" -EA SilentlyContinue | Where-Object { $_.Name -match '^\\d' } | Sort-Object { [version]$_.Name } | Select-Object -Last 1
        ConvertTo-Json -Compress @([string]$at.Name, [int](Get-ItemProperty 'HKCU:\\Control Panel\\Desktop\\WindowMetrics' -EA SilentlyContinue).AppliedDPI, $all.Count)`),
    ) as [string, number, number];
    console.log(
      `WebView2 ${web}, screen scale ${Math.round((scale || 96) / 0.96)} %, other programs that use WebView2 now: ${count}`,
    );
    console.log(`free memory at the start: ${(free / 1024 ** 3).toFixed(1)} GB`);
  } else {
    console.log(`WebKit's processes that are not the program's: ${notOwn.join(', ') || 'none'}`);
    // the window asks it for the person's PATH before it starts the server (ServerProcess.swift)
    const from = Date.now();
    run(process.env.SHELL || '/bin/zsh', '-ilc', 'true');
    console.log(`the login shell alone takes ${Date.now() - from} ms of each start`);
  }
  table(
    ['from the start until the page can be used', 'ms'],
    [
      ['the first start, with new settings', first!],
      [
        `${STARTS} more: the middle (least to most)`,
        `${Math.round((rest[1]! + rest[2]!) / 2)} (${rest[0]} to ${rest.at(-1)})`,
      ],
      ...back,
      ['the PC while it started', startsBusy],
    ],
  );
  console.log(`\nMemory in MB: ${MAC ? 'footprint' : 'private working set / commit'}`);
  table(
    ['state', ...KINDS, 'together', 'processes', 'processor (100 % is one core)', 'the PC'],
    figures,
  );
  if (peak) console.log('\n' + peak);
  table(['size', 'MB'], sizes);
} finally {
  if (program!) await quit();
  if (MAC) {
    const library = path.join(os.homedir(), 'Library');
    try {
      run('defaults', 'delete', MAC_ID);
    } catch {
      // it wrote none
    }
    for (const folder of ['WebKit', 'Caches', 'HTTPStorages', 'Saved Application State'])
      for (const end of ['', '.savedState', '.binarycookies'])
        fs.rmSync(path.join(library, folder, MAC_ID + end), { recursive: true, force: true });
  }
  fs.rmSync(temp, { recursive: true, force: true, maxRetries: 20, retryDelay: 300 });
}
process.exit(0);
