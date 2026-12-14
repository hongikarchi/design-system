import { readCodeParts } from '../code/code-parts.ts';
import { openProject } from '../project/project-list.ts';
import { defineOperation, project } from './registry.ts';

export const listCodeParts = defineOperation({
  name: 'list_code_parts',
  description:
    "Lists the React function components that a project's .tsx and .jsx files export outside its parts, each with its file and the files that import it. `skipped` names the files not read (larger than 1 MB without their packed pictures, or not understood).",
  input: { project },
  run: async ({ program }, input) => {
    const open = await openProject(program.projects, input.project);
    return readCodeParts(open.layout());
  },
});
