// The served pages for the Playwright checks: the catalogue and the template viewer are React pages, opened through
// `vite preview` (decks still open from file://).
//
// run-all.ts builds the app once, starts one preview server and passes its address to every check in the environment
// variable DESIGN_SYSTEM_URL. A check run on its own finds no such variable: it then builds and starts its own server,
// stopped when the check ends.
//
//   import { page } from './served.ts';
//   await page('catalog', '?topic=form')      ->  http://127.0.0.1:<port>/?topic=form
//   await page('templates', '#cover/wide')    ->  http://127.0.0.1:<port>/templates#cover/wide
//
// A check that puts its own page together from parts needs no server: `bundled` gives it the script and the style.
import { spawn, type ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import net from 'node:net';
import path from 'node:path';
import * as esbuild from 'esbuild';
import { ROOT } from './edge.ts';
import { turn } from './turn.ts';

// node itself, so stopping it frees the port
const VITE = [path.join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js')];
export const ENV = 'DESIGN_SYSTEM_URL';
const PATHS = { catalog: '/', templates: '/templates' } as const;

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const s = net.createServer();
    s.on('error', reject);
    s.listen(0, '127.0.0.1', () => {
      const port = (s.address() as net.AddressInfo).port;
      s.close(() => resolve(port));
    });
  });
}

/** Build the app with the sample content (src/lib/program/api.ts): no check needs the program's server. Then start `vite preview` on a free port. */
export async function start(): Promise<{ proc: ChildProcess; url: string }> {
  await turn();
  const build = spawn(
    process.execPath,
    [...VITE, 'build', '--mode', 'sample', '--logLevel', 'error'],
    { cwd: ROOT, stdio: 'inherit' },
  );
  const [code] = (await once(build, 'exit')) as [number | null];
  if (code !== 0) throw new Error(`vite build ended with ${code}`);
  const port = await freePort();
  const proc = spawn(
    process.execPath,
    [...VITE, 'preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort'],
    // Vite ends when its input does: the pipe closes with this process, also when that is killed
    { cwd: ROOT, stdio: ['pipe', 'ignore', 'ignore'] },
  );
  (proc.stdin as unknown as { unref(): void }).unref();
  proc.unref(); // a check that started its own server may end without waiting for it
  const url = `http://127.0.0.1:${port}`;
  for (let i = 0; i < 150; i++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(1000) });
      await r.body?.cancel();
      return { proc, url };
    } catch {
      if (proc.exitCode !== null) break;
      await new Promise((r) => setTimeout(r, 200));
    }
  }
  stop(proc);
  throw new Error('vite preview did not answer at ' + url);
}

export function stop(proc: ChildProcess): void {
  if (proc.exitCode === null && proc.signalCode === null) proc.kill();
}

let base: string | undefined;

async function baseUrl(): Promise<string> {
  if (base === undefined) {
    base = (process.env[ENV] ?? '').replace(/\/+$/, '');
    if (!base) {
      const s = await start();
      base = s.url;
      process.on('exit', () => stop(s.proc));
    }
  }
  return base;
}

/** The address of a served page ("catalog" or "templates"), with its query and hash. */
export async function page(name: keyof typeof PATHS, rest = ''): Promise<string> {
  return (await baseUrl()) + PATHS[name] + rest;
}

/** A page's own script (tsx, its imports from the repository's root) with all it imports: `('.js')` gives the script,
    `('.css')` the style. */
export async function bundled(contents: string): Promise<(ext: string) => string> {
  const built = await esbuild.build({
    stdin: { contents, resolveDir: ROOT, loader: 'tsx' },
    bundle: true,
    write: false,
    outdir: ROOT,
    jsx: 'automatic',
    external: ['/fonts/*'],
    define: { 'process.env.NODE_ENV': '"production"' },
    logLevel: 'error',
  });
  return (ext) => built.outputFiles.find((f) => path.extname(f.path) === ext)!.text;
}
