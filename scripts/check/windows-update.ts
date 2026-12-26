// What a copy of the packed Windows program does with a newer version it has fetched: a second start leaves the running
// copy and what its server writes alone (issue #538), the newer version is in place once that copy was ended, and a start
// with no copy running puts it in place at once. While it waits, a still newer one takes its place, and stays out when its
// download breaks off (issue #576). The newer versions are this one under other numbers. The copies, their settings and
// their ports are the check's own, so that the person's program is not touched.
//
//   node scripts/program/build-windows.ts --installer
//   node scripts/check/windows-update.ts [<folder of the portable zip and the full package>]
import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { ROOT } from './edge.ts';
import { freePort } from './served.ts';
import { turn } from './turn.ts';

const built = path.resolve(process.argv[2] ?? path.join(ROOT, 'release/windows/installer'));
const fileOf = (end: RegExp): string => {
  const name = fs.readdirSync(built).find((one) => end.test(one));
  if (!name)
    throw new Error(`no ${end} in ${built}: node scripts/program/build-windows.ts --installer`);
  return path.join(built, name);
};
const { version: OLD } = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')) as {
  version: string;
};
const NEW = '99.0.0';
const NEWEST = '99.1.0';
const portable = fileOf(/-Portable\.zip$/);
const full = fileOf(new RegExp(`-${OLD.replaceAll('.', '\\.')}-full\\.nupkg$`));

const fails: string[] = [];
let n = 0;
function ok(cond: unknown, what: string): void {
  n += 1;
  console.log((cond ? 'ok   ' : 'FAIL ') + what);
  if (!cond) fails.push(what);
}
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
const until = async (what: () => unknown, ms = 30000): Promise<boolean> => {
  for (const end = Date.now() + ms; Date.now() < end; await wait(200))
    if (await what()) return true;
  return false;
};
const powershell = (script: string): string =>
  execFileSync('powershell', ['-NoProfile', '-NonInteractive', '-Command', script], {
    encoding: 'utf8',
    windowsHide: true,
  }).trim();

await turn(); // before anything is started
const temp = fs.realpathSync.native(
  fs.mkdtempSync(path.join(os.tmpdir(), 'design-system-update-')),
);
const port = await freePort();
const env = {
  ...process.env,
  DESIGN_SYSTEM_PORT: String(port),
  DESIGN_SYSTEM_DATA: path.join(temp, 'settings'),
};
const api = async (name: string, input: object): Promise<any> =>
  (
    await fetch(`http://127.0.0.1:${port}/api/v1/${name}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(input),
    })
  ).json();
const answers = () =>
  api('list_projects', {}).then(
    () => true,
    () => false,
  );

/** The package of this version, as one of a newer number. */
function packed(version: string, folder: string): string {
  const file = path.join(folder, `DesignSystem.App-${version}-full.nupkg`);
  fs.copyFileSync(full, file);
  powershell(`
  Add-Type -AssemblyName System.IO.Compression, System.IO.Compression.FileSystem
  $zip = [IO.Compression.ZipFile]::Open('${file}', 'Update')
  foreach ($name in @($zip.Entries | Where-Object { $_.FullName -match '^[^/]+\\.nuspec$|/sq\\.version$' } | ForEach-Object { $_.FullName })) {
    $entry = $zip.GetEntry($name)
    $reader = New-Object IO.StreamReader($entry.Open()); $text = $reader.ReadToEnd(); $reader.Dispose()
    $entry.Delete()
    $writer = New-Object IO.StreamWriter($zip.CreateEntry($name).Open())
    $writer.Write($text.Replace('<version>${OLD}</version>', '<version>${version}</version>')); $writer.Dispose()
  }
  $zip.Dispose()
`);
  return file;
}
const newer = packed(NEW, temp);

/** A copy out of the portable zip that has fetched the newer version. */
function copy(name: string, own: NodeJS.ProcessEnv = {}) {
  const root = path.join(temp, name);
  fs.mkdirSync(path.join(root, 'packages'), { recursive: true });
  // Windows' own: another tar on the way reads no zip
  execFileSync(path.join(process.env.SystemRoot!, 'System32', 'tar.exe'), [
    ...['-xf', portable, '-C', root],
  ]);
  fs.copyFileSync(newer, path.join(root, 'packages', path.basename(newer)));
  const exe = path.join(root, 'current', 'DesignSystem.exe');
  return {
    open: (args: string[] = [], more: NodeJS.ProcessEnv = {}): ChildProcess =>
      spawn(exe, args, { env: { ...env, ...own, ...more }, stdio: 'ignore' }),
    version: (): string => {
      try {
        const said = fs.readFileSync(path.join(root, 'current', 'sq.version'), 'utf8');
        return /<version>([^<]+)/.exec(said)![1]!;
      } catch {
        return 'none, while it is put in place';
      }
    },
    /** The versions it has fetched. */
    fetched: (): string[] =>
      fs
        .readdirSync(path.join(root, 'packages'))
        .flatMap((one) => /-(.+)-full\.nupkg$/.exec(one)?.[1] ?? []),
    /** The process numbers of what runs from this copy. */
    running: (): string[] =>
      powershell(
        `Get-CimInstance Win32_Process | Where-Object { $_.ExecutablePath -like '${root}\\*' } | ForEach-Object { "$($_.Name) $($_.ProcessId)" }`,
      )
        .split(/\r?\n/)
        .filter(Boolean),
  };
}

/** A project, and the whole preset previewed for it: the largest write there is. */
async function site(name: string) {
  const root = path.join(temp, name);
  fs.mkdirSync(root);
  fs.writeFileSync(path.join(root, 'package.json'), '{ "devDependencies": { "vite": "8" } }\n');
  const git = (...args: string[]) =>
    execFileSync('git', [
      ...['-c', 'user.name=check', '-c', 'user.email=check@example.com'],
      ...['-c', 'core.autocrlf=false', '-C', root, ...args],
    ]);
  git('init', '-q', '-b', 'main');
  git('add', '-A');
  git('commit', '-q', '-m', 'start');
  const { id: project } = await api('create_project', { path: root });
  const input = { project, preset: 'office' };
  const { preview, files } = await api('create_design_system', { ...input, dry_run: true });
  return {
    write: (): Promise<any> => api('create_design_system', { ...input, preview }),
    /** How much of it stands on disk, and what a write that was cut leaves beside it. */
    held: () => {
      const all = (fs.readdirSync(root, { recursive: true }) as string[]).filter(
        (one) => !one.startsWith('.git'),
      );
      const there = files.filter((one: { path: string }) =>
        fs.existsSync(path.join(root, one.path)),
      );
      const left = all.filter((one) => one.endsWith('.tmp')).length;
      return {
        whole: files.length > 100 && there.length === files.length && !left,
        says: `${there.length} of ${files.length} files, ${left} unfinished`,
      };
    },
  };
}

/** A copy with settings and a port of its own that looks for versions at `updates`: it runs beside the others. */
const beside = async (name: string, updates: string) =>
  copy(name, {
    DESIGN_SYSTEM_PORT: String(await freePort()),
    DESIGN_SYSTEM_DATA: path.join(temp, `${name}-settings`),
    DESIGN_SYSTEM_UPDATES: updates,
  });

const feed = path.join(temp, 'feed');
fs.mkdirSync(feed);
packed(NEWEST, feed);
/** Releases whose newest package breaks off as it is fetched. */
let broken = 0;
const cut = http.createServer((asked, answer) => {
  const FileName = `DesignSystem.App-${NEWEST}-full.nupkg`;
  if (!asked.url!.includes(FileName)) {
    const one = { PackageId: 'DesignSystem.App', Version: NEWEST, Type: 'Full', FileName };
    answer.end(JSON.stringify({ Assets: [{ ...one, SHA1: '', SHA256: '', Size: 60_000_000 }] }));
    return;
  }
  answer.writeHead(200, { 'content-length': 60_000_000 });
  answer.write(Buffer.alloc(1_000_000), () => {
    answer.destroy();
    broken += 1;
  });
});
await new Promise<void>((done) => cut.listen(0, '127.0.0.1', done));

const app = copy('app');
const alone = copy('alone');
const longer = await beside('longer', feed);
const cutOff = await beside('cut-off', `http://127.0.0.1:${(cut.address() as AddressInfo).port}/`);
try {
  // Velopack's own word for a program it has just started again: this start leaves the fetched version waiting, as a
  // program does that fetched it while it ran
  const waits = { VELOPACK_RESTART: 'true' };
  const onLonger = longer.open(['--background'], waits);
  const onCutOff = cutOff.open(['--background'], waits);
  const first = app.open(['--background'], waits);
  if (!(await until(answers))) throw new Error('the program did not start');
  const before = app.running();
  const sites = [];
  for (const name of ['one', 'two', 'three', 'four', 'five']) sites.push(await site(name));
  const last = sites.pop()!;

  const second = app.open();
  let answered = 0;
  for (const one of sites)
    await one.write().then(
      () => (answered += 1),
      () => {},
    );
  ok(await until(() => second.exitCode !== null, 15000), 'a second start ends at once');
  const now = app.running();
  const on = before.length === 2 && before.every((one) => now.includes(one));
  ok(on, `and the running copy and its server run on: ${before.join(', ')}`);
  ok(answered === sites.length, `the writes meanwhile were answered: ${answered}`);
  ok(
    sites.every((one) => one.held().whole),
    `and are whole: ${sites.map((one) => one.held().says).join('; ')}`,
  );
  if (!on) throw new Error('the running copy was closed: the rest is not looked at');
  ok(
    await until(() => powershell(`(Get-Process -Id ${first.pid}).MainWindowHandle`) !== '0', 15000),
    "the running copy's window came forward",
  );
  ok(app.version() === OLD, `the newer version waits: ${app.version()}`);

  // ended while it writes
  const writing = last.write().catch(() => {}); // its answer may be lost with the server; the disk tells
  await wait(300);
  app.open(['--quit']);
  ok(await until(() => first.exitCode !== null, 20000), "its tray menu's 종료 ends it");
  await writing;
  ok(last.held().whole, `with the write that had begun: ${last.held().says}`);
  ok(await until(() => app.version() === NEW), `then the newer one is in place: ${app.version()}`);

  // no copy runs: a start puts the version in place and comes back as the newer one
  alone.open(['--background']);
  ok(
    (await until(() => alone.version() === NEW)) && (await until(answers)),
    `a start alone puts it in place at once: ${alone.version()}`,
  );

  // the program looks a minute after its start, with a version waiting too
  ok(
    await until(() => longer.fetched().join() === NEWEST, 90000),
    `a still newer version takes the waiting one's place: ${longer.fetched().join(', ')}`,
  );
  ok(longer.version() === OLD, `and waits in turn: ${longer.version()}`);
  longer.open(['--quit']);
  ok(
    (await until(() => onLonger.exitCode !== null)) &&
      (await until(() => longer.version() === NEWEST)),
    `one end is enough for the newest: ${longer.version()}`,
  );

  ok(await until(() => broken), 'the newest breaks off as it is fetched');
  await wait(2000);
  cutOff.open(['--quit']);
  ok(
    (await until(() => onCutOff.exitCode !== null)) &&
      (await until(() => cutOff.version() === NEW)),
    `then the version that waited is still put in place: ${cutOff.version()}`,
  );
} catch (error) {
  ok(false, String(error).slice(0, 600));
} finally {
  // the settings are one, and so is the copy that runs: either start reaches it
  const all = [app, alone, longer, cutOff];
  for (const one of [alone, longer, cutOff]) one.open(['--quit']);
  const left = () => all.flatMap((one) => one.running());
  if (!(await until(() => !left().length, 30000))) {
    ok(false, `nothing is left running: ${left().join(', ')}`);
    for (const one of left()) process.kill(Number(one.split(' ').at(-1)));
    await wait(1000);
  }
  cut.close();
  fs.rmSync(temp, { recursive: true, force: true, maxRetries: 20, retryDelay: 300 });
}
console.log(`${n - fails.length} of ${n} ok`);
process.exit(fails.length ? 1 : 0);
