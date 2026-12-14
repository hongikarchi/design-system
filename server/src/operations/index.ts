import { listParts } from './parts.ts';
import { listProjects } from './projects.ts';
import type { Operation } from './registry.ts';
import { listValues } from './values.ts';

/** Every operation of the program. To add one, define it (registry.ts) and name it here. */
export const operations: Operation[] = [listProjects, listValues, listParts];
