// What the program's server does with a look today, on throwaway projects in the temp folder (issue #750, question 1).
// Port and data folder are the trial's own. It writes nothing outside the temp folder and takes that away at the end.
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { ROOT } from '../../scripts/check/edge.ts';

const PORT = '47873';
const dir = mkdtempSync(path.join(tmpdir(), 'look-trial-'));
const make = (name: string) => {
  const root = path.join(dir, name);
  const files: Record<string, string> = {
    'package.json': '{"name":"trial"}',
    'index.html': '<!doctype html><html lang="ko"><div id="root"></div></html>',
    'src/tokens/tokens.css': '/* Design system: not set */\n:root {\n}\n',
    'src/tokens/tokens.ts': 'export const tokens = {} as const;\n',
    'src/components/.gitkeep': '',
    'src/lib/.gitkeep': '',
    'public/fonts/.gitkeep': '',
    'src/main.tsx': "import './tokens/tokens.css';\n",
  };
  for (const [f, text] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(root, f)), { recursive: true });
    writeFileSync(path.join(root, f), text);
  }
  const git = (...a: string[]) =>
    execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', ...a], { cwd: root, stdio: 'ignore' });
  git('init', '-q');
  git('add', '-A');
  git('commit', '-qm', 'start');
  return root;
};
const server = spawn(process.execPath, ['server/src/main.ts', '--with-parent'], {
  cwd: ROOT,
  env: { ...process.env, DESIGN_SYSTEM_PORT: PORT, DESIGN_SYSTEM_DATA: path.join(dir, 'data') },
  stdio: ['pipe', 'pipe', 'inherit'],
});
const ended = new Promise((r) => server.once('exit', r));
try {
  await new Promise<void>((ok, no) => {
    server.stdout.on('data', (d) => String(d).includes('http') && ok());
    server.once('exit', () => no(new Error('the server ended')));
  });
  const call = async (name: string, input: object): Promise<any> =>
    (
      await fetch(`http://127.0.0.1:${PORT}/api/v1/${name}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(input),
      })
    ).json();
  const write = async (name: string, input: object) => {
    const p = await call(name, { ...input, dry_run: true });
    if (!p.preview) return p;
    return { shown: p, done: await call(name, { ...input, preview: p.preview }) };
  };
  const whole = make('whole');
  const a = await call('create_project', { path: whole });
  const project = a.project?.id ?? a.id;
  if (!project) console.log(JSON.stringify(a).slice(0, 600));
  const all = await write('create_design_system', { project, preset: 'office' });
  console.log('whole preset: files', all.shown?.files.length, JSON.stringify(all.done ?? all).slice(0, 200));
  const look = 'src/tokens/ui/themes/neobrutalism.css';
  console.log('  look file there:', existsSync(path.join(whole, look)));
  console.log('  index.html untouched:', !readFileSync(path.join(whole, 'index.html'), 'utf8').includes('data-theme'));
  const log = await call('list_activity', { project });
  const entry = log.activity?.[0] ?? log.entries?.[0] ?? log[0];
  console.log('  undo of it:', JSON.stringify(await call('undo_write', { project, write: entry?.id, dry_run: true })).slice(0, 300));
  console.log('  value of the look can be changed:', JSON.stringify(await call('update_value', { project, changes: [{ name: '--color-cta', value: '#0044cc', theme: 'neobrutalism' }], dry_run: true })).slice(0, 260));
  const one = make('one');
  const b = await call('create_project', { path: one });
  const p1 = b.project?.id ?? b.id;
  await write('create_design_system', { project: p1 });
  const part = await write('create_part', { project: p1, preset: 'office', part: 'switch' });
  const css = readFileSync(path.join(one, 'src/tokens/tokens.css'), 'utf8');
  console.log('one part: files', part.shown?.files.length ?? JSON.stringify(part).slice(0, 300));
  console.log('  look values came:', css.includes("data-theme='neobrutalism'"), ' look file:', existsSync(path.join(one, look)), " the look's own rule for a switch:", css.includes("'] .ui-switch"));
  console.log(
    "  the look's rules that are no values (the tab bar's height) came:",
    css.includes('height: 4rem'),
  );
} finally {
  server.stdin.end();
  await ended;
  rmSync(dir, { recursive: true, force: true });
}
