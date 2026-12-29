import { ApiError, type Group, type InvalidReason } from '../../../contracts/operations.ts';
import { refuse } from '../errors.ts';
import { readCss } from './css.ts';
import { groupOf, isColor, refsOf, resolve, type ReadValue } from './values.ts';

/* Whether a value may be written: it must be one CSS value that cannot end its declaration, and fit its group. */

const invalid = (name: string, value: string, reason: InvalidReason, why: string): Error =>
  new ApiError('invalid_value', `${name}: "${value}" is not written: ${why}.`, [name], [], reason);

/** Checks that a name can be a CSS custom property. */
export function checkName(name: string): void {
  if (!/^--[a-z0-9][\w-]*$/i.test(name))
    throw invalid(name, name, 'name', 'a name is -- and then letters, digits and hyphens');
}

/** Checks that a text is one value and nothing else, so that it changes its own declaration only. */
export function checkText(name: string, value: string): void {
  if (!value.trim()) throw invalid(name, value, 'empty', 'it is empty');
  if (/[\r\n]|\/\*|\*\//.test(value))
    throw invalid(name, value, 'comment', 'it holds a comment or a line end');
  let read: string[];
  try {
    const { declarations, rootBlocks } = readCss(`:root{--x:${value};--y:0}`, name);
    read = rootBlocks.length === 1 ? declarations.map((d) => `${d.name}:${d.value}`) : [];
  } catch {
    read = [];
  }
  if (read.length !== 2 || read[0] !== `--x:${value.trim()}`)
    throw invalid(name, value, 'not_one_value', 'it is not one CSS value');
}

const BARE_NUMBER = /^[+-]?(\d+\.?\d*|\.\d+)$/;
/** Type values that are numbers without a unit. */
const COUNTS = /(^|-)(weight|height|leading)(-|$)/;

/** Checks that what a value comes to fits its group. `before` is what it came to until now. */
export function checkForm(
  name: string,
  group: Group,
  value: string,
  resolved: string,
  before: string | null,
): void {
  // a value that already is something else than its name says (a shadow named a colour) may stay so
  if (group === 'color' && !isColor(resolved) && (before === null || isColor(before)))
    throw invalid(name, value, 'not_a_colour', 'it is not a colour');
  if (group === 'other' || group === 'color') return;
  const bare = BARE_NUMBER.test(resolved) && Number(resolved) !== 0;
  // a project that writes this size as a bare number (paper millimetres) goes on doing so
  const usual = before !== null && BARE_NUMBER.test(before);
  if (bare && !usual && !(group === 'type' && COUNTS.test(name)))
    throw invalid(name, value, 'no_unit', 'it is a size without a unit');
  if (group !== 'line' && isColor(resolved))
    throw invalid(name, value, 'a_colour', `it is a colour, and the value's group is ${group}`);
  const size = /^[+-]?(\d|\.\d)|^[a-z-]+\(|^(auto|normal|none|inherit|[a-z]+-content)$/i;
  if ((group === 'space' || group === 'radius') && !size.test(resolved))
    throw invalid(name, value, 'not_a_size', 'it is not a size');
}

/** Checks a value against the values as they will be: its references lead somewhere and not back to itself. */
export function checkReferences(values: ReadValue[], changed: ReadValue, theme?: string): void {
  const { name } = changed;
  const byName = new Map(values.map((value) => [value.name, value]));
  const written = (theme ? changed.themes[theme]?.value : changed.value) ?? '';
  for (const [, ref, next] of written.matchAll(/var\(\s*(--[^\s,)]+)\s*([,)])/g))
    if (!byName.has(ref!) && next === ')')
      throw refuse('value_not_found', `${name} would refer to ${ref}, which is not declared.`, [
        ref!,
      ]);
  const declared = (other: string): string | undefined => {
    const value = byName.get(other);
    return (theme ? value?.themes[theme]?.value : undefined) ?? value?.value ?? undefined;
  };
  const resolved = resolve(written, declared, [name]);
  const leadsBack = (): boolean => {
    const refs = new Set(refsOf(written));
    // grows while it is walked
    for (const ref of refs) for (const to of refsOf(declared(ref) ?? '')) refs.add(to);
    return refs.has(name);
  };
  // past a limit no text is left to tell a circle from a long way
  const circle =
    resolved === null ? leadsBack() : refsOf(resolved).some((ref) => declared(ref) !== undefined);
  if (circle)
    throw invalid(name, written, 'refers_to_itself', 'its references lead back to itself');
}

/** Checks the group a new value is asked to be in against the one its name and form give it. */
export function checkGroup(name: string, group: Group, value: string, resolved: string): void {
  const given = groupOf(name, resolved);
  if (given !== group)
    throw invalid(
      name,
      value,
      'other_group',
      `by its name and form it belongs to the group ${given}, not ${group}; a name of that group has the group's word in it (--${group}-…)`,
    );
}
