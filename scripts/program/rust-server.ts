// How the program's server is built (server/, docs/rust-server.md), and its window like it (desktop/): for the packed
// program, for `npm run dev` and for the checks in the same way, so that Cargo builds it once.
import os from 'node:os';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
export const FOLDER = path.join(ROOT, 'server');
export const WINDOW = path.join(ROOT, 'desktop');

// rustup's own folder: a program that was started before Rust was installed does not know it yet
const CARGO = process.env.CARGO_HOME ?? path.join(os.homedir(), '.cargo');
export const ENV = {
  ...process.env,
  PATH: process.env.PATH + path.delimiter + path.join(CARGO, 'bin'),
};

/** What Cargo is asked. An executable names the folders it was built in, the account's name with them: other names are
    put in their place. Told to Cargo as a setting, which it joins to those of .cargo/config.toml. */
export const BUILD = [
  ...['build', '--release', '--locked', '--config'],
  `target.'cfg(all())'.rustflags=${JSON.stringify([`--remap-path-prefix=${CARGO}=cargo`, `--remap-path-prefix=${ROOT}=design-system`])}`,
];

/** The executable it makes. */
export const BUILT = path.join(
  path.resolve(FOLDER, process.env.CARGO_TARGET_DIR ?? '../.build/cargo'),
  'release',
  process.platform === 'win32' ? 'design-system-server.exe' : 'design-system-server',
);

/** Set where the executable of this very source is there already, as on GitHub, which keeps it from run to run
    (.github/workflows/checks.yml): the checks then do not have it built once more. */
export const KEPT = process.env.DESIGN_SYSTEM_BUILT === 'true';

export const MISSING =
  'Cargo is missing: install Rust with rustup (docs/rust-server.md, "A developer\'s PC")';
