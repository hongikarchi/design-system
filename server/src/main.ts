import { homedir } from 'node:os';
import path from 'node:path';
import { MCP_PATH, PORT } from '../../contracts/operations.ts';
import { startScreenOnly, startServer } from './http.ts';
import { createProgram } from './program.ts';
import { PAGE } from './resources.ts';

// Starts the program's server. DESIGN_SYSTEM_PORT and DESIGN_SYSTEM_DATA give a second copy (another worktree, a trial)
// a port and a settings folder of its own. With --with-parent the server ends when the program that started it does: its
// input closes then, also when that program was killed. The program's window (desktop/) reads the address from the line
// this prints.

/** Where the program keeps its own settings on this PC. */
function settingsFolder(): string {
  if (process.env.DESIGN_SYSTEM_DATA) return path.resolve(process.env.DESIGN_SYSTEM_DATA);
  if (process.platform === 'darwin')
    return path.join(homedir(), 'Library', 'Application Support', 'design-system');
  return path.join(
    process.env.LOCALAPPDATA ?? path.join(homedir(), 'AppData', 'Local'),
    'design-system',
  );
}

// no top-level await: packed, this is one CommonJS script
async function main(): Promise<void> {
  const port = Number(process.env.DESIGN_SYSTEM_PORT) || PORT;
  const program = createProgram(settingsFolder());
  const withParent = process.argv.includes('--with-parent');
  const started = await startServer(program, port, PAGE).catch((error: NodeJS.ErrnoException) => {
    if (error.code !== 'EADDRINUSE') throw error;
    console.error(`Port ${port} is taken by another program: AI access is off until it is free.`);
    // the window opens all the same and says why (docs/SPEC.md, "Installing and running")
    return PAGE && withParent ? startScreenOnly(PAGE, port) : null;
  });
  if (!started) {
    process.exitCode = 1;
    return;
  }
  const { url, close } = started;
  if (withParent)
    process.stdin
      .on('close', () => {
        // a write that has begun is finished: it changes all its files or none
        void program.writes
          .settled()
          .then(close)
          .finally(() => process.exit());
      })
      .resume();
  console.log(`design-system: ${url} (agents: http://127.0.0.1:${port}${MCP_PATH})`);
}
main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
