// What a copy of the packed Windows program does with a newer version it has fetched: a second start leaves the running
// copy and what its server writes alone (issue #538), the newer version is in place once that copy was ended, and a start
// with no copy running puts it in place at once. While it waits, a still newer one takes its place, and stays out when its
// download breaks off (issue #576). Unused in the tray, a copy puts it in place by itself, and not while its window is open
// or minimised, a call runs or has just run, or something is unsaved. Opened while it ends, it opens again, and its server
// comes back when the end goes wrong, with its page at the server's address. The newer versions are this one under other
// numbers. The copies, their settings and their ports are the check's own, so that the person's program is not touched.
// Ended while its server writes, a copy finishes the write and the newer version is in place; a write that runs or
// has just run holds it back too, a write of 20 seconds is not cut off, and a version that fails is not tried
// again (#576). It takes only a zip as it was packed, and Windows' list of apps still says of the installed
// program what it said (#602). Run by release.yml.
//
//   node scripts/program/build-windows.ts --installer
//   node scripts/check/windows-update.ts [<folder of the portable zip and the full package>]
import { execFile, execFileSync, spawn, spawnSync, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { promisify } from 'node:util';
import { Worker } from 'node:worker_threads';
import { buildWindow } from '../program/build-server.ts';
import { signList } from '../program/windows-feed.ts';
import { ROOT } from './edge.ts';
import { freePort } from './served.ts';
import { powershell, powershellBeside, windowBeside } from './shell-window.ts';
import { TRIAL_PRIVATE, TRIAL_PUBLIC } from './trial-key.ts';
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
/** Windows' own: another tar on the way reads no zip. */
const tar = path.join(process.env.SystemRoot!, 'System32', 'tar.exe');
// Velopack takes a copy without this file for the installed program, and with its update writes the person's entry in
// Windows' list of apps (issue #602)
const inside = execFileSync(tar, ['-tf', portable], { encoding: 'utf8' });
if (!/^\.portable\r?$/m.test(inside))
  throw new Error(`${portable} has no .portable in it: take the zip as it was packed`);
/** The window in C# has its settings file beside it, and is given its list as vpk writes it. */
const IN_RUST = !inside.includes('DesignSystem.exe.config');
/** What Windows' list of apps says of the installed program; nothing where none is installed. */
const listed = (): string =>
  spawnSync(
    'reg',
    ['query', 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\DesignSystem.App'],
    { encoding: 'utf8', windowsHide: true },
  ).stdout;
const listedBefore = listed();

const fails: string[] = [];
let n = 0;
function ok(cond: unknown, what: string): void {
  n += 1;
  console.log((cond ? 'ok   ' : 'FAIL ') + what);
  if (!cond) fails.push(what);
}
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
const until = async (what: () => unknown, ms = 60000): Promise<boolean> => {
  for (const end = Date.now() + ms; Date.now() < end; await wait(200))
    if (await what()) return true;
  return false;
};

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
/** What calls the server of the copy of this name. Each call has a connection of its own: the server it is for may be
    another one than that of the call before. One that is not answered says how long ago the last was: after `QUIET`
    seconds the copy is unused, and may rightly be updating itself. */
const apiAt = (port: number, copy = 'app') => {
  let last = Date.now();
  return async (name: string, input: object): Promise<any> => {
    const answer = await fetch(`http://127.0.0.1:${port}/api/v1/${name}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', connection: 'close' },
      body: JSON.stringify(input),
    }).catch((error: Error) => {
      const time = new Date().toISOString().slice(11, 23);
      const ago = (Date.now() - last) / 1000;
      throw new Error(
        `${time} ${copy} does not answer ${name}, ${ago} s after its last answer: ${String(error.cause ?? error)}`,
      );
    });
    last = Date.now();
    return answer.json();
  };
};
const api = apiAt(port);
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

/** The window for the copies that fetch: it takes what is signed with the key of the trials. */
const trial = path.join(temp, 'trial', 'DesignSystem.exe');
if (IN_RUST) {
  fs.mkdirSync(path.dirname(trial));
  buildWindow(OLD, trial, TRIAL_PUBLIC);
}

/** A git that waits before it answers what has changed (`status`): as many seconds as the file `seconds` beside it says,
    none without one. Then, and for all else, it is the real git, with the same arguments, streams and exit code. */
const waitingGit = path.join(temp, 'git.exe');
powershell(`
  $real = (Get-Command git -CommandType Application)[0].Source
  Add-Type -OutputType ConsoleApplication -OutputAssembly '${waitingGit}' -TypeDefinition ('
    using System; using System.Diagnostics; using System.IO; using System.Text.RegularExpressions; using System.Threading;
    static class Git {
      static int Main(string[] asked) {
        var seconds = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "seconds");
        if (Array.IndexOf(asked, "status") >= 0 && File.Exists(seconds))
          Thread.Sleep((int)(double.Parse(File.ReadAllText(seconds), System.Globalization.CultureInfo.InvariantCulture) * 1000));
        // the line as it was given, without the name of the program: no argument is quoted anew
        var line = Regex.Replace(Environment.CommandLine, "^(\\"[^\\"]*\\"|\\\\S+)\\\\s*", "");
        using (var git = Process.Start(new ProcessStartInfo(@"REAL", line) { UseShellExecute = false })) {
          git.WaitForExit();
          return git.ExitCode;
        }
      }
    }'.Replace('REAL', $real))
`);

/** A copy out of the portable zip that has fetched the newer version. Its files come while the check goes on: a copy that
    was opened before it would else stand unused, and update itself. */
async function copy(name: string, own: NodeJS.ProcessEnv = {}) {
  const root = path.join(temp, name);
  fs.mkdirSync(path.join(root, 'packages'), { recursive: true });
  await promisify(execFile)(tar, ['-xf', portable, '-C', root]);
  await fs.promises.copyFile(newer, path.join(root, 'packages', path.basename(newer)));
  const exe = path.join(root, 'current', 'DesignSystem.exe');
  return {
    root,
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
    running: () => runningFrom(root),
  };
}
/** The process numbers of what runs from a folder. */
const runningFrom = async (folder: string): Promise<string[]> =>
  (
    await powershellBeside(
      `Get-CimInstance Win32_Process | Where-Object { $_.ExecutablePath -like '${folder}\\*' } | ForEach-Object { "$($_.Name) $($_.ProcessId)" }`,
    )
  )
    .split(/\r?\n/)
    .filter(Boolean);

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

/** A copy with settings and a port of its own that looks for versions at `updates`: it runs beside the others. As it is
    given out it takes none of the trials' versions; unless `given`, its window is the one that does. */
const beside = async (name: string, updates: string, given = false) => {
  const one = await copy(name, {
    DESIGN_SYSTEM_PORT: String(await freePort()),
    DESIGN_SYSTEM_DATA: path.join(temp, `${name}-settings`),
    DESIGN_SYSTEM_UPDATES: updates,
  });
  if (IN_RUST && !given) fs.copyFileSync(trial, path.join(one.root, 'current', 'DesignSystem.exe'));
  return one;
};

const feed = path.join(temp, 'feed');
fs.mkdirSync(feed);
const newest = packed(NEWEST, feed);
const list = path.join(feed, 'releases.win.json');
const entry = {
  ...{ PackageId: 'DesignSystem.App', Version: NEWEST, Type: 'Full' },
  FileName: path.basename(newest),
  SHA1: '',
  SHA256: createHash('sha256').update(fs.readFileSync(newest)).digest('hex').toUpperCase(),
  Size: fs.statSync(newest).size,
};
fs.writeFileSync(list, JSON.stringify({ Assets: [entry] }));
signList(list, TRIAL_PRIVATE);
/** What was asked of the lists whose package is not to be fetched, by what is wrong with them. */
const refused: Record<string, string[]> = {};
/** Releases whose newest package breaks off as it is fetched. */
let broken = 0;
const cut = http.createServer((asked, answer) => {
  const [, wrong = ''] = /^\/(\w+)\//.exec(asked.url!) ?? [];
  if (wrong) {
    (refused[wrong] ??= []).push(asked.url!.split('/').at(-1)!);
    const signed = JSON.parse(fs.readFileSync(list, 'utf8')) as { Assets: object[] };
    answer.end(wrong === 'unsigned' ? JSON.stringify({ Assets: [entry] }) : JSON.stringify(signed));
    return;
  }
  if (!asked.url!.includes(entry.FileName)) {
    answer.end(fs.readFileSync(list));
    return;
  }
  answer.writeHead(200, { 'content-length': 60_000_000 });
  answer.write(Buffer.alloc(1_000_000), () => {
    answer.destroy();
    broken += 1;
  });
});
await new Promise<void>((done) => cut.listen(0, '127.0.0.1', done));

/** Velopack's own word for a program it has just started again: this start leaves the fetched version waiting, as a
    program does that fetched it while it ran. */
const waits = { VELOPACK_RESTART: 'true' };

/** How many seconds without a call make a copy unused here, in place of the ten minutes. */
const QUIET = 6;
/** Copies that may put the version they fetched in place by themselves (docs/SPEC.md, "Installing and running"). */
const lone: Awaited<ReturnType<typeof copy>>[] = [];
async function unused(
  name: string,
  desktop: object,
  { args = ['--background'], more = {}, says = '' } = {},
) {
  const own = await freePort();
  const settings = path.join(temp, `${name}-settings`);
  fs.mkdirSync(settings);
  const said = path.join(settings, 'desktop.json');
  fs.writeFileSync(said, JSON.stringify({ TrayHintShown: true, ...desktop }));
  const one = await copy(name, {
    DESIGN_SYSTEM_PORT: String(own),
    DESIGN_SYSTEM_DATA: settings,
    DESIGN_SYSTEM_UPDATES: temp,
    DESIGN_SYSTEM_QUIET: String(QUIET),
    ...more,
  });
  if (says) {
    // a page that says no more to the window than what this gives; no script in the page itself would run
    const page = path.join(one.root, 'current/program/page');
    fs.writeFileSync(path.join(page, 'index.html'), '<script src="/says.js"></script>');
    fs.writeFileSync(
      path.join(page, 'says.js'),
      `const own = '${own}'; chrome.webview.postMessage(${says})`,
    );
  }
  const api = apiAt(own, name);
  const started = {
    ...one,
    api,
    port: own,
    /** Seconds since its last call, as its server says; undefined while it does not answer. */
    quiet: (): Promise<number | undefined> =>
      fetch(`http://127.0.0.1:${own}/api/v1/quiet`)
        .then((answer) => answer.json() as Promise<{ seconds: number }>)
        .then(
          ({ seconds }) => seconds,
          () => undefined,
        ),
    said,
    desktop: () => JSON.parse(fs.readFileSync(said, 'utf8')) as Record<string, unknown>,
    /** Its window, whichever process of it runs. */
    window: windowBeside(
      `(Get-Process DesignSystem -EA Ignore | Where-Object Path -like '${one.root}\\*').Id`,
    ),
    /** Whether a browser of its runs, which draws its page. */
    draws: async () =>
      (await powershellBeside(
        `@(Get-CimInstance Win32_Process -Filter "Name='msedgewebview2.exe'" | Where-Object CommandLine -like '*${name}-settings*').Count`,
      )) !== '0',
    first: one.open(args, waits),
  };
  lone.push(started);
  await until(async () => (await started.quiet()) !== undefined);
  return started;
}
/** Whether a copy has stayed the older version, over more than twice the time it takes to be unused. */
async function stays(one: { version(): string }): Promise<boolean> {
  for (const end = Date.now() + QUIET * 2500; Date.now() < end; await wait(300))
    if (one.version() !== OLD) return false;
  return true;
}

/** Calls a copy every second until it is stopped, in a thread of its own: starting a process holds up the check's own, and
    a copy that nobody calls for `QUIET` seconds rightly updates itself. */
function calling(port: number) {
  const thread = new Worker(
    `const { parentPort, workerData } = require('node:worker_threads');
    let [on, calls, last, apart, failed] = [true, 0, Date.now(), 0, ''];
    parentPort.once('message', () => (on = false));
    (async () => {
      while (on && !failed) {
        await fetch(workerData, { method: 'POST', headers: { 'content-type': 'application/json', connection: 'close' }, body: '{}' })
          .then((answer) => answer.text())
          .then(() => (calls += 1), (error) => (failed = ', then ' + String(error.cause ?? error)));
        apart = Math.max(apart, Date.now() - last);
        last = Date.now();
        if (on && !failed) await new Promise((done) => setTimeout(done, 1000));
      }
      parentPort.postMessage({ failed, says: calls + ' calls, at most ' + apart / 1000 + ' s apart' + failed });
    })();`,
    { eval: true, workerData: `http://127.0.0.1:${port}/api/v1/list_projects` },
  );
  const said = new Promise<{ failed: string; says: string }>((done, broke) =>
    thread.once('message', done).once('error', broke),
  );
  return {
    stop: () => {
      thread.postMessage('stop');
      return said;
    },
  };
}

/** One that breaks off fails by itself: the others are seen to their end, and nothing is cleared away under them. */
const sideBySide = async (all: Promise<void>[]): Promise<void> => {
  for (const one of await Promise.allSettled(all))
    if (one.status === 'rejected') ok(false, String(one.reason).slice(0, 600));
};

async function byItself(): Promise<void> {
  await sideBySide([
    (async () => {
      const site = slow('worked-site');
      const one = await unused('worked', { Unsaved: false }, { more: site.git });
      // the same file under another name: what is written over it changes there too, what takes its place does not
      const first = fs.readFileSync(one.said, 'utf8');
      fs.linkSync(one.said, one.said + '.first');
      const { change, preview } = await site.changed(one.api);
      const calls = calling(one.port);
      await wait(QUIET * 2500);
      // a call that runs, and a write that waits for its turn behind it
      site.slowBy(QUIET * 2.5);
      const from = Date.now();
      const done = await Promise.all([
        one.api('update_value', { ...change, dry_run: true }),
        // the write comes second: after it there is nothing to preview, and nothing is slow
        wait(1000).then(async () => {
          const { failed, says } = await calls.stop(); // the call that runs is there by now
          ok(!failed && one.version() === OLD, `called again and again, it stays: ${says}`);
          return one.api('update_value', { ...change, preview });
        }),
      ]);
      const took = Math.round((Date.now() - from) / 1000);
      ok(
        took > QUIET && one.version() === OLD && done[1].files?.length,
        `nor while a call and a write run, here ${took} s: ${JSON.stringify(done[1]).slice(0, 120)}`,
      );
      const before = await one.api('list_projects', {});
      ok(await until(() => one.version() === NEW), `then it updates by itself: ${one.version()}`);
      ok(
        (await until(async () => (await one.quiet()) !== undefined)) &&
          JSON.stringify(await one.api('list_projects', {})) === JSON.stringify(before),
        'and answers again, with the same projects',
      );
      ok(!(await one.window.shows()), 'with no window');
      const { Tried, UpdatedAt } = one.desktop();
      ok(Tried === NEW && UpdatedAt, `and says when: ${JSON.stringify(one.desktop())}`);
      ok(
        fs.readFileSync(one.said + '.first', 'utf8') === first,
        'and what it keeps takes the place of the older file whole',
      );
    })(),
    (async () => {
      const one = await unused('shown', {}, { args: [], more: { DESIGN_SYSTEM_ENGINE_OFF: '1' } });
      await until(() => one.window.shows());
      await until(() => one.desktop().Unsaved === false);
      ok(await stays(one), 'with its window open it stays');
      await one.window.minimise();
      ok((await stays(one)) && (await one.draws()), 'and minimised, where its page stays too');
      // called meanwhile, so that the update waits until what draws its page has ended (issue #612)
      const calls = calling(one.port);
      await one.window.cross();
      const ended = await until(async () => !(await one.draws()));
      const { failed, says } = await calls.stop();
      ok(
        ended && !failed && one.version() === OLD,
        `closed to the tray, what draws its page ends: ${says}`,
      );
      ok(
        (await until(() => one.version() === NEW)) &&
          (await until(async () => (await one.quiet()) !== undefined)) &&
          !(await one.window.shows()),
        `and then it updates, and comes back there: ${one.version()}`,
      );
      one.open();
      ok(
        (await until(() => one.window.shows())) && (await until(() => one.draws())),
        'and opens again',
      );
    })(),
    (async () => {
      const one = await unused('unsaved', { Unsaved: true });
      ok(await stays(one), 'with something unsaved on its page it stays');
    })(),
    (async () => {
      const one = await unused('held', {}, { args: [], says: "'unsaved'" });
      ok(
        await until(() => typeof one.desktop().Unsaved === 'boolean'),
        `its page says so: ${JSON.stringify(one.desktop())}`,
      );
      await one.window.cross();
      ok(await stays(one), 'and with something that ends with its page');
      // the next start waits for one that is still ending
      one.open(['--background'], waits);
      await wait(4000);
      one.first.kill();
      ok(await until(() => one.version() === NEW), `but not once it has ended: ${one.version()}`);
    })(),
    (async () => {
      const one = await unused(
        'moved',
        {},
        {
          args: [],
          more: { DESIGN_SYSTEM_BETWEEN: '6' },
          says: "location.port === own ? 'saved' : 'changed'",
        },
      );
      await until(() => one.desktop().Unsaved === false);
      await one.window.cross();
      if (!(await until(async () => (await one.quiet()) === undefined)))
        throw new Error(
          `moved does not update itself: its window is ${(await one.window.shows()) ? 'still open' : 'closed'}`,
        );
      const other = http.createServer().listen(one.port, '127.0.0.1');
      one.open();
      ok(
        await until(() => one.desktop().Unsaved === true),
        'opened when another program has taken its port meanwhile, its page moves to the new address',
      );
      other.close();
    })(),
  ]);
  // half of them at a time: each is a program with a server, and most are changed over
  await sideBySide([
    (async () => {
      const one = await unused(
        'opened',
        { Unsaved: false },
        { more: { DESIGN_SYSTEM_BETWEEN: '6' } },
      );
      await until(async () => (await one.quiet()) === undefined);
      one.open();
      ok(
        (await until(() => one.window.shows())) &&
          (await until(async () => (await one.quiet()) !== undefined)) &&
          (await stays(one)),
        'opened between the end of its server and its own it stays, and its server is back',
      );
      await one.window.cross();
      ok(await until(() => one.version() === NEW), `and closed it updates: ${one.version()}`);
    })(),
    (async () => {
      const one = await unused('pressed', { Unsaved: false });
      await until(() => one.first.exitCode !== null);
      // into the seconds in which its files are unpacked: an older version that opened now would be killed
      await wait(1500);
      one.open();
      ok(
        (await until(() => one.window.shows())) && one.version() === NEW,
        `opened while it is changed over, the newer version opens: ${one.version()}`,
      );
      const running = (await one.running()).join();
      await wait(5000);
      ok((await one.running()).join() === running, `and runs on: ${running}`);
    })(),
    (async () => {
      const site = slow('ended-site');
      const one = await unused('ended', { Unsaved: false }, { more: site.git });
      const { change, preview } = await site.changed(one.api);
      // longer than the 10 seconds the server waits for a call, and than the 15 after which it was once killed
      site.slowBy(20);
      const calls = [];
      for (const how of [{ dry_run: true }, { preview }]) {
        calls.push(one.api('update_value', { ...change, ...how }).catch(() => {}));
        await wait(1000);
      }
      one.open(['--quit']);
      await wait(1000);
      one.open();
      await Promise.all(calls);
      ok(await until(() => one.first.exitCode !== null), 'ended with a write that waits 20 s');
      ok(site.held().includes('5px'), `the write is made: ${site.held()}`);
      ok(
        (await until(() => one.window.shows())) && one.version() === NEW,
        `and opened meanwhile it opens again, as the newer version: ${one.version()}`,
      );
    })(),
    (async () => {
      const one = await unused('stuck', { Unsaved: false });
      // what it tried cannot be kept, so it does not end; and its server cannot be started again
      const server = path.join(one.root, 'current/program/design-system-server.exe');
      fs.chmodSync(one.said, 0o444);
      fs.renameSync(server, server + '.away');
      ok(await until(async () => (await one.quiet()) === undefined), 'an update that goes wrong');
      await wait(3000);
      fs.renameSync(server + '.away', server);
      fs.chmodSync(one.said, 0o666);
      ok(
        (await until(async () => (await one.quiet()) !== undefined)) && one.version() === OLD,
        'leaves the older version, whose server comes back',
      );
    })(),
    (async () => {
      const one = await unused('unknown', {});
      ok(await stays(one), 'and when its page never said');
    })(),
    (async () => {
      const one = await unused('failed', { Unsaved: false });
      // a file held open keeps the folder from being changed over
      const held = fs.openSync(path.join(one.root, 'current', 'sq.version'), 'r');
      ok(await until(() => one.desktop().Tried === NEW), 'an update that cannot be put in place');
      await until(() => one.first.exitCode !== null);
      ok(
        await until(async () => (await one.quiet()) !== undefined, 90000),
        `leaves the older version running: ${one.version()}`,
      );
      fs.closeSync(held);
      const running = (await one.running()).join();
      ok(
        (await stays(one)) && (await one.running()).join() === running && !one.desktop().UpdatedAt,
        'which does not try again by itself',
      );
    })(),
  ]);
}
/** A project, and a git of its own that can be made slow, for the copy that is opened with `git`. */
function slow(name: string) {
  const root = path.join(temp, name);
  const css = path.join(root, 'src', 'tokens', 'tokens.css');
  fs.mkdirSync(path.dirname(css), { recursive: true });
  fs.writeFileSync(path.join(root, 'package.json'), '{ "devDependencies": { "vite": "8" } }\n');
  fs.writeFileSync(css, ':root {\n  --space-1: 4px;\n}\n');
  const git = (...args: string[]) =>
    execFileSync('git', [
      ...['-c', 'user.name=check', '-c', 'user.email=check@example.com'],
      ...['-c', 'core.autocrlf=false', '-C', root, ...args],
    ]);
  git('init', '-q', '-b', 'main');
  git('add', '-A');
  git('commit', '-q', '-m', 'start');
  const own = path.join(temp, `${name}-git`);
  fs.mkdirSync(own);
  fs.copyFileSync(waitingGit, path.join(own, 'git.exe'));
  return {
    /** First on the way of the copy, and of the newer version it starts. */
    git: { PATH: `${own};${process.env.PATH}` },
    /** Links it, and previews a change of its value. */
    changed: async (api: ReturnType<typeof apiAt>) => {
      const { id } = await api('create_project', { path: root });
      const change = { project: id, changes: [{ name: '--space-1', value: '5px' }] };
      const { preview } = await api('update_value', { ...change, dry_run: true });
      return { change, preview };
    },
    slowBy: (seconds: number) => fs.writeFileSync(path.join(own, 'seconds'), String(seconds)),
    held: () => fs.readFileSync(css, 'utf8').replace(/\s+/g, ' '),
  };
}

const app = await copy('app');
const alone = await copy('alone');
const longer = await beside('longer', feed);
const lists = `http://127.0.0.1:${(cut.address() as AddressInfo).port}/`;
const cutOff = await beside('cut-off', lists);
// one looks at a list that is not signed; one, as it is given out, at one signed with the key of the trials
const unsigned = IN_RUST ? await beside('unsigned', `${lists}unsigned/`) : undefined;
const foreign = IN_RUST ? await beside('foreign', `${lists}foreign/`, true) : undefined;
try {
  await byItself();
  const onLonger = longer.open(['--background'], waits);
  const onCutOff = cutOff.open(['--background'], waits);
  const updaters = [unsigned, foreign].flatMap((one) =>
    one ? [{ one, was: fs.readFileSync(path.join(one.root, 'Update.exe')) }] : [],
  );
  for (const { one } of updaters) one.open(['--background'], waits);
  const first = app.open(['--background'], waits);
  if (!(await until(answers))) throw new Error('the program did not start');
  const before = await app.running();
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
  const now = await app.running();
  const on = before.length === 2 && before.every((one) => now.includes(one));
  ok(on, `and the running copy and its server run on: ${before.join(', ')}`);
  ok(answered === sites.length, `the writes meanwhile were answered: ${answered}`);
  ok(
    sites.every((one) => one.held().whole),
    `and are whole: ${sites.map((one) => one.held().says).join('; ')}`,
  );
  if (!on) throw new Error('the running copy was closed: the rest is not looked at');
  ok(
    await until(() => windowBeside(String(first.pid)).shows(), 15000),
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

  if (IN_RUST) {
    ok(
      (await until(() => refused.unsigned && refused.foreign, 90000)) &&
        !(await until(() => Object.values(refused).flat().join().includes('nupkg'), 5000)),
      `a list that is not signed is read and nothing of it fetched, nor one of another key: ${JSON.stringify(refused)}`,
    );
    ok(
      updaters.every(
        ({ one, was }) =>
          one.fetched().join() === NEW &&
          fs.readFileSync(path.join(one.root, 'Update.exe')).equals(was),
      ),
      'and what updates the program is as it was',
    );
  }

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
  const others = [alone, longer, cutOff, ...[unsigned, foreign].flatMap((one) => one ?? [])];
  for (const one of [...others, ...lone]) one.open(['--quit']);
  let left: string[] = [];
  if (!(await until(async () => !(left = await runningFrom(temp)).length, 30000))) {
    ok(false, `nothing is left running: ${left.join(', ')}`);
    for (const one of left) process.kill(Number(one.split(' ').at(-1)));
    await wait(1000);
  }
  cut.close();
  fs.rmSync(temp, { recursive: true, force: true, maxRetries: 20, retryDelay: 300 });
  ok(listed() === listedBefore, "Windows' list of apps says of the installed program what it said");
}
console.log(`${n - fails.length} of ${n} ok`);
process.exit(fails.length ? 1 : 0);
