// Builds the program for macOS into release/mac: Design System.app, signed for running only (no Apple developer name),
// and the disk image and zip it is given out as (docs/adr/ADR-006-releases-on-github.md, ADR-010). On a Mac with Apple
// silicon and Xcode's command line tools.
//
//   node scripts/program/build-mac.ts [--rust-window]
//
// --rust-window puts the window of desktop/src into it in place of the one in Swift (ADR-013).
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { REPOSITORY, ARCHIVE } from './appcast.ts';
import {
  buildProgram,
  buildWindow,
  fresh,
  PROGRAM,
  RELEASE,
  ROOT,
  run,
  SERVER,
} from './build-server.ts';
import { licenceIn, writeNotices } from './notices.ts';

if (process.platform !== 'darwin') throw new Error('the macOS program is built on macOS');
const SHELL = path.join(ROOT, 'desktop', 'mac');
const OUT = path.join(RELEASE, 'mac');
const APP = path.join(OUT, 'Design System.app');
const CONTENTS = path.join(APP, 'Contents');
const { version } = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')) as {
  version: string;
};

const IN_RUST = process.argv.includes('--rust-window');
const EXECUTABLE = path.join(CONTENTS, 'MacOS', 'DesignSystem');

/** The window in Swift. Gives the folder that Sparkle.framework lies in, and the one with its licence. */
function buildOldWindow(): [string, string] {
  const swift = [
    ...['build', '-c', 'release', '--arch', 'arm64', '--package-path', SHELL],
    // what Package.resolved names and nothing newer
    ...['--scratch-path', path.join(ROOT, '.build', 'mac'), '--force-resolved-versions'],
  ];
  run('swift', swift);
  const bin = execFileSync('swift', [...swift, '--show-bin-path'], { encoding: 'utf8' }).trim();
  fs.copyFileSync(path.join(bin, 'DesignSystem'), EXECUTABLE);
  return [bin, path.join(ROOT, '.build', 'mac', 'checkouts', 'Sparkle')];
}

/** Sparkle as its makers give it out: this very file and no other. */
async function fetchSparkle(): Promise<[string, string]> {
  const VERSION = '2.11.0';
  const SHA256 = '34940e60a4f8a0b1c3bcbb8a6ecc15a0708b55d0b667e9a3bfc732df354bb89e';
  const answer = await fetch(
    `https://github.com/sparkle-project/Sparkle/releases/download/${VERSION}/Sparkle-${VERSION}.tar.xz`,
  );
  if (!answer.ok) throw new Error(`Sparkle ${VERSION}: ${answer.status}`);
  const packed = Buffer.from(await answer.arrayBuffer());
  if (createHash('sha256').update(packed).digest('hex') !== SHA256)
    throw new Error(`Sparkle ${VERSION} is not the file that was looked at`);
  const folder = path.join(ROOT, '.build', 'sparkle');
  fresh(folder);
  const file = path.join(folder, 'packed.tar.xz');
  fs.writeFileSync(file, packed);
  run('tar', ['-xf', file, '-C', folder]);
  return [folder, folder];
}

buildProgram();
fresh(OUT);
for (const folder of ['MacOS', 'Resources', 'Frameworks'])
  fs.mkdirSync(path.join(CONTENTS, folder), { recursive: true });
if (IN_RUST) buildWindow(version, EXECUTABLE);
const [sparkle, licence] = IN_RUST ? await fetchSparkle() : buildOldWindow();
// only programs may lie beside programs; what the server brings lies in Resources (server/src/resources.rs)
fs.copyFileSync(path.join(PROGRAM, SERVER), path.join(CONTENTS, 'MacOS', SERVER));
for (const folder of ['page', 'preset'])
  run('ditto', [path.join(PROGRAM, folder), path.join(CONTENTS, 'Resources', folder)]);
run('ditto', [
  path.join(sparkle, 'Sparkle.framework'),
  path.join(CONTENTS, 'Frameworks', 'Sparkle.framework'),
]);
await writeNotices(
  path.join(CONTENTS, 'Resources'),
  [{ name: 'Sparkle', text: licenceIn(licence) }],
  IN_RUST,
);
fs.copyFileSync(
  path.join(SHELL, 'assets', 'app.icns'),
  path.join(CONTENTS, 'Resources', 'app.icns'),
);

const info: Record<string, string | number | boolean> = {
  CFBundleIdentifier: 'com.hongikarchi.design-system',
  CFBundleName: 'Design System',
  CFBundleDisplayName: 'Design System',
  CFBundleExecutable: 'DesignSystem',
  CFBundlePackageType: 'APPL',
  CFBundleIconFile: 'app',
  CFBundleShortVersionString: version,
  CFBundleVersion: version,
  LSMinimumSystemVersion: '13.0',
  LSMultipleInstancesProhibited: true,
  NSHighResolutionCapable: true,
  // updates: looked for every six hours, put in place when the program ends
  SUFeedURL: `${REPOSITORY}/releases/latest/download/appcast.xml`,
  SUPublicEDKey: fs
    .readFileSync(path.join(SHELL, 'assets', 'sparkle-public-key.txt'), 'utf8')
    .trim(),
  SUEnableAutomaticChecks: true,
  SUAutomaticallyUpdate: true,
  SUScheduledCheckInterval: 21600,
};
const entries = Object.entries(info).map(([key, value]) => {
  const kind = typeof value === 'number' ? 'integer' : 'string';
  return `  <key>${key}</key>\n  ${typeof value === 'boolean' ? `<${value}/>` : `<${kind}>${value}</${kind}>`}`;
});
fs.writeFileSync(
  path.join(CONTENTS, 'Info.plist'),
  `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
${entries.join('\n')}
  <!-- the page comes from this Mac's own server, without https -->
  <key>NSAppTransportSecurity</key>
  <dict>
  <key>NSAllowsLocalNetworking</key>
  <true/>
  </dict>
</dict>
</plist>
`,
);
run('plutil', ['-lint', path.join(CONTENTS, 'Info.plist')]);
run('codesign', ['--force', '--deep', '--sign', '-', APP]);
run('codesign', ['--verify', '--deep', '--strict', APP]);

run('ditto', ['-c', '-k', '--keepParent', APP, path.join(OUT, ARCHIVE)]);
const image = path.join(ROOT, '.build', 'dmg');
fresh(image);
run('ditto', [APP, path.join(image, 'Design System.app')]);
fs.symlinkSync('/Applications', path.join(image, 'Applications'));
run('hdiutil', [
  ...['create', '-volname', 'Design System', '-srcfolder', image, '-ov', '-format', 'UDZO'],
  path.join(OUT, 'DesignSystem.dmg'),
]);
console.log(`built ${path.relative(ROOT, OUT)}`);
