// Builds the program for Windows into release/windows: the folder it runs from (app), and with --installer the
// installer of one person and the portable zip (docs/adr/ADR-006-releases-on-github.md, ADR-010).
//
//   node scripts/program/build-windows.ts [--installer] [--keep-program]
//
// --keep-program takes release/program as it stands instead of building it again. Needs the .NET SDK 8.
import fs from 'node:fs';
import path from 'node:path';
import { buildProgram, fresh, PROGRAM, RELEASE, ROOT, run } from './build-server.ts';

const SHELL = path.join(ROOT, 'desktop', 'windows');
const OUT = path.join(RELEASE, 'windows');
const APP = path.join(OUT, 'app');
const { version } = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')) as {
  version: string;
};

if (process.platform !== 'win32') throw new Error('the Windows program is built on Windows');
if (!process.argv.includes('--keep-program')) await buildProgram();

run('dotnet', [
  'build',
  path.join(SHELL, 'DesignSystem.Desktop.csproj'),
  ...['-c', 'Release', `-p:Version=${version}`, '--nologo', '-v', 'minimal'],
]);
fresh(OUT);
const built = path.join(ROOT, '.build', 'windows', 'bin');
fs.cpSync(built, APP, { recursive: true, filter: (file) => !/\.(pdb|xml)$/.test(file) });
fs.cpSync(PROGRAM, path.join(APP, 'program'), { recursive: true });
console.log(`built ${path.relative(ROOT, APP)}`);

if (process.argv.includes('--installer')) {
  run('dotnet', ['tool', 'restore'], SHELL);
  // The id names the folder of the installation, which removing the program deletes: never that of the settings.
  run(
    'dotnet',
    [
      ...['vpk', 'pack', '--packId', 'DesignSystem.App', '--packVersion', version],
      ...['--packDir', APP, '--mainExe', 'DesignSystem.exe', '--runtime', 'win-x64'],
      ...['--packTitle', 'Design System', '--packAuthors', 'hongikarchi'],
      ...[
        '--icon',
        path.join(SHELL, 'assets', 'app.ico'),
        '--outputDir',
        path.join(OUT, 'installer'),
      ],
    ],
    SHELL,
  );
  console.log(`built ${path.relative(ROOT, path.join(OUT, 'installer'))}`);
}
