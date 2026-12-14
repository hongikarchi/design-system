// Builds the program without its window into release/program: the server as one executable that needs no Node on the PC
// (Node's single executable application), and beside it what it brings: page/ (the built screens) and preset/ (the
// office preset as a git repository with its history, from which an older version's values are read).
//
//   node scripts/program/build-server.ts
//
// build-windows.ts and build-mac.ts put the window around it. The runtime packed is the one that runs this script.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';

export const ROOT = path.resolve(import.meta.dirname, '..', '..');
export const RELEASE = path.join(ROOT, 'release');
/** What build-server.ts makes: the executable, `page` and `preset`. */
export const PROGRAM = path.join(RELEASE, 'program');
export const SERVER =
  process.platform === 'win32' ? 'design-system-server.exe' : 'design-system-server';
const WORK = path.join(ROOT, '.build', 'server');
/** The preset's files that are not named by its map: the map itself and the catalogue the screens draw from. */
const ALSO = ['design-system.map.json', 'src/lib/catalog/catalog.json'];

export const run = (command: string, args: string[], cwd = ROOT): void =>
  void execFileSync(command, args, { cwd, stdio: 'inherit', windowsHide: true });

/** Empties a folder of the build and makes it anew. */
export function fresh(folder: string): void {
  if (!/[\\/](release|\.build)[\\/]/.test(folder + path.sep))
    throw new Error(`not a build folder: ${folder}`);
  fs.rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  fs.mkdirSync(folder, { recursive: true });
}

async function buildServer(): Promise<void> {
  fresh(WORK);
  const main = path.join(WORK, 'main.cjs');
  await build({
    entryPoints: [path.join(ROOT, 'server', 'src', 'main.ts')],
    outfile: main,
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node22',
    legalComments: 'none',
    // the folder of a packed module means nothing: resources.ts asks first whether it is packed
    logOverride: { 'empty-import-meta': 'silent' },
  });
  const blob = path.join(WORK, 'server.blob');
  const config = path.join(WORK, 'sea.json');
  fs.writeFileSync(
    config,
    JSON.stringify({
      main,
      output: blob,
      disableExperimentalSEAWarning: true,
      useCodeCache: false,
    }),
  );
  run(process.execPath, ['--experimental-sea-config', config]);
  const target = path.join(PROGRAM, SERVER);
  fs.copyFileSync(process.execPath, target);
  fs.chmodSync(target, 0o755);
  // Node's own signature no longer fits once the script is inside: it is taken off first
  if (process.platform === 'darwin') run('codesign', ['--remove-signature', target]);
  else {
    const tool = signtool();
    if (tool) run(tool, ['remove', '/s', target]);
    else if (process.env.CI) throw new Error('signtool.exe (Windows SDK) is not here');
    else
      console.warn("signtool.exe is not here: the executable keeps Node's signature, now invalid");
  }
  run(process.execPath, [
    path.join(ROOT, 'node_modules', 'postject', 'dist', 'cli.js'),
    target,
    'NODE_SEA_BLOB',
    blob,
    '--sentinel-fuse',
    'NODE_SEA_FUSE_fce680ab2cc467b6e072b8b5df1996b2',
    ...(process.platform === 'darwin' ? ['--macho-segment-name', 'NODE_SEA'] : []),
  ]);
  // Apple silicon runs nothing unsigned: for this machine only, without a developer's name
  if (process.platform === 'darwin') run('codesign', ['--sign', '-', '--force', target]);
}

/** The newest signtool.exe of the Windows SDK, or the one SIGNTOOL names. */
function signtool(): string | undefined {
  const kits = path.join(process.env['ProgramFiles(x86)'] ?? '', 'Windows Kits', '10', 'bin');
  const versions = fs.existsSync(kits)
    ? fs.readdirSync(kits).filter((name) => /^10\.\d+\.\d+\.\d+$/.test(name))
    : [];
  return [
    process.env.SIGNTOOL,
    ...versions
      .sort((a, b) => b.localeCompare(a, 'en', { numeric: true }))
      .map((name) => path.join(kits, name, 'x64', 'signtool.exe')),
  ].find((file) => file && fs.existsSync(file));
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

/** The preset at the commit that is built, checked out as far as the program reads it, with every commit before it. */
function buildPreset(): void {
  const folder = path.join(PROGRAM, 'preset');
  fs.mkdirSync(folder);
  const git = (...args: string[]): string =>
    execFileSync('git', ['-C', folder, ...args], { encoding: 'utf8', windowsHide: true }).trim();
  const commit = execFileSync('git', ['-C', ROOT, 'rev-parse', 'HEAD'], {
    encoding: 'utf8',
  }).trim();
  if (
    execFileSync('git', ['-C', ROOT, 'rev-parse', '--is-shallow-repository'], {
      encoding: 'utf8',
    }).trim() === 'true'
  )
    throw new Error('the history is cut short: an older version of the preset could not be read');
  git('init', '--quiet', '--initial-branch=main', '--template=');
  for (const [name, value] of [
    ['core.hideDotFiles', 'false'],
    ['core.autocrlf', 'false'],
    ['core.logAllRefUpdates', 'false'],
    ['gc.auto', '0'],
  ])
    git('config', name!, value!);
  // every commit, with the files of all but the examples: those are a project's, and nothing here reads them
  const objects = [
    ['--filter=blob:none', commit],
    [commit, '--', '.', ':(exclude)examples'],
  ].flatMap((what) =>
    execFileSync('git', ['-C', ROOT, 'rev-list', '--objects', ...what], {
      encoding: 'utf8',
      maxBuffer: 256 * 1024 * 1024,
    })
      .split('\n')
      .map((line) => line.split(' ')[0]!)
      .filter(Boolean),
  );
  const packs = path.join(folder, '.git', 'objects', 'pack');
  fs.mkdirSync(packs, { recursive: true });
  execFileSync('git', ['-C', ROOT, 'pack-objects', '--quiet', path.join(packs, 'pack')], {
    input: [...new Set(objects)].join('\n') + '\n',
    maxBuffer: 256 * 1024 * 1024,
  });
  const map = JSON.parse(
    fs.readFileSync(path.join(ROOT, 'design-system.map.json'), 'utf8'),
  ) as Record<string, Record<string, string>>;
  const read = [...Object.values(map).flatMap((entries) => Object.keys(entries)), ...ALSO];
  git('sparse-checkout', 'set', '--no-cone', ...read.map((one) => '/' + one));
  // git complains of every example it does not find, and goes on: the status below tells whether all is there
  execFileSync('git', ['-C', folder, 'checkout', '--quiet', '-B', 'main', commit], {
    stdio: ['ignore', 'ignore', 'ignore'],
    windowsHide: true,
  });
  // git keeps its packs read-only, and an update could then not replace them
  for (const entry of fs.readdirSync(path.join(folder, '.git'), {
    recursive: true,
    withFileTypes: true,
  }))
    if (entry.isFile()) fs.chmodSync(path.join(entry.parentPath, entry.name), 0o644);
  if (git('status', '--porcelain'))
    throw new Error('the packed preset is not as its commit has it');
  console.log(`preset: ${commit.slice(0, 7)}, ${git('rev-list', '--count', 'HEAD')} commits`);
}

export async function buildProgram(): Promise<void> {
  fresh(PROGRAM);
  await buildServer();
  buildPage();
  buildPreset();
}

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  await buildProgram();
  console.log(`built ${path.relative(ROOT, PROGRAM)}`);
}
