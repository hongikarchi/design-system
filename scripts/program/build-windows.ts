// Builds the program for Windows into release/windows: the folder it runs from (app), and with --installer the
// installer of one person and the portable zip (docs/adr/ADR-006-releases-on-github.md, ADR-010).
//
//   node scripts/program/build-windows.ts [--installer [--after-release]] [--keep-program]
//
// --after-release also makes the small update from the latest release, when there is one.
// --keep-program takes release/program as it stands instead of building it again.
// Needs the .NET SDK 8, for vpk.
import fs from 'node:fs';
import path from 'node:path';
import { REPOSITORY } from './appcast.ts';
import { buildProgram, buildWindow, fresh, PROGRAM, RELEASE, ROOT, run } from './build-server.ts';
import { writeNotices } from './notices.ts';

const TOOLS = path.join(ROOT, 'desktop');
const OUT = path.join(RELEASE, 'windows');
const APP = path.join(OUT, 'app');
const { version } = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')) as {
  version: string;
};

if (process.platform !== 'win32') throw new Error('the Windows program is built on Windows');
if (!process.argv.includes('--keep-program')) buildProgram();

fresh(OUT);
fs.mkdirSync(APP);
buildWindow(version, path.join(APP, 'DesignSystem.exe'));
fs.cpSync(PROGRAM, path.join(APP, 'program'), { recursive: true });
await writeNotices(APP);
console.log(`built ${path.relative(ROOT, APP)}`);

if (process.argv.includes('--installer')) {
  // vpk, in the version that goes with the velopack crate of desktop/Cargo.toml
  run('dotnet', ['tool', 'restore'], TOOLS);
  const installer = path.join(OUT, 'installer');
  if (process.argv.includes('--after-release'))
    try {
      run(
        'dotnet',
        ['vpk', 'download', 'github', '--repoUrl', REPOSITORY, '--outputDir', installer],
        TOOLS,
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
      ...['--icon', path.join(TOOLS, 'assets', 'app.ico'), '--outputDir', installer],
    ],
    TOOLS,
  );
  // a release tells of its own files only; what came before is told by the releases before it
  const list = path.join(installer, 'releases.win.json');
  const feed = JSON.parse(fs.readFileSync(list, 'utf8')) as { Assets: { Version: string }[] };
  feed.Assets = feed.Assets.filter((one) => one.Version === version);
  fs.writeFileSync(list, JSON.stringify(feed));
  console.log(`built ${path.relative(ROOT, installer)}`);
}
