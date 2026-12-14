/* open-project.ts: what the catalogue shows of the project chosen on it (ADR-008; docs/SPEC.md, "The frame"), on the
   sample content of sample.ts until the API exists (#64). It answers what `list_parts`, `list_values` and the previews
   will, and keeps what was written on the screen until the page is reloaded: nothing is read from or written to a
   project's files. No page and no DOM in here, so the rules are tested on their own. */
import map from '../../../design-system.map.json';
import catalog from '../catalog/catalog.json';
import {
  declarationOf,
  groupNameOf,
  parts as sampleParts,
  partDiff,
  resolve,
  semanticDecls,
  valueFile,
  type DiffFile,
  type DiffLine,
  type Group,
} from './sample';

/** What a catalogue item has to say to be matched with a project's parts. */
export interface ShownItem {
  id: string;
  system?: string;
  template?: string;
}
/** A part of a preset ("Presets" in docs/SPEC.md): one React component, or a whole system of src/lib/. */
export interface PresetPart {
  id: string;
  ko: string;
  /** A whole system: the button that adds it says so. */
  whole: boolean;
  path: string;
}
export interface OpenPart {
  path: string;
  /** The files of the project that import it; none for a part added on the screen. */
  usedBy: string[];
  values: string[];
}
/** The values changed on the screen, by CSS name. */
export type Edits = Record<string, string>;

const folders = new Map(Object.entries(map.components).map(([path, id]) => [id, path]));
const systems: Record<string, string> = {
  ui: 'UI 시스템',
  drawing: '도면 시스템',
  layout: '레이아웃 시스템',
  templates: '페이지 템플릿',
};
const tokensOf = new Map(
  (catalog as { topics: { items: { id: string; ko: string; tokens?: string[] }[] }[] }).topics
    .flatMap((t) => t.items)
    .map((i) => [i.id, (i.tokens ?? []).map((t) => '--' + t.replaceAll('/', '-'))]),
);

/** The part that brings an item: its own component, or the system it belongs to. */
export function partOf(item: ShownItem, ko: string): PresetPart {
  const path = folders.get(item.id);
  if (path) return { id: item.id, ko, whole: false, path };
  const id = item.template ? 'templates' : (item.system ?? 'ui');
  return { id: `lib/${id}`, ko: systems[id] ?? id, whole: true, path: `src/lib/${id}` };
}

interface Held {
  parts: Map<string, OpenPart>;
  written: Edits;
}
const held = new Map<string, Held>();
const of = (project: string): Held => {
  let h = held.get(project);
  if (!h) {
    h = {
      parts: new Map(
        sampleParts.map((p) => [p.name, { path: p.path, usedBy: p.usedBy, values: p.values }]),
      ),
      written: {},
    };
    held.set(project, h);
  }
  return h;
};

/** The project's parts, by id. */
export const partsOf = (project: string): ReadonlyMap<string, OpenPart> => of(project).parts;
export function addPart(project: string, part: PresetPart): void {
  of(project).parts.set(part.id, {
    path: part.path,
    usedBy: [],
    values: tokensOf.get(part.id) ?? [],
  });
}
/** Removes a part nothing uses; a part in use stays (`in_use`). */
export function deletePart(project: string, id: string): boolean {
  const { parts } = of(project);
  return !!parts.get(id) && !parts.get(id)!.usedBy.length && parts.delete(id);
}

/** The values written on the screen so far. */
export const writtenOf = (project: string): Readonly<Edits> => of(project).written;
export function writeValues(project: string, edits: Edits): void {
  Object.assign(of(project).written, edits);
}

export interface OpenValue {
  name: string;
  group: Group;
  /** As it stands in the value file: a literal or var(--other). */
  value: string;
  /** The name it refers to, when it is a reference. */
  ref?: string;
  file: string;
  line: number;
  /** Its value under the theme `dark`, when the theme declares it. */
  dark?: string;
}
/** A value of the project; undefined for a name its value file does not declare. */
export function valueOf(project: string, name: string): OpenValue | undefined {
  const d = declarationOf(name);
  if (!d) return undefined;
  const value = of(project).written[name] ?? d.value;
  return {
    name,
    group: groupNameOf(name, resolve(value)),
    value,
    ref: /^var\((--[\w-]+)\)$/.exec(value)?.[1],
    file: valueFile,
    line: d.line,
    dark: d.dark,
  };
}

/** What changes with the named values, through references to the end: the other values, then the project's parts. */
export function changesWith(
  project: string,
  names: string[],
): { values: string[]; parts: string[] } {
  const seen = new Set(names);
  const { written, parts } = of(project);
  for (let grew = true; grew;) {
    grew = false;
    for (const d of semanticDecls) {
      if (seen.has(d.name)) continue;
      const refs = (written[d.name] ?? d.value).matchAll(/var\((--[\w-]+)/g);
      if ([...refs].some((m) => seen.has(m[1]!))) {
        seen.add(d.name);
        grew = true;
      }
    }
  }
  return {
    values: [...seen].filter((n) => !names.includes(n)),
    parts: [...parts].filter(([, p]) => p.values.some((v) => seen.has(v))).map(([id]) => id),
  };
}

/** The preview of writing every collected edit at once: one change of the value file, a hunk per value, in the
    file's order. */
export function valuesDiff(project: string, edits: Edits): DiffFile[] {
  const { written } = of(project);
  const lines = Object.entries(edits)
    .map(([name, to]) => ({ name, to, d: declarationOf(name) }))
    .filter((e) => e.d)
    .sort((a, b) => a.d!.line - b.d!.line)
    .flatMap(({ name, to, d }): DiffLine[] => [
      { kind: 'gap', text: `@@ ${d!.line} @@` },
      { kind: 'del', old: d!.line, text: `  ${name}: ${written[name] ?? d!.value};` },
      { kind: 'add', new: d!.line, text: `  ${name}: ${to};` },
    ]);
  return lines.length ? [{ path: valueFile, lines }] : [];
}

/** The preview of adding a part from the preset. */
export const addDiff = (part: PresetPart): DiffFile[] =>
  part.whole
    ? [{ path: `${part.path}/`, lines: [{ kind: 'add', new: 1, text: `${part.ko} 전체` }] }]
    : partDiff(part.id);
/** The preview of removing a part: what adding it wrote, taken away. */
export const deleteDiff = (part: PresetPart): DiffFile[] =>
  addDiff(part).map((f) => ({
    ...f,
    lines: f.lines.map((l) =>
      l.kind === 'add' ? { kind: 'del', old: l.new, text: l.text } : { ...l },
    ),
  }));
