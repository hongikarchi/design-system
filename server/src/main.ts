import { homedir } from 'node:os';
import path from 'node:path';
import { MCP_PATH, PORT } from '../../contracts/operations.ts';
import { startServer } from './http.ts';
import { createProgram } from './program.ts';

// Starts the program's server. DESIGN_SYSTEM_PORT and DESIGN_SYSTEM_DATA give a second copy (another worktree, a trial)
// a port and a settings folder of its own. With --with-parent the server ends when the program that started it does: its
// input closes then, also when that program was killed.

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

const port = Number(process.env.DESIGN_SYSTEM_PORT) || PORT;
try {
  const { url, close } = await startServer(createProgram(settingsFolder()), port);
  if (process.argv.includes('--with-parent'))
    process.stdin.on('close', () => void close().finally(() => process.exit())).resume();
  console.log(`design-system: ${url} (agents: ${url}${MCP_PATH})`);
} catch (error) {
  if ((error as NodeJS.ErrnoException).code !== 'EADDRINUSE') throw error;
  console.error(`Port ${port} is taken by another program: AI access is off until it is free.`);
  process.exitCode = 1;
}
