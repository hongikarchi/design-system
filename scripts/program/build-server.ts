// Builds the program without its window into release/program: the server as one executable (rust-server.ts), and beside
// it what it brings: page/ (the built screens) and preset/ (the office preset with the values of its earlier versions,
// pack-preset.ts).
//
//   node scripts/program/build-server.ts
//
// build-windows.ts and build-mac.ts put the window around it.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { packPreset } from './pack-preset.ts';
import { BUILD, BUILT, ENV, FOLDER, WINDOW } from './rust-server.ts';

export const ROOT = path.resolve(import.meta.dirname, '..', '..');
export const RELEASE = path.join(ROOT, 'release');
/** What build-server.ts makes: the executable, `page` and `preset`. */
export const PROGRAM = path.join(RELEASE, 'program');
export const SERVER =
  process.platform === 'win32' ? 'design-system-server.exe' : 'design-system-server';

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

/** The window as Cargo makes it (desktop/), which says that it is this version. `trialKey`: it trusts updates signed
    with that key only, and is given to nobody. */
export function buildWindow(version: string, target: string, trialKey?: string): void {
  if (process.env.DESIGN_SYSTEM_TRIAL_KEY)
    throw new Error('DESIGN_SYSTEM_TRIAL_KEY is set: a check gives it to its own window only');
  const env = {
    ...ENV,
    DESIGN_SYSTEM_VERSION: version,
    MACOSX_DEPLOYMENT_TARGET: '13.0',
    ...(trialKey && { DESIGN_SYSTEM_TRIAL_KEY: trialKey }),
  };
  execFileSync('cargo', BUILD, { cwd: WINDOW, env, stdio: 'inherit' });
  const name = path.basename(target);
  fs.copyFileSync(path.join(ROOT, '.build', 'window', 'release', name), target);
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

export function buildProgram(): void {
  fresh(PROGRAM);
  buildServer(path.join(PROGRAM, SERVER));
  buildPage();
  buildPreset();
}

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  buildProgram();
  console.log(`built ${path.relative(ROOT, PROGRAM)}`);
}
