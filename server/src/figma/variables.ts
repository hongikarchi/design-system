import { groups, type FigmaCollection } from '../../../contracts/operations.ts';
import type { ReadValue } from '../project/values.ts';
import { hexOf } from './colors.ts';

/* `get_figma_variables` (docs/SPEC.md, "Figma"): a project's values in the form Figma's variables take. */

type Variable = FigmaCollection['variables'][number];

/** `--color-ink-2` is `color/ink/2`. */
export const figmaName = (css: string): string => css.replace(/^--/, '').replaceAll('-', '/');

/** A list of font families, or one family in quotes. */
const FAMILIES =
  /^(?:"[^"]*"|'[^']*')$|^(?:"[^"]*"|'[^']*'|[\w -]+)(?:\s*,\s*(?:"[^"]*"|'[^']*'|[\w -]+))+$/;

/** What a value comes to, as Figma types it. */
function typed(resolved: string): Pick<Variable, 'type' | 'value'> {
  const color = hexOf(resolved);
  if (color) return { type: 'COLOR', value: color };
  const length = /^([+-]?(?:\d+\.?\d*|\.\d+))(px|rem)?$/.exec(resolved);
  // a number in Figma has no unit: it is pixels, and a rem is 16 of them unless a page says otherwise
  if (length) return { type: 'FLOAT', value: Number(length[1]) * (length[2] === 'rem' ? 16 : 1) };
  // a text in Figma is set in one family: the first of the list is the one a browser takes when it has it
  if (FAMILIES.test(resolved))
    return {
      type: 'STRING',
      value: resolved
        .split(',')[0]!
        .trim()
        .replace(/^["']|["']$/g, ''),
    };
  return { type: 'STRING', value: resolved };
}

/** The values of `:root`, one collection per group that has any. */
export function figmaVariables(values: ReadValue[]): FigmaCollection[] {
  const atRoot = new Set(values.filter((one) => one.value !== null).map((one) => one.name));
  const all = values
    .filter((one) => atRoot.has(one.name))
    .map((one): { group: ReadValue['group']; variable: Variable } => {
      const ref = /^var\(\s*(--[^\s,)]+)\s*\)$/.exec(one.value!)?.[1];
      return {
        group: one.group,
        variable: {
          name: figmaName(one.name),
          ...typed(one.resolved!),
          ...(ref && atRoot.has(ref) ? { alias: figmaName(ref) } : {}),
        },
      };
    });
  return groups
    .map((name) => ({
      name,
      variables: all.filter((one) => one.group === name).map((one) => one.variable),
    }))
    .filter((collection) => collection.variables.length);
}
