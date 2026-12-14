import { figmaVariables } from '../figma/variables.ts';
import { openProject } from '../project/project-list.ts';
import { readValueFiles, readValues } from '../project/values.ts';
import { defineOperation, project } from './registry.ts';

export const getFigmaVariables = defineOperation({
  name: 'get_figma_variables',
  description:
    "Gives a project's values as Figma variables, one collection per group: each with its name, its Figma type, its value and, when it is a reference, the variable it points at (`alias`). Writes nothing, neither in the project nor in Figma: write them into the project's Figma file with a Figma connection of your own, an alias as an alias of the variable it names. Ask the person which file, or find it in the project's own notes.",
  input: { project },
  run: async ({ program }, input) => {
    const open = await openProject(program.projects, input.project);
    return figmaVariables(readValues(readValueFiles(open.layout())));
  },
});
