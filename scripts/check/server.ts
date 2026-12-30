// The program's server (server/, docs/rust-server.md), checked as Cargo builds it for the program. Without Cargo it
// fails and says so.
//   node scripts/check/server.ts cargo     its own checks, as structure.json names them
//   node scripts/check/server.ts tests     what tests/server/ asks of it
//   node scripts/check/server.ts answers   every operation, both ways in (server-answers.ts)
import { spawnSync, type SpawnSyncOptions } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { BUILD, ENV, FOLDER, KEPT, MISSING } from '../program/rust-server.ts';
import { ROOT } from './edge.ts';

function run(exe: string, args: string[], cwd: string, more: SpawnSyncOptions = {}): void {
  const { status, signal } = spawnSync(exe, args, { cwd, env: ENV, stdio: 'inherit', ...more });
  if (status === 0) return;
  console.log(`FAIL ${path.basename(exe)} ${args.join(' ')}: ended with ${status ?? signal}`);
  process.exit(1);
}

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
  for (const check of parts.find(({ root }) => root === 'server')!.check) {
    const [exe, ...args] = check.split(' ');
    run(exe!, args, FOLDER);
  }
  console.log('OK');
} else if (way === 'tests') {
  // npm is npm.cmd on Windows, which only a shell starts
  run('npm run test:server', [], ROOT, { shell: true });
  console.log('OK');
} else run(process.execPath, [path.join(import.meta.dirname, 'server-answers.ts')], ROOT);
