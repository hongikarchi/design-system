import * as z from 'zod';
import type { Note } from '../../../contracts/operations.ts';
import { refuse } from '../errors.ts';
import { readBytes } from '../project/files.ts';
import { projectFiles } from '../project/git.ts';
import { MAP_FILE, needDesignSystem, RECORD_FILE } from '../project/layout.ts';
import { readParts } from '../project/parts.ts';
import { openProject } from '../project/project-list.ts';
import { mapWithout, recordWithout } from '../project/record.ts';
import type { Change } from '../write/writes.ts';
import { defineOperation, defineWrite, project } from './registry.ts';

export const listParts = defineOperation({
  name: 'list_parts',
  description:
    "Lists a project's parts (its components and the systems brought from a preset), each with its files, the values it uses and the files that use it.",
  input: { project },
  run: async ({ program }, input) => {
    const open = await openProject(program.projects, input.project);
    return readParts(open.layout());
  },
});

export const deletePart = defineWrite({
  name: 'delete_part',
  description:
    "Removes a part nothing in the project uses: its files and what is recorded of it. Refuses when a page or another part uses it, and lists them. Call list_parts for the part's id.",
  input: { part: z.string().describe("The part's id, as list_parts gives it.") },
  subject: (input) => input.part,
  plan: async (open, input) => {
    const layout = open.layout();
    needDesignSystem(layout);
    const parts = await readParts(layout);
    const part = parts.find((one) => one.id === input.part);
    if (!part)
      throw refuse('part_not_found', `The project has no part ${input.part}.`, [input.part]);
    if (part.used_by.length)
      throw refuse('in_use', `${input.part} is used by: ${part.used_by.join(', ')}.`, part.used_by);
    const changes: Change[] = part.files.map((path) => ({ path, after: null }));
    const [recordRead, mapRead] = [RECORD_FILE, MAP_FILE].map((file) => readBytes(open.root, file));
    const record = recordWithout(open.root, part.files, part.path);
    if (record !== null) changes.push({ path: RECORD_FILE, after: record, read: recordRead });
    const left = parts.filter((one) => one !== part).flatMap((one) => one.files);
    const map = mapWithout(open.root, part.files, left);
    if (map !== null) changes.push({ path: MAP_FILE, after: map, read: mapRead });
    const known = new Set(await projectFiles(open.root));
    const unknown = part.files.filter((file) => !known.has(file));
    const notes: Note[] = unknown.length
      ? [
          {
            code: 'not_in_git',
            message: `Git ignores these files, so it cannot bring them back: ${unknown.join(', ')}.`,
            list: unknown,
          },
        ]
      : [];
    return { changes, places: layout.places, notes };
  },
});
