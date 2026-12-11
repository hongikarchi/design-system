// Fails when public/lib/design-system.js differs from a fresh build of src/lib (npm run build:lib), so that the
// tracked file a deck loads is always what the sources say.
//   node scripts/check-lib.ts
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tracked = path.join(root, 'public', 'lib', 'design-system.js');
const out = fs.mkdtempSync(path.join(os.tmpdir(), 'design-system-lib-'));
try {
  execFileSync(
    process.execPath,
    [
      path.join(root, 'node_modules', 'vite', 'bin', 'vite.js'),
      'build',
      '--config',
      'vite-lib.config.ts',
      '--logLevel',
      'error',
    ],
    {
      cwd: root,
      env: { ...process.env, LIB_OUT_DIR: out },
      stdio: ['ignore', 'ignore', 'inherit'],
    },
  );
  const fresh = fs.readFileSync(path.join(out, 'design-system.js'), 'utf8');
  const have: string | null = fs.existsSync(tracked) ? fs.readFileSync(tracked, 'utf8') : null;
  if (have !== fresh) {
    console.error(
      'public/lib/design-system.js is not the build of src/lib: run npm run build:lib and commit it.',
    );
    process.exitCode = 1;
  } else console.log('public/lib/design-system.js matches src/lib');
} finally {
  fs.rmSync(out, { recursive: true, force: true });
}
