// The page of a check, bundled: React components, the registry and stylesheets, as they are in src/.
import path from 'node:path';
import { build } from 'esbuild';
import { ROOT } from './edge.ts';

/** `contents` is a module as text that imports from the repository's root. Gives back what was made of it, by ending:
    `.js` and `.css`. */
export async function bundled(contents: string): Promise<(ext: string) => string> {
  const built = await build({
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
