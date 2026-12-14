import { readParts } from '../project/parts.ts';
import { openProject } from '../project/project-list.ts';
import { defineOperation, project } from './registry.ts';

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
