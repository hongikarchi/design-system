import path from 'node:path';
import {
  mapKinds,
  type MapEntries,
  type MapKind,
  type Project,
} from '../../../contracts/operations.ts';
import { refuse } from '../errors.ts';
import { readCss } from './css.ts';
import { filesUnder, isUnder, kindOf, posix, readJson, readText, staysInside } from './files.ts';

/* Where a project keeps its values, parts and fonts (docs/SPEC.md, "Layouts"). Everything here takes a folder, not a
   linked project, so that a preset's folder is read the same way. Nothing is kept between calls. */

export const MAP_FILE = 'design-system.map.json';
/** What came from a preset, in code-manager's format. */
export const RECORD_FILE = 'design-system.json';
export const WEB_VALUES = 'src/tokens/tokens.css';
export const WEB_MIRROR = 'src/tokens/tokens.ts';
/** Where each kind of the map lies in the web template. */
export const WEB_PLACES: Record<MapKind, string> = {
  tokens: 'src/tokens',
  components: 'src/components',
  lib: 'src/lib',
  fonts: 'public/fonts',
  images: 'public/images',
  public: 'public',
};

export interface ProjectLayout {
  root: string;
  layout: Project['layout'];
  /** Whether it has a design system: a layout, and not the web template's placeholders only. */
  designSystem: boolean;
  /** The project's map, every kind filled in; null without one. */
  map: MapEntries | null;
  /** The value files in the order a page applies them: an imported file before the one that imports it. */
  valueFiles: string[];
  /** The files and folders the program may write into, besides the map and the record. */
  places: string[];
}

/** The map of a folder, checked; null when it has none. */
export function readMap(root: string): MapEntries | null {
  const json = readJson(root, MAP_FILE);
  if (!json) return null;
  return checkMap(json, (what, word) => {
    const text = readText(root, MAP_FILE) ?? '';
    const line = text.slice(0, Math.max(0, text.indexOf(JSON.stringify(word)))).split('\n').length;
    return refuse('unreadable_file', `${MAP_FILE}:${line} ${what}`, [`${MAP_FILE}:${line}`]);
  });
}

/** Checks a map's form, every kind filled in: the kinds code-manager knows, and paths that stay inside. `error` makes
    the refusal from what is wrong and the word it is wrong at. */
export function checkMap(
  json: Record<string, unknown>,
  error: (what: string, word: string) => Error,
): MapEntries {
  const map = Object.fromEntries(mapKinds.map((kind) => [kind, {}])) as MapEntries;
  for (const [kind, entries] of Object.entries(json)) {
    if (!(mapKinds as readonly string[]).includes(kind))
      throw error(`names the kind "${kind}"; the map takes only ${mapKinds.join(', ')}.`, kind);
    if (!entries || typeof entries !== 'object' || Array.isArray(entries))
      throw error(`gives "${kind}" something else than an object of paths.`, kind);
    for (const [from, to] of Object.entries(entries)) {
      if (typeof to !== 'string' || !staysInside(from) || !staysInside(to))
        throw error(
          `sends "${from}" to "${String(to)}": both must be paths that stay inside their folder.`,
          from,
        );
      map[kind as MapKind][tidy(from)] = tidy(to);
    }
  }
  return map;
}
const tidy = (file: string): string => path.posix.normalize(posix(file)).replace(/\/$/, '');

/** The value files that the given CSS files and their local imports are, in the order they apply. */
function withImports(root: string, entries: string[]): string[] {
  const order: string[] = [];
  const seen = new Set<string>();
  const imported = new Set<string>();
  /** A file whose imports are to be followed; none when it was visited already or is not there. */
  const open = (file: string) => {
    if (seen.has(file)) return [];
    seen.add(file);
    const text = readText(root, file);
    return text === null ? [] : [{ file, imports: readCss(text, file).imports.values() }];
  };
  const visit = (file: string): void => {
    // the files on the way are kept in a list, not on the stack: a chain of imports may be of any length
    const way = open(file);
    for (let here = way.at(-1); here; here = way.at(-1)) {
      const { file, imports } = here;
      const { done, value } = imports.next();
      if (done) {
        order.push(file);
        way.pop();
        continue;
      }
      const { path: to, line } = value;
      if (/^([a-z]+:)?\/\//i.test(to) || to.startsWith('/')) continue; // another site's file, or a served one
      const at = path.posix.join(path.posix.dirname(file), to.replace(/[?#].*$/, ''));
      if (!staysInside(at)) continue; // outside the project
      if (kindOf(root, at) === 'file') {
        if (!at.endsWith('.css')) continue;
        imported.add(at);
        way.push(...open(at));
      } else if (to.startsWith('.'))
        throw refuse('unreadable_file', `${file}:${line} imports ${to}, which is not there.`, [
          `${file}:${line}`,
        ]);
    }
  };
  // a file that another one imports takes its place from that import, so the files nobody imports lead
  for (const file of entries) visit(file);
  const roots = entries.filter((file) => !imported.has(file));
  if (roots.length && roots.length < entries.length) {
    order.length = 0;
    seen.clear();
    for (const file of [...roots, ...entries]) visit(file);
  }
  return order;
}

/** Reads a folder's layout from disk. */
export function detectLayout(root: string): ProjectLayout {
  const map = readMap(root);
  if (map) {
    const entries = Object.keys(map.tokens).flatMap((from) =>
      kindOf(root, from) === 'folder' ? filesUnder(root, from) : [from],
    );
    const valueFiles = withImports(
      root,
      entries.filter((file) => file.endsWith('.css')),
    );
    const named = mapKinds.flatMap((kind) => Object.keys(map[kind]));
    const places = [...new Set([...named, ...valueFiles, WEB_MIRROR])];
    return { root, layout: 'mapped', designSystem: true, map, valueFiles, places };
  }
  const css = readText(root, WEB_VALUES);
  if (css === null)
    return { root, layout: 'none', designSystem: false, map, valueFiles: [], places: [] };
  const valueFiles = withImports(root, [WEB_VALUES]);
  return {
    root,
    layout: 'web',
    designSystem: !/^\uFEFF?\s*\/\*\s*Design system: not set\b/.test(css),
    map,
    valueFiles,
    places: [...new Set([...Object.values(WEB_PLACES), ...valueFiles])],
  };
}

/** Refuses a write on a project that has no design system to change. */
export function needDesignSystem(project: ProjectLayout): void {
  if (project.designSystem) return;
  throw refuse(
    'no_layout',
    project.layout === 'web'
      ? `The project has the web template's placeholder values only, not a design system.`
      : `The project has no design system the program can find: neither ${MAP_FILE} nor ${WEB_VALUES}.`,
    [],
    // a web project starts with a design system; one whose values lie elsewhere may take a map instead
    project.layout === 'web' ? ['create_design_system'] : undefined,
  );
}

/** The folders of `src/lib/` that the record says were brought from a preset. */
export function broughtLib(root: string): string[] {
  const files = readJson(root, RECORD_FILE)?.files;
  if (!files || typeof files !== 'object') return [];
  const folders = Object.keys(files)
    .filter(
      (file) => staysInside(file) && isUnder(file, WEB_PLACES.lib) && file.split('/').length > 3,
    )
    .map((file) => file.split('/').slice(0, 3).join('/'));
  return [...new Set(folders)].sort();
}
