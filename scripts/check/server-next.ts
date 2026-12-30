// The server the program runs, in Rust, and the one in Node it is held against for as long as that is there
// (docs/rust-server.md, "The swap").
// Without Cargo it fails and says so.
//   node scripts/check/server-next.ts cargo     its own checks, as structure.json names them
//   node scripts/check/server-next.ts tests     what the tests of server/ ask, asked of it as it is given out
//   node scripts/check/server-next.ts answers   every answer, on the folders the Node server works on
//   node scripts/check/server-next.ts files     every answer and every file written, each server on a copy of its own
import { spawnSync, type SpawnSyncOptions } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { BUILD, BUILT, ENV, FOLDER, KEPT, MISSING } from '../program/rust-server.ts';
import { ROOT } from './edge.ts';

function run(exe: string, args: string[], cwd: string, more: SpawnSyncOptions = {}): void {
  const { status, signal } = spawnSync(exe, args, { cwd, env: ENV, stdio: 'inherit', ...more });
  if (status === 0) return;
  console.log(`FAIL ${path.basename(exe)} ${args.join(' ')}: ended with ${status ?? signal}`);
  process.exit(1);
}
const answers = (...args: string[]): void =>
  run(process.execPath, [path.join(import.meta.dirname, 'server-answers.ts'), ...args], ROOT);

const [way] = process.argv.slice(2);
if (spawnSync('cargo', ['--version'], { cwd: FOLDER, env: ENV }).status !== 0) {
  console.log(`FAIL ${MISSING}`);
  process.exit(1);
}
if (way !== 'cargo' && !KEPT) run('cargo', BUILD, FOLDER);
if (way === 'cargo') {
  const { parts } = JSON.parse(fs.readFileSync(path.join(ROOT, 'structure.json'), 'utf8')) as {
    parts: { root: string; check: string[] }[];
  };
  for (const check of parts.find(({ root }) => root === 'server-next')!.check) {
    const [exe, ...args] = check.split(' ');
    run(exe!, args, FOLDER);
  }
  console.log('OK');
} else if (way === 'tests') {
  // npm is npm.cmd on Windows, which only a shell starts
  const env = { ...ENV, DESIGN_SYSTEM_SERVER: BUILT };
  run('npm test', [], path.join(ROOT, 'server'), { env, shell: true });
  console.log('OK');
} else if (way === 'answers') answers('--beside', BUILT);
else answers('--server', BUILT, '--against', path.join(ROOT, 'server', 'src', 'main.ts'));
