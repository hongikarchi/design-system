import path from 'node:path';
import { mapKinds, type MapEntries, type MapKind } from '../../../contracts/operations.ts';
import { refuse } from '../errors.ts';
import { filesUnder, isUnder, kindOf, readJson } from '../project/files.ts';
import { commitOf, hasCommit, packedVersion } from '../project/git.ts';
import { detectLayout, MAP_FILE, WEB_PLACES, type ProjectLayout } from '../project/layout.ts';
import { partFiles } from '../project/parts.ts';
import { PRESET } from '../resources.ts';

/* The presets the program holds (docs/SPEC.md, "Presets"): a preset is a folder with a map, read like a project. */

/** Where a preset lies and what it is called. */
export interface PresetFolder {
  id: string;
  name: string;
  root: string;
  /** Its catalogue, when it carries one. */
  catalog?: string;
}

/** The presets installed with the program: this repository's own system. */
export const BUILT_IN: PresetFolder[] = [
  {
    id: 'office',
    name: '사무실 기본',
    root: PRESET,
    catalog: 'src/lib/catalog/catalog.json',
  },
];

/** One file of a preset: where it lies there, and where it lands in a web project. */
export interface Sent {
  kind: MapKind;
  from: string;
  to: string;
}
/** Whether a page loads this stylesheet of fonts itself. One in a family's own folder is brought in by it. */
export const isFontSheet = ({ kind, to }: Sent): boolean =>
  kind === 'fonts' && to.endsWith('.css') && path.posix.dirname(to) === WEB_PLACES.fonts;
export interface PresetPart {
  id: string;
  /** The folder it lands in. */
  path: string;
  files: Sent[];
  /** Whether it can be asked for; one that cannot only comes with the parts that import it. */
  offered: boolean;
}
export interface OpenPreset {
  folder: PresetFolder;
  layout: ProjectLayout & { map: MapEntries };
  files: Sent[];
  parts: PresetPart[];
}

export function findPreset(presets: PresetFolder[], id: string): PresetFolder {
  const preset = presets.find((one) => one.id === id);
  if (!preset) throw refuse('preset_not_found', `There is no preset "${id}".`, [id]);
  return preset;
}

/** A preset's version: the commit its folder is at. A folder without git has none to tell. */
export const versionOf = async (preset: PresetFolder): Promise<string> =>
  packedVersion(preset.root) ?? (await commitOf(preset.root)) ?? 'unknown';

const readable = new Set<string>();
/** Refuses when a preset that is packed with the program does not give what its versions held. Without that an update
    would take everything in doubt for the project's, and say nothing of why (issue #284). */
export async function needHistory(preset: PresetFolder): Promise<void> {
  const version = packedVersion(preset.root);
  if (!version || readable.has(preset.root)) return;
  if (!(await hasCommit(preset.root, version)))
    throw refuse(
      'preset_unreadable',
      `This copy of the program is damaged: it cannot read what its preset "${preset.id}" held in earlier versions, so it cannot tell what is new or what the project changed. Install the program again from its releases page.`,
      [preset.id],
    );
  readable.add(preset.root);
}

/** A source without a preset id is identified by its commit alone. */
export async function presetOf(
  presets: PresetFolder[],
  version: string,
  id?: string,
): Promise<PresetFolder | null> {
  for (const preset of presets) {
    if (id && preset.id !== id) continue;
    await needHistory(preset);
    if ((await versionOf(preset)) === version || (await hasCommit(preset.root, version)))
      return preset;
  }
  return null;
}

/** Every file the map sends, as code-manager's `design-system add` lays them out. */
function sentFiles(root: string, map: MapEntries): Sent[] {
  return mapKinds.flatMap((kind) =>
    Object.entries(map[kind]).flatMap(([from, to]): Sent[] => {
      const land = (rest: string): string => path.posix.join(WEB_PLACES[kind], to, rest);
      const at = kindOf(root, from);
      if (!at) throw refuse('unreadable_file', `${MAP_FILE} names ${from}, which is not there.`);
      if (at === 'file')
        return [{ kind, from, to: land(to === '.' ? path.posix.basename(from) : '') }];
      return filesUnder(root, from).map((file) => ({
        kind,
        from: file,
        to: land(path.posix.relative(from, file)),
      }));
    }),
  );
}

export function openPreset(folder: PresetFolder): OpenPreset {
  const layout = detectLayout(folder.root);
  const { map } = layout;
  if (!map) throw new Error(`the preset ${folder.id} has no ${MAP_FILE}`);
  const files = sentFiles(folder.root, map);
  const sent = new Map(files.map((file) => [file.from, file]));
  const parts = partFiles(layout).map((part): PresetPart => {
    const own = part.files.map((file) => sent.get(file)!);
    const { kind } = own[0]!;
    const at = path.posix.join(WEB_PLACES[kind], part.id.replace(/^lib\//, ''));
    // a map names single files where only those of a folder are of use elsewhere: not a part on its own
    const whole = Object.keys(map[kind]).some(
      (from) => isUnder(part.files[0]!, from) && kindOf(folder.root, from) === 'folder',
    );
    return { id: part.id, path: at, files: own, offered: kind === 'components' || whole };
  });
  return { folder, layout: { ...layout, map }, files, parts };
}

/** Per item of the preset's catalogue, the part that brings it: its own component, or the system it belongs to. */
export function itemsOf({ folder, parts }: OpenPreset): Record<string, string> {
  if (!folder.catalog) return {};
  const catalog = readJson(folder.root, folder.catalog) as {
    topics: { system: string; items: { id: string; kind: string; html: { class: string } }[] }[];
  } | null;
  const offered = new Set(parts.filter((part) => part.offered).map((part) => part.id));
  return Object.fromEntries(
    (catalog?.topics ?? []).flatMap(({ system, items }) =>
      items.map((item) => {
        const own = item.html.class.replace(/^ui-/, '');
        const whole = item.kind === 'template' ? 'lib/templates' : `lib/${system}`;
        return [item.id, offered.has(own) ? own : whole];
      }),
    ),
  );
}
