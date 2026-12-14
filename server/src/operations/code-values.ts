import { readCodeValues } from '../code/code-values.ts';
import { openProject } from '../project/project-list.ts';
import { defineOperation, project } from './registry.ts';

export const listCodeValues = defineOperation({
  name: 'list_code_values',
  description:
    "Lists the literal colours, type sizes and spacings written in a project's code outside its value files, the most used first, each with every place it is used. `in_script` marks an entry found only in a script outside its styles: a guess by its form, to be checked by a person. For building a design system back from code: choose among them, then keep each with create_value. `skipped` names the files not read whole (larger than 1 MB without their packed pictures, or not understood).",
  input: { project },
  run: async ({ program }, input) => {
    const open = await openProject(program.projects, input.project);
    return readCodeValues(open.layout());
  },
});
