import { openProject } from '../project/project-list.ts';
import { readValueFiles, readValues, toValue } from '../project/values.ts';
import { defineOperation, project } from './registry.ts';

export const listValues = defineOperation({
  name: 'list_values',
  description:
    "Lists a project's values (its CSS custom properties) by group, each with its value, what it refers to, what each theme gives it and where it is declared.",
  input: { project },
  run: async ({ program }, input) => {
    const open = await openProject(program.projects, input.project);
    return readValues(readValueFiles(open.layout())).map(toValue);
  },
});
