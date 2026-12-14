import { describeProject } from '../project/project-list.ts';
import { defineOperation } from './registry.ts';

export const listProjects = defineOperation({
  name: 'list_projects',
  description:
    'Lists the projects linked to the program: id, name, root, layout, checked-out branch, whether the root is missing and whether it has a design system.',
  input: {},
  run: ({ program }) => Promise.all(program.projects.all().map(describeProject)),
});
