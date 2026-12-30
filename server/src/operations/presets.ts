import * as z from 'zod';
import type { Preset } from '../../../contracts/operations.ts';
import { planLook } from '../preset/look.ts';
import { planEmpty, planPart, planWhole } from '../preset/plans.ts';
import { planUpdate } from '../preset/update.ts';
import { findPreset, itemsOf, openPreset, versionOf, type OpenPreset } from '../preset/presets.ts';
import { readValueFiles, readValues } from '../project/values.ts';
import { defineOperation, defineWrite } from './registry.ts';

const preset = z.string().describe('The id of a preset.');

const describePreset = async (open: OpenPreset): Promise<Preset> => ({
  id: open.folder.id,
  name: open.folder.name,
  version: await versionOf(open.folder),
  values: readValues(readValueFiles(open.layout)).length,
  parts: open.parts.filter((part) => part.offered).length,
});

export const listPresets = defineOperation({
  name: 'list_presets',
  description:
    'Lists the presets inside the program: sets of values, parts and fonts a project can take, each with its id, name, version and how many values and parts it has.',
  input: {},
  run: ({ program }) =>
    Promise.all(program.presets.map((folder) => describePreset(openPreset(folder)))),
});

export const getPreset = defineOperation({
  name: 'get_preset',
  description:
    "Reads a preset: the parts it offers, each with the folder it lands in and whether it is a whole system, and for each item of its catalogue the part that brings it. create_part takes a part's id from here.",
  input: { preset },
  run: async ({ program }, input) => {
    const open = openPreset(findPreset(program.presets, input.preset));
    return {
      ...(await describePreset(open)),
      offers: open.parts
        .filter((part) => part.offered)
        .map(({ id, path }) => ({ id, path, whole: id.startsWith('lib/') })),
      items: itemsOf(open),
    };
  },
});

export const createPart = defineWrite({
  name: 'create_part',
  description:
    "Adds a part of a preset to a project, with what it needs and the project lacks: the parts it imports, the values it uses, its fonts and pictures. What the project has already is kept, and the preview's notes say where it differs. Refuses when the project took another version of the preset and the part would not fit (older_version): update_design_system first. Call get_preset for the part's id. A project with no design system needs create_design_system first.",
  input: {
    preset,
    part: z.string().describe("The part's id, as get_preset gives it."),
    file: z
      .string()
      .optional()
      .describe('The value file its values go into, when the project has several.'),
  },
  subject: (input) => input.part,
  plan: (open, input, { program }) =>
    planPart(
      open.layout(),
      openPreset(findPreset(program.presets, input.preset)),
      input.part,
      input.file,
    ),
});

export const updateDesignSystem = defineWrite({
  name: 'update_design_system',
  description:
    "Brings a preset's version of now into a project that took an earlier one (get_project says so with `preset.update`): the files and values the project took and left as they came, all in one write. What the project changed stays, and `kept` shows how the preset's differs; parts it took out stay out. For file selections, needed_files names each new dependency and its user. Unrelated new parts are listed for create_part. restored_values names deleted values that return. The notes also name the lines that load the same fonts twice, for the project to take one out.",
  input: {
    preset,
    file: z
      .string()
      .optional()
      .describe('The value file new values go into, when the project has several.'),
  },
  subject: (input) => input.preset,
  plan: (open, input, { program }) =>
    planUpdate(open.layout(), openPreset(findPreset(program.presets, input.preset)), input.file),
});

export const updateLook = defineWrite({
  name: 'update_look',
  description:
    "Dresses a project in one of its preset's looks: writes the look's name on the <html> tag of the project's index.html, that attribute only, and brings the look's file and the values it needs where the project lacks them. `default` takes the name out again. Refuses with page_by_hand, and writes nothing, when the page is missing or its tag cannot be changed safely; then tell the person what to write there. get_project says which look the page names now.",
  input: {
    look: z.string().describe('`default`, or the name of a look; look_not_found lists them.'),
    file: z
      .string()
      .optional()
      .describe('The value file new values go into, when the project has several.'),
  },
  subject: (input) => input.look,
  plan: (open, input, { program }) =>
    planLook(open.layout(), program.presets, input.look, input.file),
});

export const createDesignSystem = defineWrite({
  name: 'create_design_system',
  description:
    "Gives a project with no design system the web template's places: filled with a whole preset, or empty without `preset`, ready for create_value and create_part. The web template's placeholder values are replaced.",
  input: { preset: preset.optional() },
  subject: (input) => input.preset ?? '',
  plan: (open, input, { program }) =>
    input.preset === undefined
      ? planEmpty(open.layout())
      : planWhole(open.layout(), openPreset(findPreset(program.presets, input.preset))),
});
