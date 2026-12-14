import { readCodeValues } from '../code/code-values.ts';
import { openProject } from '../project/project-list.ts';
import { defineOperation, project } from './registry.ts';

export const listCodeValues = defineOperation({
  name: 'list_code_values',
  description:
    "Lists the literal colours, type sizes and spacings written in a project's code outside its value files, the most used first, each with every place it is used. For building a design system back from code: choose among them, then keep each with create_value. `skipped` names the files not read whole (larger than 1 MB, or not understood).",
  input: { project },
  run: async ({ program }, input) => {
    const open = await openProject(program.projects, input.project);
    return readCodeValues(open.layout());
  },
});
