// Builds the program without its window into release/program: the server as one executable (rust-server.ts), and beside
// it what it brings: page/ (the built screens) and preset/ (the office preset with the values of its earlier versions,
// pack-preset.ts).
//
//   node scripts/program/build-server.ts [--node-server]
//
// build-windows.ts and build-mac.ts put the window around it. With --node-server, given to any of the three, the server
// is the one in Node: the way back (docs/rust-server.md, "The swap").
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { buildNodeServer } from './node-server.ts';
import { packPreset } from './pack-preset.ts';
import { BUILD, BUILT, ENV, FOLDER } from './rust-server.ts';

export const ROOT = path.resolve(import.meta.dirname, '..', '..');
export const RELEASE = path.join(ROOT, 'release');
/** What build-server.ts makes: the executable, `page` and `preset`. */
export const PROGRAM = path.join(RELEASE, 'program');
export const SERVER =
  process.platform === 'win32' ? 'design-system-server.exe' : 'design-system-server';
/** Whether the program gets the server in Node. */
export const NODE_SERVER = process.argv.includes('--node-server');

export const run = (command: string, args: string[], cwd = ROOT): void =>
  void execFileSync(command, args, { cwd, stdio: 'inherit', windowsHide: true });

/** Empties a folder of the build and makes it anew. */
export function fresh(folder: string): void {
  if (!/[\\/](release|\.build)[\\/]/.test(folder + path.sep))
    throw new Error(`not a build folder: ${folder}`);
  fs.rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  fs.mkdirSync(folder, { recursive: true });
}

/** The server as Cargo makes it. */
function buildServer(target: string): void {
  execFileSync('cargo', BUILD, { cwd: FOLDER, env: ENV, stdio: 'inherit' });
  fs.copyFileSync(BUILT, target);
  // Apple silicon runs nothing unsigned: for this machine only, without a developer's name
  if (process.platform === 'darwin') run('codesign', ['--sign', '-', '--force', target]);
}

function buildPage(): void {
  run(process.execPath, [
    path.join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js'),
    'build',
    '--logLevel',
    'warn',
    '--outDir',
    path.join(PROGRAM, 'page'),
    '--emptyOutDir',
  ]);
}

function buildPreset(): void {
  const folder = path.join(PROGRAM, 'preset');
  fs.mkdirSync(folder);
  const { version, versions } = packPreset(ROOT, folder);
  console.log(`preset: ${version.slice(0, 7)}, with the values of ${versions} versions`);
}

export async function buildProgram(): Promise<void> {
  fresh(PROGRAM);
  const target = path.join(PROGRAM, SERVER);
  if (NODE_SERVER) await buildNodeServer(target);
  else buildServer(target);
  buildPage();
  buildPreset();
}

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  await buildProgram();
  console.log(`built ${path.relative(ROOT, PROGRAM)}`);
}
