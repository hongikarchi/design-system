// The server in Rust while it is being made (docs/rust-server.md). Nothing of a release uses it, so only a change of it or
// of the contract asks for this (`npm run check:all -- --changed`, plan.ts).
//   node scripts/check/server-next.ts cargo     its own checks, as structure.json names them
//   node scripts/check/server-next.ts answers   builds it as it is given out, and holds it beside the Node server
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ROOT } from './edge.ts';

const FOLDER = path.join(ROOT, 'server-next');
/** A script that only one of the two servers reads: docs/rust-server.md, "Open". */
const ONLY_NODE_READS = 'src/flow.js';

// rustup's own folder: a program that was started before Rust was installed does not know it yet
process.env.PATH += path.delimiter + path.join(os.homedir(), '.cargo', 'bin');
function run(exe: string, args: string[], cwd: string): void {
  const { status } = spawnSync(exe, args, { cwd, stdio: 'inherit' });
  if (status === 0) return;
  console.log(`FAIL ${path.basename(exe)} ${args.join(' ')}`);
  process.exit(1);
}

if (spawnSync('cargo', ['--version'], { cwd: FOLDER }).status !== 0) {
  console.log(
    'FAIL Cargo is missing: install Rust with rustup (docs/rust-server.md, "A developer\'s PC")',
  );
  process.exit(1);
}
if (process.argv[2] === 'cargo') {
  const { parts } = JSON.parse(fs.readFileSync(path.join(ROOT, 'structure.json'), 'utf8')) as {
    parts: { root: string; check: string[] }[];
  };
  for (const check of parts.find(({ root }) => root === 'server-next')!.check) {
    const [exe, ...args] = check.split(' ');
    run(exe!, args, FOLDER);
  }
  console.log('OK');
} else {
  run('cargo', ['build', '--release'], FOLDER);
  const target = path.resolve(FOLDER, process.env.CARGO_TARGET_DIR ?? '../.build/cargo');
  const built = path.join(target, 'release', 'design-system-server');
  const answers = path.join(import.meta.dirname, 'server-answers.ts');
  const beside = process.platform === 'win32' ? `${built}.exe` : built;
  run(process.execPath, [answers, '--beside', beside, '--without', ONLY_NODE_READS], ROOT);
}
