import * as z from 'zod';
import { groups, type FromCode, type Note } from '../../../contracts/operations.ts';
import { PAGE, SCRIPT } from '../code/code-files.ts';
import { readCodeEntries } from '../code/code-values.ts';
import { linksOf, placeOf, withLink } from '../code/edit-code.ts';
import type { CodeEntry } from '../code/literals.ts';
import { rawPlace } from '../code/packed.ts';
import { refuse } from '../errors.ts';
import { readCss } from '../project/css.ts';
import { addDeclaration } from '../project/edit-css.ts';
import { readText } from '../project/files.ts';
import { projectFiles } from '../project/git.ts';
import { WEB_MIRROR, WEB_PLACES, WEB_VALUES, type ProjectLayout } from '../project/layout.ts';
import { changeMirror, type MirrorChange } from '../project/mirror.ts';
import {
  checkForm,
  checkGroup,
  checkName,
  checkReferences,
  checkText,
} from '../project/value-form.ts';
import { readValueFiles, readValues, type ValueFile } from '../project/values.ts';
import { planEmpty } from '../preset/plans.ts';
import { note } from '../preset/taking.ts';
import type { Change, Plan } from '../write/writes.ts';
import { defineWrite } from './registry.ts';

/* `create_values_from_code` (docs/SPEC.md, "Building a design system back from code"): the chosen literals become
   values, and their uses in the code take the values' names, in one preview and one write. The one operation that
   writes into a project's own code ("Writing"): only the literals it found and the one line that loads the values. */

/** The value file a new value goes into ("Where a new value goes"). */
function valueFileOf(layout: ProjectLayout, asked: string | undefined): string {
  const choices = layout.layout === 'mapped' ? layout.valueFiles : [WEB_VALUES];
  if (!choices.length)
    throw refuse('no_layout', "The project's map names no CSS file under `tokens`.");
  const at = asked ?? (choices.length === 1 ? choices[0] : undefined);
  if (!at || !choices.includes(at))
    throw refuse(
      'file_required',
      `Say with \`file\` which value file the values go into: ${choices.join(', ')}.`,
      choices,
    );
  return at;
}

interface Replace {
  at: number;
  length: number;
  text: string;
  shifted: boolean;
}

export const createValuesFromCode = defineWrite({
  name: 'create_values_from_code',
  description:
    "Puts values found in a project's code (list_code_values) into its design system and changes the code to use them, in one write: each use of a value, and of the near entries given in `merge`, becomes var(--name). A project with no design system gets one in the same change. Uses in scripts outside their styles, in attributes that take no var(), in built files and in files of `leave_out` stay as they are, and `from_code.left` lists them. `from_code.shifts` names what will look slightly different: the merged entries. HTML pages that use the values get a link to the value file. Call list_code_values first.",
  input: {
    values: z
      .array(
        z.strictObject({
          kind: z
            .enum(['color', 'type', 'space'])
            .describe('The kind of the entry, as list_code_values gives it.'),
          value: z.string().describe("The entry's value, as list_code_values gives it."),
          name: z.string().describe('The value to keep it under, with its --.'),
          group: z.enum(groups).describe("The value's group."),
          merge: z
            .array(z.string())
            .optional()
            .describe(
              'Values of entries of the same kind whose uses take this value too (its near entries).',
            ),
        }),
      )
      .min(1),
    leave_out: z.array(z.string()).optional().describe('Files of the code to leave as they are.'),
    file: z.string().optional().describe('The value file, when the project has several.'),
  },
  subject: ({ values }) => values.map((one) => one.name).join(', '),
  plan: async (open, input) => {
    const layout = open.layout();
    const { root } = layout;
    const changes: Change[] = [];
    const notes: Note[] = [];
    let places = layout.places;
    let files: ValueFile[];
    const mirrorRead = readText(root, WEB_MIRROR);
    let mirror = mirrorRead;
    let valueFile: string;
    let valuesRead: Change['read'];
    if (layout.designSystem) {
      files = readValueFiles(layout);
      valueFile = valueFileOf(layout, input.file);
      valuesRead = files.find((file) => file.file === valueFile)!.text;
    } else {
      // the design system comes in the same change, as create_design_system without a preset gives it
      const empty = planEmpty(layout);
      places = Object.values(WEB_PLACES);
      valueFile = WEB_VALUES;
      const values = empty.changes.find((one) => one.path === WEB_VALUES)!;
      const text = values.after as string;
      valuesRead = values.read;
      files = [{ file: WEB_VALUES, text, sheet: readCss(text, WEB_VALUES) }];
      const made = empty.changes.find((one) => one.path === WEB_MIRROR);
      if (made) mirror = made.after as string;
      notes.push(...(empty.notes ?? []));
    }

    // the values
    const mirrored: MirrorChange[] = [];
    for (const one of input.values) {
      checkName(one.name);
      checkText(one.name, one.value);
      if (readValues(files).some((value) => value.name === one.name))
        throw refuse('value_exists', `The project already has ${one.name}.`, [one.name]);
      const at = files.find((file) => file.file === valueFile)!;
      const text = addDeclaration(at, one.name, one.value.trim());
      files = files.map((file) =>
        file === at ? { file: file.file, text, sheet: readCss(text, file.file) } : file,
      );
      const values = readValues(files);
      const made = values.find((value) => value.name === one.name)!;
      checkReferences(values, made);
      checkGroup(made.name, one.group, one.value, made.resolved!);
      checkForm(made.name, made.group, one.value, made.resolved!, null);
      mirrored.push({ name: made.name, resolved: made.resolved, add: true });
    }
    const { text: values } = files.find((file) => file.file === valueFile)!;
    changes.push({ path: valueFile, after: values, read: valuesRead });
    if (mirror !== null) {
      const next = changeMirror(mirror, mirrored);
      if (next) changes.push({ path: WEB_MIRROR, after: next.text, read: mirrorRead });
      if (next?.left.length)
        notes.push(
          note(
            'css_only',
            `No place in ${WEB_MIRROR}, so written into the CSS only: ${next.left.join(', ')}.`,
            next.left,
          ),
        );
    }

    // which entry each value takes its uses from
    const { entries } = await readCodeEntries(layout);
    const find = (kind: string, value: string): CodeEntry => {
      const entry = entries.find((one) => one.kind === kind && one.value === value);
      if (!entry)
        throw refuse(
          'invalid_input',
          `The code has no ${kind} ${value}; call list_code_values again.`,
          [value],
        );
      return entry;
    };
    const taken = new Map<CodeEntry, { name: string; shifted: boolean; host: CodeEntry }>();
    const take = (entry: CodeEntry, name: string, shifted: boolean, host: CodeEntry): void => {
      if (taken.has(entry))
        throw refuse(
          'invalid_input',
          `${entry.value} is given twice: once as a value, once to merge, or merged twice.`,
          [entry.value],
        );
      taken.set(entry, { name, shifted, host });
    };
    for (const one of input.values) {
      const host = find(one.kind, one.value);
      take(host, one.name, false, host);
      for (const value of one.merge ?? []) take(find(one.kind, value), one.name, true, host);
    }

    // the uses, file by file
    const leaveOut = new Set(input.leave_out ?? []);
    const fromCode: FromCode = { shifts: [], files: [], left: [] };
    const edits = new Map<string, Replace[]>();
    for (const [entry, { name, shifted, host }] of taken) {
      if (shifted)
        fromCode.shifts.push({ from: entry.value, to: host.value, name, uses: entry.uses.length });
      for (const use of entry.uses) {
        const why = leaveOut.has(use.file)
          ? 'left_out'
          : use.loose
            ? 'in_script'
            : use.attribute
              ? 'attribute'
              : use.built
                ? 'built'
                : null;
        if (why) {
          fromCode.left.push({ at: `${use.file}:${use.line}`, value: entry.value, why });
          continue;
        }
        const list = edits.get(use.file) ?? [];
        edits.set(use.file, list);
        list.push({ at: use.at, length: 0, text: name, shifted });
      }
    }
    const codeFiles: string[] = [];
    for (const [file, list] of edits) {
      const raw = readText(root, file);
      if (raw === null) throw refuse('preview_stale', `${file} is gone since it was read.`, [file]);
      const toRaw = rawPlace(raw);
      const uses = new Map(
        [...taken.keys()].flatMap((entry) =>
          entry.uses.filter((use) => use.file === file).map((use) => [use.at, use] as const),
        ),
      );
      const placed = list.map((one) => {
        const use = uses.get(one.at)!;
        const at = placeOf(raw, toRaw, file, use);
        if (!at)
          throw refuse(
            'preview_stale',
            `${file}:${use.line} no longer holds ${use.text}; read the code again.`,
            [file],
          );
        return {
          ...one,
          at: at.at,
          length: at.length,
          text: at.quoted ? `'var(${one.text})'` : `var(${one.text})`,
        };
      });
      let text = raw;
      for (const one of placed.sort((a, b) => b.at - a.at))
        text = text.slice(0, one.at) + one.text + text.slice(one.at + one.length);
      changes.push({ path: file, after: text, read: raw });
      codeFiles.push(file);
      fromCode.files.push({
        path: file,
        uses: placed.length,
        shifted: placed.filter((one) => one.shifted).length,
      });
    }

    // the pages that use the values load the value file
    const pages = (await projectFiles(root, { tracked: true })).filter((file) => PAGE.test(file));
    const changed = new Set(codeFiles);
    const loaded = new Set<string>();
    let linked = 0;
    const unloaded: string[] = [];
    const excluded: string[] = [];
    for (const page of pages) {
      const before = changes.find((one) => one.path === page)?.after as string | undefined;
      const text = before ?? readText(root, page);
      if (text === null) continue;
      const links = linksOf(page, text);
      if (!changed.has(page) && !links.some((link) => changed.has(link))) continue;
      // a page left as it is that loads a changed stylesheet would lose those values: it is named
      if (leaveOut.has(page)) {
        if (!links.includes(valueFile)) excluded.push(page);
        continue;
      }
      const after = links.includes(valueFile) ? text : withLink(page, text, valueFile);
      if (after === null) {
        unloaded.push(page);
        continue;
      }
      for (const link of links) loaded.add(link);
      loaded.add(page);
      linked += 1;
      if (after === text) continue;
      if (before === undefined) {
        changes.push({ path: page, after, read: text });
        codeFiles.push(page);
        fromCode.files.push({ path: page, uses: 0, shifted: 0 });
      } else changes.find((one) => one.path === page)!.after = after;
    }
    if (unloaded.length)
      throw refuse(
        'page_needs_values',
        `No head found for a link to ${valueFile} in: ${unloaded.join(', ')}.`,
        unloaded,
      );
    if (excluded.length)
      throw refuse(
        'page_excluded',
        `Include these pages so they can load ${valueFile}: ${excluded.join(', ')}.`,
        excluded,
      );
    const notLoaded = codeFiles.filter(
      (file) => !loaded.has(file) && (!SCRIPT.test(file) || linked === 0),
    );
    if (notLoaded.length)
      notes.push(
        note(
          'values_not_loaded',
          `No page of the change loads ${valueFile} for these files; the project's entry has to import it: ${notLoaded.join(', ')}.`,
          notLoaded,
        ),
      );
    fromCode.files.sort(
      (a, b) => b.shifted - a.shifted || b.uses - a.uses || a.path.localeCompare(b.path, 'en'),
    );
    const plan: Plan = { changes, places: [...places, ...codeFiles], notes, fromCode };
    return plan;
  },
});

export const undoWrite = defineWrite({
  name: 'undo_write',
  description:
    'Writes back the files of a write of create_values_from_code, update_design_system or update_look as they were before it, for a day after that write. Refused when any of them changed since (preview_stale). Call list_activity first for the id of the write.',
  input: {
    write: z
      .string()
      .describe(
        'The id of the written entry of create_values_from_code, update_design_system or update_look.',
      ),
  },
  subject: (input) => input.write,
  plan: (open, input, { program }) =>
    program.writes.undoPlan(open.id, open.layout().root, input.write),
});
