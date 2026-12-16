import path from 'node:path';
import { withoutComments } from './css.ts';
import { contentOf, textFactOf } from './contents.ts';
import { posix, textOf } from './files.ts';

/* Which files of a project a file imports. It decides whether a part is used, and a part nobody uses may be deleted,
   so a doubt counts as a use: an address that is neither a file here nor a package the project names is matched by
   its end. */

/** Gives the files of the project that a file imports. */
export type ImportReader = (file: string) => string[];

const SUFFIXES = [
  '',
  '.ts',
  '.tsx',
  '.mts',
  '.js',
  '.jsx',
  '.mjs',
  '.d.ts',
  '.css',
  '.scss',
].concat(['ts', 'tsx', 'js', 'jsx', 'mjs', 'css', 'scss'].map((ending) => `/index.${ending}`));

/** The addresses a script, a stylesheet or a page loads. */
function addresses(file: string, text: string, sure: boolean): string[] {
  const all = (...patterns: RegExp[]): string[] =>
    patterns.flatMap((re) => [...text.matchAll(re)].map((m) => m[1]!));
  const css = [
    /@(?:import|use|forward)\s+(?:url\(\s*)?['"]?([^'")\s;]+)/g,
    /url\(\s*['"]?([^'")\s]+)/g,
  ];
  if (/\.(css|scss|sass|less)$/i.test(file)) {
    text = withoutComments(text);
    return all(...css);
  }
  return all(
    /\bfrom\s*['"]([^'"\n]+)['"]/g,
    /\bimport\s*['"]([^'"\n]+)['"]/g,
    /\b(?:import|require|require\.resolve)\(\s*(?:\/\*[\s\S]*?\*\/\s*)?['"`]([^'"`\n]+)['"`]/g,
    /\bnew URL\(\s*['"`]([^'"`\n]+)['"`]\s*,\s*import\.meta\.url/g,
    /\bvi\.mock\(\s*['"`]([^'"`\n]+)['"`]/g,
    /\b(?:src|href)\s*=\s*["']([^"'\n]+)["']/g,
    // A build script may only name the file it copies, without importing it.
    ...(sure ? [] : [/['"`]([^'"`\n?#]+\.\w+)(?:[?#][^'"`\n]*)?['"`]/g]),
    ...(/\.(vue|svelte|html?)$/i.test(file) ? css : []),
  );
}

/** The patterns of `import.meta.glob`, one or a list. */
const globs = (text: string): string[] =>
  [...text.matchAll(/import\.meta\.glob(?:<[^(]*>)?\(\s*(\[[^\]]*\]|['"`][^'"`]+['"`])/g)].flatMap(
    (m) => [...m[1]!.matchAll(/['"`]([^'"`]+)['"`]/g)].map((one) => one[1]!),
  );

function globToRegex(glob: string): RegExp {
  const source = glob
    .replace(/[.+^$()|[\]\\]/g, '\\$&')
    .replace(/\*\*\/|\*\*|\*|\?/g, (m) =>
      m === '**/' ? '(?:.*/)?' : m === '**' ? '.*' : m === '*' ? '[^/]*' : '[^/]',
    )
    .replace(/\{([^}]*)\}/g, (_, list: string) => `(?:${list.replaceAll(',', '|')})`);
  return new RegExp(`^${source}$`);
}

/** JSON with comments and trailing commas, as a tsconfig may be; null when it does not parse. */
function readLoose(root: string, file: string): Record<string, unknown> | null {
  const text = textOf(contentOf(root, file) ?? Buffer.alloc(0)) ?? '';
  const bare = text
    .replace(/("(?:\\.|[^"\\])*")|\/\/[^\n]*|\/\*[\s\S]*?\*\//g, '$1')
    .replace(/("(?:\\.|[^"\\])*")|,(?=\s*[}\]])/g, '$1');
  try {
    return JSON.parse(bare) as Record<string, unknown>;
  } catch {
    return null;
  }
}

/** The short names a project gives its folders in tsconfig's `paths`: what stands before the star, and where it leads. */
function aliases(
  root: string,
  files: Set<string>,
): { name: string; star: boolean; to: string[] }[] {
  return [...files]
    .filter((file) => /^(tsconfig[\w.-]*|jsconfig)\.json$/.test(file))
    .flatMap((file) => {
      const options = readLoose(root, file)?.compilerOptions as
        { baseUrl?: string; paths?: Record<string, string[]> } | undefined;
      const base = posix(options?.baseUrl ?? '.');
      return Object.entries(options?.paths ?? {}).map(([name, to]) => ({
        name: name.replace(/\*$/, ''),
        star: name.endsWith('*'),
        to: to.map((one) => path.posix.join(base, one.replace(/\*$/, ''))),
      }));
    });
}

/** Gives the files of the project that an address in a file leads to: one, none, or every likely one in doubt. */
export type AddressReader = (from: string, address: string) => string[];

/** Follows the addresses of a project whose files are these (each from its root). With `sure` a doubt is left
    out: what a file needs is asked then, not what it may use. */
export function readAddresses(
  root: string,
  projectFiles: string[],
  { sure = false } = {},
): AddressReader {
  const files = new Set([...projectFiles, 'tsconfig.json', 'jsconfig.json']);
  const named = aliases(root, files);
  const manifest = readLoose(root, 'package.json') ?? {};
  const packages = new Set(
    ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies'].flatMap((key) =>
      Object.keys((manifest[key] as object | undefined) ?? {}),
    ),
  );
  const isPackage = (address: string): boolean =>
    address.startsWith('node:') ||
    packages.has(
      address
        .split('/')
        .slice(0, address.startsWith('@') ? 2 : 1)
        .join('/'),
    );

  /** Every file by each of its ends: `c.ts`, `b/c.ts`, `a/b/c.ts`. Made when the first address is in doubt. */
  let ends: Map<string, string[]> | undefined;
  const endings = (): Map<string, string[]> => {
    if (ends) return ends;
    ends = new Map();
    for (const file of projectFiles)
      for (let at = 0; at >= 0; at = file.indexOf('/', at) + 1 || -1) {
        const end = file.slice(at);
        const same = ends.get(end);
        if (same) same.push(file);
        else ends.set(end, [file]);
      }
    return ends;
  };

  /** The file an exact path names; a `.js` in TypeScript may stand for the `.ts` beside it. */
  const at = (file: string): string | null => {
    const bare = file.replace(/\.([cm]?)jsx?$/, '');
    for (const base of bare === file ? [file] : [file, bare])
      for (const suffix of SUFFIXES) if (files.has(base + suffix)) return base + suffix;
    return null;
  };

  // A build may put a file under another folder. Prefer the longest matching tail;
  // a file name alone can point to several parts. Never guess a dependency this way.
  const built = (address: string): string[] => {
    if (sure || !path.posix.extname(address)) return [];
    const clean = posix(address);
    for (let at = 0; at >= 0; at = clean.indexOf('/', at) + 1 || -1) {
      const matches = endings().get(clean.slice(at));
      if (matches) return matches;
    }
    return [];
  };

  return (from, address) => {
    const clean = address.replace(/[?#].*$/, '');
    if (!clean || /^[a-z][a-z\d+.-]*:/i.test(clean) || clean.startsWith('//')) return [];
    const beside = at(path.posix.join(path.posix.dirname(from), clean));
    if (beside) return [beside];
    if (clean.startsWith('.')) return built(clean);
    if (clean.startsWith('/')) {
      const served = at(clean.slice(1)) ?? at('public' + clean);
      return served ? [served] : built(clean);
    }
    for (const { name, star, to } of named) {
      if (star ? !clean.startsWith(name) : clean !== name) continue;
      for (const folder of to) {
        const file = at(path.posix.join(folder, clean.slice(name.length)));
        if (file) return [file];
      }
    }
    if (isPackage(clean)) return [];
    const own = at(clean);
    if (own) return [own];
    if (sure) return [];
    const matches = built(clean);
    if (matches.length) return matches;
    // a short name set elsewhere (a bundler's settings): whatever ends the same is taken for it
    const end = clean.replace(/^[^/]*\//, '');
    if (end === clean) return [];
    return [...SUFFIXES.flatMap((suffix) => endings().get(end + suffix) ?? [])];
  };
}

/** Reads the imports of a project whose files are these (each from its root). */
export function readImports(
  root: string,
  projectFiles: string[],
  options: { sure?: boolean } = {},
): ImportReader {
  const find = readAddresses(root, projectFiles, options);
  return (file) => {
    const named = textFactOf(root, file, options.sure ? 'imports' : 'addresses', (text) => ({
      addresses: [...new Set(addresses(file, text, !!options.sure))],
      globs: globs(text),
    }));
    if (!named) return [];
    const found = new Set(named.addresses.flatMap((address) => find(file, address)));
    for (const glob of named.globs) {
      if (glob.startsWith('!')) continue;
      const from = glob.startsWith('/')
        ? glob.slice(1)
        : path.posix.join(path.posix.dirname(file), glob.startsWith('.') ? glob : `**/${glob}`);
      const matches = globToRegex(from);
      for (const other of projectFiles) if (matches.test(other)) found.add(other);
    }
    found.delete(file);
    return [...found];
  };
}
