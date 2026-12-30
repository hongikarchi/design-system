import * as z from 'zod';
import {
  ApiError,
  groups,
  mapKinds,
  type ApiErrorBody,
  type Group,
} from '../../../contracts/operations.ts';
import { errorBody, refuse } from '../errors.ts';
import { kindOf, readJson } from '../project/files.ts';
import { lookOf } from '../preset/look.ts';
import { openPreset, presetOf } from '../preset/presets.ts';
import { isBehind, newParts } from '../preset/update.ts';
import { projectFiles } from '../project/git.ts';
import { checkMap, MAP_FILE, RECORD_FILE, WEB_PLACES } from '../project/layout.ts';
import { checkNotLinked, fontsOf, rootOf } from '../project/link.ts';
import { readParts } from '../project/parts.ts';
import { describeProject, openProject } from '../project/project-list.ts';
import { jsonText } from '../project/record.ts';
import { readValueFiles, readValues } from '../project/values.ts';
import { defineOperation, defineWrite, project } from './registry.ts';

export const listProjects = defineOperation({
  name: 'list_projects',
  description:
    'Lists the projects linked to the program: id, name, root, layout, checked-out branch, whether the root is missing and whether it has a design system.',
  input: {},
  run: ({ program }) => Promise.all(program.projects.all().map(describeProject)),
});

export const createProject = defineOperation({
  name: 'create_project',
  description:
    "Links a project folder on this PC to the program and reads its layout. Changes the program's own list only, nothing in the folder.",
  input: {
    path: z.string().describe("The whole path of a repository's folder, or of a folder in it."),
    part: z
      .string()
      .optional()
      .describe("Which web part of the repository's structure.json, when it has several."),
  },
  changesList: true,
  run: async ({ program, source }, input) => {
    const { root, name } = await rootOf(input.path, input.part);
    checkNotLinked(program.projects.all(), root);
    const linked = program.projects.add(name, root);
    program.tell({ kind: 'changed', project: linked.id, source, names: [] });
    return describeProject(linked);
  },
});

export const getProject = defineOperation({
  name: 'get_project',
  description:
    "Reads a project's design system at a glance: its layout, how many values each group has, its parts, its fonts, the preset version it came from and its map. Check preset.problem before preset.update: a version outside the installed history cannot be compared.",
  input: { project },
  run: async ({ program }, input) => {
    const open = await openProject(program.projects, input.project);
    const layout = open.layout();
    const values = readValues(readValueFiles(layout));
    const parts = await readParts(layout);
    const places =
      layout.layout === 'web' ? [WEB_PLACES.fonts] : Object.keys(layout.map?.fonts ?? {});
    const count = (group: Group): number => values.filter((v) => v.group === group).length;
    const record = readJson(open.root, RECORD_FILE) as {
      source?: { commit?: unknown; preset?: string };
    } | null;
    const version = record?.source?.commit;
    let problem: ApiErrorBody | undefined;
    const from =
      typeof version === 'string'
        ? await presetOf(program.presets, version, record?.source?.preset).catch(
            (error: unknown) => {
              if (!(error instanceof ApiError && error.code === 'preset_unreadable')) throw error;
              // the rest of the project is read all the same
              problem = errorBody(error);
              return null;
            },
          )
        : null;
    if (typeof version === 'string' && !from && !problem)
      problem = errorBody(
        refuse(
          'preset_version_unknown',
          'The recorded commit is not in the installed preset history. The program cannot tell whether an update is available.',
          [version],
        ),
      );
    const preset = from && openPreset(from);
    const update = preset !== null && (await isBehind(open.root, preset));
    return {
      ...(await describeProject(open)),
      value_files: layout.valueFiles,
      values: Object.fromEntries(groups.map((group) => [group, count(group)])) as Record<
        Group,
        number
      >,
      parts: { total: parts.length, used: parts.filter((part) => part.used_by.length).length },
      fonts: fontsOf(places, await projectFiles(open.root)),
      preset:
        typeof version === 'string'
          ? {
              id: from?.id ?? null,
              name: from?.name ?? null,
              version,
              update,
              new_parts: update ? (await newParts(open.root, preset)).map((part) => part.id) : [],
              ...(problem && { problem }),
            }
          : null,
      look: preset && lookOf(open.root, preset),
      map: layout.map,
    };
  },
});

export const deleteProject = defineOperation({
  name: 'delete_project',
  description:
    "Unlinks a project. Changes the program's own list only; nothing in the project's folder changes.",
  input: { project },
  changesList: true,
  run: ({ program, source }, input) => {
    program.projects.remove(input.project);
    program.tell({ kind: 'changed', project: input.project, source, names: [] });
    return null;
  },
});

const entries = z.record(z.string(), z.string()).optional();
export const updateProjectMap = defineWrite({
  name: 'update_project_map',
  description:
    "Writes a project's design-system.map.json: which of its files and folders are its values, parts and fonts, and where each goes. The whole map is given and replaces the one there.",
  input: {
    map: z
      .strictObject(Object.fromEntries(mapKinds.map((kind) => [kind, entries])))
      .describe(
        'Per kind (tokens, components, lib, fonts, images, public): a path from the root, and where it goes under the place of that kind ("." for the place itself).',
      ),
  },
  subject: () => MAP_FILE,
  plan: ({ root }, input) => {
    const map = checkMap(JSON.parse(JSON.stringify(input.map)) as Record<string, unknown>, (what) =>
      refuse('invalid_input', `The map ${what}`),
    );
    const missing = mapKinds.flatMap((kind) =>
      Object.keys(map[kind]).filter((from) => !kindOf(root, from)),
    );
    if (missing.length)
      throw refuse('invalid_input', `The project does not have: ${missing.join(', ')}.`, missing);
    const filled = Object.fromEntries(
      mapKinds.filter((kind) => Object.keys(map[kind]).length).map((kind) => [kind, map[kind]]),
    );
    return { changes: [{ path: MAP_FILE, after: jsonText(filled) }], places: [] };
  },
});

export const getPreview = defineOperation({
  name: 'get_preview',
  description:
    "Reads a previewed change file by file, also one written or expired: with a file as `path` that file's whole diff, a page at a time; with a folder, or without `path`, the files there with their counts, and the notes. For what a preview's `left_out` says it does not show.",
  input: {
    project,
    preview: z.string().describe('The id of a preview, or of an entry of list_activity.'),
    path: z.string().optional().describe('A file or folder of the change.'),
    from: z.int().min(0).optional().describe('The `next` of the page before.'),
  },
  run: ({ program }, input) =>
    program.writes.page(input.project, input.preview, input.path, input.from),
});

export const listActivity = defineOperation({
  name: 'list_activity',
  description:
    'Lists the previews and writes since the program started, newest first, each with its project, operation, source (the screen or an agent), state and changed files.',
  input: { project: z.string().optional().describe("Only this project's.") },
  run: ({ program }, input) => program.writes.activity(input.project),
});
