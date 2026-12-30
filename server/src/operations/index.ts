import { listCodeParts } from './code-parts.ts';
import { listCodeValues } from './code-values.ts';
import { createValuesFromCode, undoWrite } from './from-code.ts';
import { deletePart, listParts } from './parts.ts';
import {
  createDesignSystem,
  updateDesignSystem,
  updateLook,
  createPart,
  getPreset,
  listPresets,
} from './presets.ts';
import {
  createProject,
  deleteProject,
  getPreview,
  getProject,
  listActivity,
  listProjects,
  updateProjectMap,
} from './projects.ts';
import { connectAi, getAiConnection } from './ai.ts';
import { getFigmaVariables } from './figma.ts';
import type { Operation } from './registry.ts';
import { createValue, deleteValue, listValues, updateValue } from './values.ts';

/** Every operation of the program. To add one, define it (registry.ts) and name it here. */
export const operations: Operation[] = [
  listProjects,
  createProject,
  getProject,
  deleteProject,
  updateProjectMap,
  listValues,
  createValue,
  updateValue,
  deleteValue,
  listParts,
  createPart,
  deletePart,
  listCodeValues,
  createValuesFromCode,
  undoWrite,
  listCodeParts,
  listPresets,
  getPreset,
  createDesignSystem,
  updateDesignSystem,
  updateLook,
  getFigmaVariables,
  getAiConnection,
  connectAi,
  listActivity,
  getPreview,
];
