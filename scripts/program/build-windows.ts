// Builds the program for Windows into release/windows: the folder it runs from (app), and with --installer the
// installer of one person and the portable zip (docs/adr/ADR-006-releases-on-github.md, ADR-010).
//
//   node scripts/program/build-windows.ts [--installer [--after-release]] [--keep-program]
//
// --after-release also makes the small update from the latest release, when there is one.
// --keep-program takes release/program as it stands instead of building it again. Needs the .NET SDK 8.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { REPOSITORY } from './appcast.ts';
import { buildProgram, fresh, PROGRAM, RELEASE, ROOT, run } from './build-server.ts';
import { fetched, licenceIn, writeNotices } from './notices.ts';

const SHELL = path.join(ROOT, 'desktop', 'windows');
const OUT = path.join(RELEASE, 'windows');
const APP = path.join(OUT, 'app');
const { version } = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')) as {
  version: string;
};

if (process.platform !== 'win32') throw new Error('the Windows program is built on Windows');
if (!process.argv.includes('--keep-program')) buildProgram();

run('dotnet', [
  'build',
  path.join(SHELL, 'DesignSystem.Desktop.csproj'),
  // what packages.lock.json names and nothing newer
  ...['-c', 'Release', `-p:Version=${version}`, '-p:RestoreLockedMode=true'],
  ...['--nologo', '-v', 'minimal'],
]);
fresh(OUT);
const built = path.join(ROOT, '.build', 'windows', 'bin');
fs.cpSync(built, APP, { recursive: true, filter: (file) => !/\.(pdb|xml)$/.test(file) });
fs.cpSync(PROGRAM, path.join(APP, 'program'), { recursive: true });
/** Every package the window is built on, as the build took them. */
const { libraries } = JSON.parse(
  fs.readFileSync(path.join(ROOT, '.build', 'windows', 'obj', 'project.assets.json'), 'utf8'),
) as { libraries: Record<string, { type: string; path: string }> };
const packages = process.env.NUGET_PACKAGES ?? path.join(os.homedir(), '.nuget', 'packages');
await writeNotices(
  APP,
  await Promise.all(
    Object.entries(libraries)
      .filter(([name]) => !name.startsWith('Microsoft.NETFramework.ReferenceAssemblies'))
      .map(([name, { path: at }]) =>
        name.startsWith('Velopack/')
          ? fetched(
              name,
              `https://raw.githubusercontent.com/velopack/${name.toLowerCase()}/LICENSE`,
            )
          : { name, text: licenceIn(path.join(packages, at)) },
      ),
  ),
);
console.log(`built ${path.relative(ROOT, APP)}`);

if (process.argv.includes('--installer')) {
  run('dotnet', ['tool', 'restore'], SHELL);
  const installer = path.join(OUT, 'installer');
  if (process.argv.includes('--after-release'))
    try {
      run(
        'dotnet',
        ['vpk', 'download', 'github', '--repoUrl', REPOSITORY, '--outputDir', installer],
        SHELL,
      );
    } catch {
      console.warn('no release to make a small update from');
    }
  // The id names the folder of the installation, which removing the program deletes: never that of the settings.
  run(
    'dotnet',
    [
      ...['vpk', 'pack', '--packId', 'DesignSystem.App', '--packVersion', version],
      ...['--packDir', APP, '--mainExe', 'DesignSystem.exe', '--runtime', 'win-x64'],
      ...['--packTitle', 'Design System', '--packAuthors', 'hongikarchi'],
      ...['--icon', path.join(SHELL, 'assets', 'app.ico'), '--outputDir', installer],
    ],
    SHELL,
  );
  // a release tells of its own files only; what came before is told by the releases before it
  const list = path.join(installer, 'releases.win.json');
  const feed = JSON.parse(fs.readFileSync(list, 'utf8')) as { Assets: { Version: string }[] };
  feed.Assets = feed.Assets.filter((one) => one.Version === version);
  fs.writeFileSync(list, JSON.stringify(feed));
  console.log(`built ${path.relative(ROOT, installer)}`);
}
