// 프리셋 새 버전 받기 through the program's own server as it lies on a person's computer: after the installer, after an update of
// the program, out of the zip or off the disk image. A project that took the office preset at an earlier version, with one
// value of its own, has to be told what is new and be brought up to date; where no file of the preset differs between the
// two versions, it has to be told that nothing is new, and is left as it is. (A build folder passing says nothing of these:
// an installer left out an empty folder, and no installed copy could read its preset's history, issue #284.)
// Run by release.yml on what is given out.
//
//   node scripts/check/installed-preset.ts <design-system-server(.exe)> [<version the project took, v0.1.0 when left out>]
import { execFileSync, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ROOT } from './edge.ts';
import { freePort } from './served.ts';

const [given, took = 'v0.1.0'] = process.argv.slice(2);
const exe = path.resolve(given ?? '');
if (!given || !fs.existsSync(exe)) throw new Error('name the server of the program');
const fails: string[] = [];
let n = 0;
function ok(cond: unknown, what: string): void {
  n += 1;
  console.log((cond ? 'ok   ' : 'FAIL ') + what);
  if (!cond) fails.push(what);
}
const temp = fs.realpathSync.native(
  fs.mkdtempSync(path.join(os.tmpdir(), 'design-system-installed-')),
);
const root = path.join(temp, 'site');
const at = (file: string): string => path.join(root, ...file.split('/'));
const sha = (data: Buffer): string => createHash('sha256').update(data).digest('hex');
const git = (folder: string, ...args: string[]): string =>
  execFileSync(
    'git',
    ['-c', 'user.name=check', '-c', 'user.email=check@example.com', '-C', folder, ...args],
    {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      maxBuffer: 256 * 1024 * 1024,
    },
  ).trim();

const port = await freePort();
const server = spawn(exe, ['--with-parent'], {
  env: {
    ...process.env,
    DESIGN_SYSTEM_PORT: String(port),
    DESIGN_SYSTEM_DATA: path.join(temp, 'settings'),
  },
  stdio: ['pipe', 'pipe', 'inherit'],
});
const ended = new Promise((done) => server.once('exit', done));
const api = async (name: string, input: object): Promise<any> =>
  (
    await fetch(`http://127.0.0.1:${port}/api/v1/${name}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(input),
    })
  ).json();

try {
  await new Promise((done) => server.stdout.once('data', done));
  // the whole preset as the program has it, then every file of it as the earlier version had it
  fs.mkdirSync(root);
  fs.writeFileSync(at('package.json'), '{ "devDependencies": { "vite": "8" } }\n');
  fs.writeFileSync(at('index.html'), '<link rel="stylesheet" href="/fonts/fonts.css" />\n');
  git(root, 'init', '-q', '-b', 'main');
  git(root, 'add', '-A');
  git(root, 'commit', '-q', '-m', 'start');
  const project: string = (await api('create_project', { path: root })).id;
  const write = async (name: string, input: object) => {
    const shown = await api(name, { project, ...input, dry_run: true });
    if (!shown.preview) throw new Error(`${name}: ${shown.code} ${shown.message}`);
    await api(name, { project, ...input, preview: shown.preview });
    return shown;
  };
  await write('create_design_system', { preset: 'office' });
  const older = git(ROOT, 'rev-parse', `${took}^{commit}`);
  const tar = path.join(temp, 'older.tar');
  git(ROOT, 'archive', '--format=tar', '-o', tar, older, 'src', 'public');
  const was = path.join(temp, 'older');
  fs.mkdirSync(was);
  execFileSync('tar', ['-xf', 'older.tar', '-C', 'older'], { cwd: temp });
  const VALUES = 'src/tokens/ui/tokens.raw.css';
  const valuesNow = fs.readFileSync(at(VALUES), 'utf8');
  const record = JSON.parse(fs.readFileSync(at('design-system.json'), 'utf8')) as {
    source: { commit: string };
    files: Record<string, { from: string; sha256: string }>;
  };
  let differs = 0;
  for (const [file, one] of Object.entries(record.files)) {
    const old = path.join(was, ...one.from.split('/'));
    if (fs.existsSync(old)) {
      const then = sha(fs.readFileSync(old));
      if (then !== one.sha256) differs += 1;
      fs.copyFileSync(old, at(file));
      one.sha256 = then;
    } else {
      differs += 1;
      fs.rmSync(at(file));
      delete record.files[file];
    }
  }
  const now = record.source.commit;
  record.source.commit = older;
  fs.writeFileSync(at('design-system.json'), JSON.stringify(record, null, 2) + '\n');
  // what one person made of it
  const mine = fs
    .readFileSync(at(VALUES), 'utf8')
    .replace(/--raw-light-accent: #[0-9a-f]+/i, '--raw-light-accent: #123456');
  if (!mine.includes('#123456')) throw new Error(`no --raw-light-accent in ${VALUES}`);
  fs.writeFileSync(at(VALUES), mine);

  const { preset } = await api('get_project', { project });
  ok(
    preset.id === 'office' && !preset.problem,
    `the preset a project of ${took} came from is known`,
  );
  ok(
    preset.update === differs > 0,
    differs
      ? `and that it has a newer version: ${differs} files differ`
      : 'and that it has no newer version: no file differs',
  );
  const fresh = ['stat-row', 'person', 'side-nav', 'page-header', 'detail-panel'];
  ok(
    took !== 'v0.1.0' || fresh.every((one) => preset.new_parts.includes(one)),
    `with the parts that are new: ${preset.new_parts.join(', ')}`,
  );
  const shown = await write('update_design_system', { preset: 'office' });
  const files = (shown.kept ?? []).map((file: { path: string }) => file.path);
  ok(!files.length, "no file is taken for the person's: " + files.join(', '));
  const codes = shown.notes.map((note: { code: string }) => note.code).join(', ');
  ok(codes.includes('fonts_twice'), `what to know is told: ${codes}`);
  const after = fs.readFileSync(at(VALUES), 'utf8');
  ok(after.includes('--raw-light-accent: #123456'), 'the value changed by hand is kept');
  const value = /(--raw-light-accent: )#[0-9a-f]+/i;
  ok(
    after.replace(value, '$1') === valuesNow.replace(value, '$1'),
    'and the file around it is the one of now',
  );
  // every family the project had is still brought by the one stylesheet it loads, and no line was added for its parts
  const families = (folder: string, file = 'fonts.css'): string[] => {
    const css = fs.readFileSync(path.join(folder, file), 'utf8');
    const own = [...css.matchAll(/font-family: '([^']+)'/g)].map((one) => one[1]!);
    const brought = [...css.matchAll(/@import '([^']+)'/g)];
    return [...new Set([...own, ...brought.flatMap((one) => families(folder, one[1]))])].sort();
  };
  const [had, has] = [path.join(was, 'public/fonts'), at('public/fonts')].map((one) =>
    families(one),
  );
  ok(
    had!.length && had!.every((one) => has!.includes(one)),
    `the fonts are kept: ${has!.join(', ')}`,
  );
  const lines = fs
    .readFileSync(at('src/tokens/tokens.css'), 'utf8')
    .match(/^@import '\/fonts\/.*$/gm);
  ok(
    lines?.join() === "@import '/fonts/fonts.css';",
    `and loaded by one line: ${lines?.join(' ')}`,
  );
  const held = JSON.parse(fs.readFileSync(at('design-system.json'), 'utf8')) as typeof record;
  ok(
    held.source.commit === (differs ? now : older),
    differs ? 'the project is at the version of now' : 'the project stays at the version it took',
  );
  ok(
    (await api('get_project', { project })).preset.update === false,
    'and nothing is left to bring',
  );
} catch (error) {
  ok(false, String(error).slice(0, 600));
} finally {
  server.stdin.end();
  await ended;
  fs.rmSync(temp, { recursive: true, force: true, maxRetries: 20, retryDelay: 300 });
}
console.log(`${n - fails.length} of ${n} ok`);
process.exit(fails.length ? 1 : 0);
