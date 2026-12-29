import path from 'node:path';
import type { MapEntries, Note } from '../../../contracts/operations.ts';
import { refuse } from '../errors.ts';
import { contentOf, readAhead } from '../project/contents.ts';
import { readCss, withoutComments } from '../project/css.ts';
import { applyEdits, removal, type Edit } from '../project/edit-css.ts';
import {
  asOnDisk,
  filesUnder,
  isUnder,
  READ,
  readBytes,
  readMany,
  readText,
  textOf,
} from '../project/files.ts';
import { projectFiles, uncommitted } from '../project/git.ts';
import { readImports } from '../project/imports.ts';
import {
  MAP_FILE,
  needDesignSystem,
  readMap,
  RECORD_FILE,
  WEB_MIRROR,
  WEB_PLACES,
  type ProjectLayout,
} from '../project/layout.ts';
import { changeMirror } from '../project/mirror.ts';
import { jsonText, readRecord, type DesignRecord, type RecordedFile } from '../project/record.ts';
import {
  readValueFiles,
  readValues,
  refsOf,
  type Found,
  type ReadValue,
  type ValueFile,
} from '../project/values.ts';
import type { Change, Plan } from '../write/writes.ts';
import { addRules, bringValues, holding } from './bring-values.ts';
import { needsOf, textAt } from './closure.ts';
import { contentOfOld, key, partsAt, plain, valuesAt, type Old } from './history.ts';
import { isLoaded, usesVite, withImport } from './load-fonts.ts';
import { mergeValues } from './merge-values.ts';
import {
  isFontSheet,
  needHistory,
  versionOf,
  type OpenPreset,
  type PresetPart,
  type Sent,
} from './presets.ts';
import {
  entriesOf,
  fontsTwice,
  isScaffold,
  landed,
  linkFonts,
  needValueFile,
  note,
  sha,
  valueFileFor,
} from './taking.ts';

/* What `update_design_system` writes (docs/SPEC.md, "A newer version of a preset"): everything the project took and did
   not change moves to the preset's version together; what the project made of it stays. */

/** A project can take a selection across several folders. Its own layout map
    describes where it keeps files, not what it wants from a future version. */
function selection(root: string, record: DesignRecord, preset: OpenPreset) {
  const present = new Set(
    Object.entries(record.files)
      .filter(([to]) => contentOf(root, to))
      .map(([, file]) => file.from),
  );
  const entries = Object.values(record.map).flatMap((map) => Object.keys(map));
  const sources = Object.values(preset.layout.map).flatMap((map) => Object.keys(map));
  const partial =
    !entries.length ||
    entries.some((entry) => sources.some((source) => entry !== source && isUnder(entry, source)));
  const origins = [...present];
  const folders = partial
    ? []
    : entries.filter((entry) => origins.some((from) => from !== entry && isUnder(from, entry)));
  const selected = (file: Sent) =>
    present.has(file.from) || folders.some((entry) => isUnder(file.from, entry));
  return { partial, selected };
}

/** Whether the preset now holds other content than the project took of it. */
export async function isBehind(root: string, preset: OpenPreset): Promise<boolean> {
  const record = readRecord(root);
  if (!record) return false;
  const now = new Map(preset.files.map((file) => [file.from, file]));
  await Promise.all([
    readAhead(root, Object.keys(record.files)),
    readAhead(preset.layout.root, [...now.keys()]),
  ]);
  // a value file left whole by an update that could not read what the preset held (0.1.0 to 0.2.1, installed on Windows):
  // where only its values were changed, the newer version goes in around them
  for (const [to, one] of Object.entries(record.files)) {
    const file = now.get(one.from);
    const mine = contentOf(root, to);
    if (!one.commit || one.commit === record.source.commit || !file || !isValueFile(file)) continue;
    const next = textOf(contentOf(preset.layout.root, file.from)!);
    if (!mine || !next || sha(next) === one.sha256) continue;
    const base = await contentOfOld(preset.folder, one.commit, one);
    if (base && mergeValues(to, base, textOf(mine) ?? '', next, () => false)) return true;
  }
  const { selected } = selection(root, record, preset);
  const recorded = new Set(Object.values(record.files).map((file) => file.from));
  if (
    preset.files.some(
      (file) => !recorded.has(file.from) && selected(file) && !contentOf(root, file.to),
    )
  )
    return true;
  return Object.entries(record.files).some(([to, { from, sha256, commit }]) => {
    // what the project changed or took out was looked at when the update before left it
    const mine = contentOf(root, to);
    if (commit && commit !== record.source.commit && (!mine || sha(mine) !== sha256)) return false;
    const file = now.get(from);
    if (!file) return mine !== null && sha(mine) === sha256 && !commit;
    return file.to !== to || sha(contentOf(preset.layout.root, from)!) !== sha256;
  });
}

/** The parts the preset offers now that it did not at the version the project took, and that the project does not have.
    Where that version is not at hand nothing is said: which are new is not known. */
export async function newParts(root: string, preset: OpenPreset): Promise<PresetPart[]> {
  const record = readRecord(root);
  const old = record && (await partsAt(preset.folder, record.source.commit));
  if (!old) return [];
  return preset.parts.filter(
    (part) =>
      part.offered &&
      !old.has(part.id) &&
      !filesUnder(root, part.path).some((file) => !isScaffold(readBytes(root, file)!)),
  );
}

const isValueFile = (file: Sent): boolean => file.kind === 'tokens' && file.to.endsWith('.css');
const asValueFile = (file: string, text: string): ValueFile => ({
  file,
  text,
  sheet: readCss(text, file),
});
/** Every custom property a text names, and the beginnings of those it puts together. */
function namesIn(file: string, text: string): (name: string) => boolean {
  const said = file.endsWith('.css') ? withoutComments(text) : text;
  const named = new Set(said.match(/--[\w-]+/g) ?? []);
  const starts = [...said.matchAll(/(--[\w-]+)\$\{/g)].map((found) => found[1]!);
  return (name) => named.has(name) || starts.some((start) => name.startsWith(start));
}

export async function planUpdate(
  project: ProjectLayout,
  preset: OpenPreset,
  valueFile?: string,
): Promise<Plan> {
  needDesignSystem(project);
  const { root } = project;
  const recordRead = readBytes(root, RECORD_FILE);
  const mapRead = readBytes(root, MAP_FILE);
  const record = readRecord(root);
  if (!record)
    throw refuse(
      'not_from_preset',
      'The project took nothing from a preset: no design-system.json says so.',
    );
  await needHistory(preset.folder);
  const from = preset.layout.root;
  const recorded = Object.entries(record.files);
  const [now, onDisk, present] = await Promise.all([
    readMany(
      from,
      preset.files.map((file) => file.from),
    ) as Promise<Map<string, Buffer>>,
    // what the change may replace or take out is read from the disk itself
    readMany(root, [...recorded.map(([to]) => to), ...preset.files.map((file) => file.to)]),
    projectFiles(root),
  ]);
  await readAhead(
    root,
    present.filter((file) => READ.test(file)),
  );
  const byOrigin = new Map(recorded.map(([to, file]) => [file.from, { to, ...file }]));
  const there = (file: string): Buffer | null => onDisk.get(file) ?? contentOf(root, file);
  const isThere = new Set(recorded.map(([to]) => to).filter((to) => there(to)));
  const unchanged = (to: string, file: RecordedFile): boolean => sha(there(to)!) === file.sha256;
  /** What the record tells of the file that lies where `to` does: the preset may have changed a letter's case. */
  const recordOf = (to: string): RecordedFile | undefined =>
    record.files[to] ?? recorded.find(([other]) => asOnDisk(other) === asOnDisk(to))?.[1];
  const commitOf = (file: RecordedFile): string => file.commit ?? record.source.commit;

  const { partial, selected } = selection(root, record, preset);
  const want = new Set(preset.files.filter(selected));

  // A moved file brings its new part only when the old one was taken whole.
  const moved = new Set(
    recorded
      .filter(([to, file]) => isThere.has(to) && !now.has(file.from))
      .map(([, f]) => f.sha256),
  );
  if (moved.size)
    for (const file of preset.files) {
      if (want.has(file) || byOrigin.has(file.from) || !moved.has(sha(now.get(file.from)!)))
        continue;
      const part = preset.parts.find((one) => one.files.includes(file));
      for (const one of !partial && part ? part.files : [file]) want.add(one);
    }

  const changes = new Map<string, Change>();
  const files: Record<string, RecordedFile> = {};
  const kept: { path: string; preset: Buffer }[] = [];
  const keptValues: { name: string; mine: string; preset: string }[] = [];
  const removed: string[] = [];
  const presetValues = readValues(readValueFiles(preset.layout));
  const olds = new Map<string, Old | null>();
  for (const commit of new Set(recorded.map(([, file]) => commitOf(file))))
    olds.set(commit, await valuesAt(preset.folder, commit));
  const known = [...olds.values()].filter((old) => old !== null);
  const wasPresets = (d: Pick<Found, 'name' | 'selector' | 'value'>): boolean =>
    known.some((old) => old.values.get(key(d)) === plain(d.value));
  const declares = new Set(presetValues.map((value) => value.name));

  const stays = (to: string, file: RecordedFile): void => {
    const { commit: _, ...rest } = file;
    files[to] = { ...rest, commit: commitOf(file) };
    if (!file.commit && record.source.uncommitted) files[to]!.uncommitted = true;
  };
  const write = (file: Sent, after: Buffer | string = now.get(file.from)!): void => {
    files[file.to] = { from: file.from, sha256: sha(now.get(file.from)!) };
    changes.set(file.to, { path: file.to, after });
  };
  const bring = async (file: Sent, needed = false): Promise<void> => {
    const bytes = now.get(file.from)!;
    const mine = there(file.to);
    const one = recordOf(file.to);
    const origin = byOrigin.get(file.from);
    if (mine?.equals(bytes)) return write(file);
    if (!mine) {
      // taken out by the project, not moved by the preset
      if (!needed && origin && !isThere.has(origin.to)) {
        removed.push(origin.to);
        return stays(origin.to, origin);
      }
      return write(file);
    }
    if (!one) {
      if (isScaffold(mine)) return write(file);
      kept.push({ path: file.to, preset: bytes });
      return;
    }
    if (unchanged(file.to, one)) return write(file);
    const base = isValueFile(file) && (await contentOfOld(preset.folder, commitOf(one), one));
    const merged =
      base &&
      mergeValues(
        file.to,
        base,
        textOf(mine) ?? '',
        bytes.toString('utf8'),
        (d) => declares.has(d.name) && wasPresets(d),
      );
    if (merged) {
      keptValues.push(...merged.kept);
      return write(file, merged.text);
    }
    if (sha(bytes) === one.sha256) {
      files[file.to] = { from: file.from, sha256: one.sha256 };
      return;
    }
    kept.push({ path: file.to, preset: bytes });
    stays(file.to, one);
  };
  for (const file of want) await bring(file);

  // Follow only definite references from the files that will actually be installed.
  // Whole parts still take their other parts through needsOf below.
  const required = new Map<Sent, string>();
  if (partial) {
    const sent = new Map(preset.files.map((file) => [file.from, file]));
    const reads = readImports(from, [...sent.keys()], { sure: true });
    const previous = readImports(
      root,
      preset.files.map((file) => file.to),
      { sure: true },
    );
    for (const file of want) {
      if (!changes.has(file.to) || !READ.test(file.from)) continue;
      const already = new Set(previous(file.to));
      for (const target of reads(file.from)) {
        const dep = sent.get(target);
        if (!dep || want.has(dep) || already.has(dep.to)) continue;
        want.add(dep);
        await bring(dep, true);
        if (changes.has(dep.to) && !there(dep.to)) required.set(dep, file.to);
      }
    }
  }
  const parts = new Set(preset.parts.filter((part) => part.files.some((file) => want.has(file))));

  // what the preset no longer has goes, unless something of the project's own still uses it
  const exactly = new Set(preset.files.map((file) => file.to));
  const lands = new Set([...exactly].map(asOnDisk));
  const told = new Set(Object.keys(files).map(asOnDisk));
  const written = new Set([...changes.keys()].map(asOnDisk));
  const places = [...project.places, ...Object.values(WEB_PLACES)];
  const inPlace = recorded.filter(
    ([to]) => isThere.has(to) && places.some((place) => isUnder(to, place)),
  );
  const gone = inPlace.filter(([to]) => !lands.has(asOnDisk(to)));
  // under another letter case, and not brought
  for (const [to, file] of inPlace)
    if (lands.has(asOnDisk(to)) && !exactly.has(to) && !told.has(asOnDisk(to))) stays(to, file);
  const going = new Set(gone.filter(([to, file]) => unchanged(to, file)).map(([to]) => to));
  const own = present.filter(
    (file) => READ.test(file) && !written.has(asOnDisk(file)) && !going.has(file) && there(file),
  );
  const imports = readImports(root, [...new Set([...present, ...isThere])]);
  const reach = [...own];
  for (const file of reach)
    // grows while it is walked
    for (const target of READ.test(file) ? imports(file) : [])
      if (going.delete(target)) reach.push(target);
  const dropped = gone.map(([to]) => to).filter((to) => !going.has(to));
  for (const to of going) changes.set(to, { path: to, after: null });
  for (const to of dropped) stays(to, record.files[to]!);

  // the values
  const beforeFiles = readValueFiles(project);
  const before = readValues(beforeFiles);
  const texts = new Map(beforeFiles.map(({ file, text }) => [file, text]));
  const textAfter = (file: string): string | null => {
    const change = changes.get(file);
    if (!change) return texts.get(file) ?? null;
    return change.after === null ? null : change.after.toString();
  };
  const valueFiles = (): ValueFile[] => {
    const all = [...new Set([...texts.keys(), ...[...want].filter(isValueFile).map((f) => f.to)])];
    return all.flatMap((file) => {
      const text = textAfter(file);
      return text === null ? [] : [asValueFile(file, text)];
    });
  };
  const put = (file: string, text: string): void =>
    void changes.set(file, { path: file, after: text });
  const presetText = (file: string): string => readText(from, file)!;

  // a value brought one by one into the project's own file: the preset's where the project left it as it came
  const ownValueFiles = [...texts.keys()].filter((file) => !record.files[file]);
  const mineByName = new Map<string, Found[]>();
  for (const file of ownValueFiles)
    for (const d of readCss(texts.get(file)!, file).declarations)
      mineByName.set(d.name, [...(mineByName.get(d.name) ?? []), { ...d, file }]);
  const edits = new Map<string, Edit[]>();
  const addTo = new Map<string, Found[]>();
  for (const value of presetValues) {
    const mine = mineByName.get(value.name);
    if (!mine || !known.some((old) => old.names.has(value.name))) continue;
    const next = new Map(holding(value).map((d) => [key(d), d]));
    const same = (d: Found): boolean => plain(next.get(key(d))?.value ?? '') === plain(d.value);
    if (mine.every(same) && [...next.keys()].every((k) => mine.some((d) => key(d) === k))) continue;
    if (!mine.every(wasPresets)) {
      const moved = [...next].some(([k, d]) =>
        known.every((old) => old.values.get(k) !== plain(d.value)),
      );
      const changed = mine.find((d) => !wasPresets(d))!;
      if (moved && !same(changed))
        keptValues.push({
          name: value.name,
          mine: changed.value,
          preset: next.get(key(changed))?.value ?? value.value ?? '',
        });
      continue;
    }
    const at = mine[0]!.file;
    for (const d of mine) {
      const there = next.get(key(d));
      const all = edits.get(d.file) ?? [];
      edits.set(d.file, all);
      if (!there) all.push(removal(texts.get(d.file)!, d));
      else if (!same(d))
        all.push({
          start: d.valueStart,
          end: d.valueEnd,
          text:
            plain(there.value).length < 90
              ? plain(there.value)
              : presetText(there.file).slice(there.valueStart, there.valueEnd),
        });
    }
    const fresh = [...next].filter(([k]) => !mine.some((d) => key(d) === k)).map(([, d]) => d);
    if (fresh.length) addTo.set(at, [...(addTo.get(at) ?? []), ...fresh]);
  }
  for (const file of ownValueFiles) {
    const text = applyEdits(texts.get(file)!, edits.get(file) ?? []);
    const after = addRules(asValueFile(file, text), presetText, addTo.get(file) ?? []).text;
    if (after !== texts.get(file)) put(file, after);
  }

  // what the parts need that is not in the project yet
  const hasFiles = (part: PresetPart): boolean =>
    filesUnder(root, part.path).some((file) => !going.has(file) && !isScaffold(there(file)!));
  const declared = new Set(readValues(valueFiles()).map((value) => value.name));
  const needs = needsOf(
    preset,
    partial
      ? [...parts].map((part) => ({
          ...part,
          files: part.files.filter((file) => want.has(file) && changes.has(file.to)),
        }))
      : [...parts],
    (part) => partial || parts.has(part) || hasFiles(part),
    (name) => declared.has(name),
    (file) => {
      const text = textAt(from, file.from);
      if (!partial) return text;
      if (!file.from.endsWith('.css')) return text === textAt(root, file.to) ? '' : text;
      // An individually selected sheet can already reference values supplied by its host.
      // Its local declarations and existing references are not new preset requirements.
      const old = textAt(root, file.to);
      const before = new Set(refsOf(old));
      const names = refsOf(text).filter((name) => !before.has(name));
      const families = text.match(/font-family\s*:[^;}]+/gi) ?? [];
      return [...names, ...families.filter((family) => !old.includes(family))].join(' ');
    },
  );
  const extra = needs.parts.slice(parts.size);
  for (const part of extra) for (const file of part.files) await bring(file, true);
  const wanted = new Set([...want, ...needs.files, ...extra.flatMap((part) => part.files)]);
  for (const file of needs.files)
    if (!want.has(file)) {
      await bring(file);
      if (partial && changes.has(file.to) && !there(file.to))
        required.set(file, needs.users.get(file)!);
    }

  // a value the preset no longer has, which the project's own files or values still name, becomes the project's
  const users = own.map((file) => namesIn(file, textOf(there(file)!) ?? ''));
  const stillDeclared = new Set([...declared, ...needs.values.map((value) => value.name)]);
  const lost = before.filter(
    (value) => !stillDeclared.has(value.name) && !mineByName.has(value.name),
  );
  const named = (value: ReadValue): boolean =>
    users.some((uses) => uses(value.name)) ||
    [...mineByName.values()].flat().some((d) => refsOf(d.value).includes(value.name)) ||
    readValues(valueFiles()).some((one) =>
      holding(one).some((d) => refsOf(d.value).includes(value.name)),
    );
  const carried = lost.filter(named);
  for (const value of carried)
    for (const ref of holding(value).flatMap((d) => refsOf(d.value))) {
      const other = lost.find((one) => one.name === ref);
      if (other && !carried.includes(other)) carried.push(other);
    }

  // fonts that come only now have to be loaded; how those it had are loaded is the project's
  const notes: Note[] = [];
  if (required.size) {
    const why = [...required].map(([file, parent]) => `${file.to} (${parent})`);
    notes.push(
      note(
        'needed_files',
        `These files are required by the files or values in parentheses: ${why.join(', ')}.`,
        why,
      ),
    );
  }
  const page = await Promise.all(
    [...wanted]
      .filter((file) => isFontSheet(file) && !there(file.to))
      .map((file) => file.to.replace(/^public/, ''))
      .map(async (sheet) => ((await isLoaded(root, sheet)) ? null : sheet)),
  );
  const fonts = page
    .filter((sheet) => sheet !== null)
    .filter((sheet) => !valueFiles().some(({ text }) => withoutComments(text).includes(sheet)));
  const target = valueFileFor(project, beforeFiles, valueFile);
  if (needs.values.length || carried.length || (fonts.length && target && usesVite(root))) {
    if (!target) throw needValueFile(project, 'update_design_system');
    let text = textAfter(target.file) ?? '';
    const brought = bringValues(asValueFile(target.file, text), from, needs.values);
    if (brought.left.length)
      notes.push(
        note(
          'not_brought',
          `These values change under a condition in the preset, which is not brought: ${brought.left.join(', ')}.`,
          brought.left,
        ),
      );
    text = addRules(
      asValueFile(target.file, brought.text),
      (file) => texts.get(file)!,
      carried.flatMap(holding),
    ).text;
    if (fonts.length && usesVite(root)) text = fonts.reduce(withImport, text);
    put(target.file, text);
  }
  if (!target || !usesVite(root)) notes.push(...linkFonts(fonts));

  // A removed declaration can return in its own sheet or elsewhere as a dependency of a part.
  const afterFiles = valueFiles();
  const prior = new Map(
    beforeFiles.map(({ file, sheet }) => [file, new Set(sheet.declarations.map(key))]),
  );
  const added = new Set<string>();
  for (const { file, sheet } of afterFiles)
    for (const d of sheet.declarations) if (!prior.get(file)?.has(key(d))) added.add(key(d));
  const restored = new Set<string>();
  for (const { file, text } of beforeFiles) {
    const one = record.files[file];
    if (!one || sha(text) === one.sha256) continue;
    const base = olds.get(commitOf(one))?.texts.get(one.from);
    if (!base || sha(base) !== one.sha256) continue;
    for (const d of readCss(base, file).declarations)
      if (!prior.get(file)!.has(key(d)) && added.has(key(d))) restored.add(d.name);
  }
  if (restored.size)
    notes.push(
      note(
        'restored_values',
        `These values deleted from preset files come back: ${[...restored].join(', ')}.`,
        [...restored],
      ),
    );

  // the mirror holds what each value comes to
  const mirror = readText(root, WEB_MIRROR);
  if (mirror !== null && !record.files[WEB_MIRROR]) {
    const old = new Map(before.map((value) => [value.name, value.resolved]));
    const after = readValues(afterFiles);
    const next = changeMirror(
      mirror,
      after
        .filter((value) => value.resolved !== null && old.get(value.name) !== value.resolved)
        .map(({ name, resolved }) => ({ name, resolved, add: true })),
    );
    if (next && next.text !== mirror) put(WEB_MIRROR, next.text);
    if (next?.left.length)
      notes.push(
        note(
          'css_only',
          `In the CSS only, with no place in ${WEB_MIRROR}: ${next.left.join(', ')}.`,
          next.left,
        ),
      );
  }

  const fresh = (await newParts(root, preset)).filter(
    (part) => !parts.has(part) && !extra.includes(part),
  );

  // a part of which nothing is left is out, as if deleted through the program
  const outParts = preset.parts.filter(
    (part) =>
      !parts.has(part) && !extra.includes(part) && part.files.some((f) => byOrigin.has(f.from)),
  );
  const out = [...outParts.map((part) => part.id), ...new Set(removed)];
  const list = (what: string[]): string => what.join(', ');
  if (extra.length)
    notes.unshift(
      note(
        'comes_with',
        `The newer version needs these parts, which come with it: ${list(extra.map((part) => part.id))}.`,
        extra.map((part) => part.id),
      ),
    );
  if (kept.length)
    notes.push(
      note(
        'kept',
        `These files the project changed, or has of its own, and they stay: ${list(kept.map((file) => file.path))}. \`kept\` shows what the preset has instead.`,
        kept.map((file) => file.path),
      ),
    );
  if (keptValues.length)
    notes.push(
      note(
        'kept',
        `These values the project changed, and they stay: ${list(keptValues.map((v) => `${v.name} (${v.mine}; the preset's is now ${v.preset})`))}.`,
        keptValues.map((value) => value.name),
      ),
    );
  if (out.length)
    notes.push(
      note('removed', `The project took these out, and they stay out: ${list(out)}.`, out),
    );
  if (fresh.length)
    notes.push(
      note(
        'new_parts',
        `The newer version has parts this update does not bring: ${list(fresh.map((part) => part.id))}. Once it is written, create_part adds one of them by its id.`,
        fresh.map((part) => part.id),
      ),
    );
  notes.push(...(await fontsTwice(root, preset, changes)));
  const stillUsed = [...dropped, ...carried.map((value) => value.name)];
  if (stillUsed.length)
    notes.push(
      note(
        'dropped',
        `The preset no longer has these. The project uses or changed them, so they stay as the project's: ${list(stillUsed)}.`,
        stillUsed,
      ),
    );

  // the map and the record
  const held = preset.files.filter((file) => files[file.to]);
  const map: MapEntries = {
    tokens: {},
    components: {},
    lib: {},
    fonts: {},
    images: {},
    public: {},
  };
  for (const [kind, entries] of Object.entries(record.map) as [keyof MapEntries, object][])
    for (const [entry, to] of Object.entries(entries) as [string, string][])
      if (Object.values(files).some((file) => isUnder(file.from, entry))) map[kind][entry] = to;
  if (!partial)
    for (const [kind, entries] of Object.entries(entriesOf(preset, held)))
      Object.assign(map[kind as keyof MapEntries], entries);
  for (const file of held)
    if (!Object.keys(map[file.kind]).some((entry) => isUnder(file.from, entry)))
      map[file.kind][file.from] = path.posix.relative(WEB_PLACES[file.kind], file.to);
  const taken = held.filter((file) => changes.has(file.to)).map((file) => file.from);
  const commit = await versionOf(preset.folder);
  const source = {
    commit,
    preset: preset.folder.id,
    ...((await uncommitted(from, taken)).size ? { uncommitted: true } : {}),
  };
  for (const file of Object.values(files)) if (file.commit === commit) delete file.commit;
  const sorted = Object.fromEntries(
    Object.entries(files).sort(([a], [b]) => a.localeCompare(b, 'en')),
  );
  const real = [...changes.values()].filter(({ path: file, after }) => {
    const mine = there(file);
    return after === null ? mine !== null : !mine?.equals(Buffer.from(after));
  });
  const hashes = (all: Record<string, RecordedFile>): string =>
    JSON.stringify(
      Object.entries(all)
        .map(([to, f]) => [to, f.from, f.sha256, f.commit])
        .sort(),
    );
  if (real.length || hashes(files) !== hashes(record.files)) {
    real.push({ path: RECORD_FILE, after: jsonText({ ...record, source, map, files: sorted }) });
    const ownMap = project.layout === 'mapped' ? readMap(root) : null;
    if (ownMap) {
      const next = landed(map);
      for (const [kind, entries] of Object.entries(next))
        for (const entry of Object.keys(entries))
          if (
            Object.keys(ownMap[kind as keyof MapEntries]).some((folder) => isUnder(entry, folder))
          )
            delete entries[entry];
      for (const [kind, entries] of Object.entries(ownMap))
        for (const [entry, to] of Object.entries(entries)) {
          const files = [...isThere].filter((file) => isUnder(file, entry));
          const left = !files.length || files.some((file) => !going.has(file));
          if (left)
            next[kind as keyof MapEntries] = { ...next[kind as keyof MapEntries], [entry]: to };
        }
      const text = jsonText(next);
      if (text !== jsonText(ownMap)) real.push({ path: MAP_FILE, after: text });
    }
  }
  /** What the files held when the change was worked out from them. */
  const read = new Map<string, Change['read']>([
    ...texts,
    [WEB_MIRROR, mirror],
    ...onDisk,
    [RECORD_FILE, recordRead],
    [MAP_FILE, mapRead],
  ]);
  return {
    changes: real.map((change) => ({ ...change, read: read.get(change.path) })),
    places,
    notes,
    kept,
  };
}
