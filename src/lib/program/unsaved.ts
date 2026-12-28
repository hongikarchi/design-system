/* unsaved.ts: whether the person has typed or chosen something here that is not saved. The program's window is told: it
   neither updates the program by itself nor ends a page nobody sees meanwhile (docs/SPEC.md, "Installing and
   running"). */
import { useEffect } from 'react';
import { getSession, subscribe } from './session';
import { inWindow, tellUnsaved, type Unsaved } from './shell';

/** Where the values changed on the page are kept until they are written: a project's own, or the catalogue's. */
export const changesKey = (project: string | null): string =>
  'ui-system.overrides' + (project ? '.' + project : '');
const changed = (key: string): boolean => !['{}', null].includes(localStorage.getItem(key));

/** The screens and dialogs that hold something now. */
const holding = new Set<symbol>();
/** The last text typed into a value's field that is no value yet: nothing else keeps it. */
let unfit: { field: HTMLInputElement; text: string } | null = null;
let told: Unsaved | undefined;

/** Tells the window, when it changed. */
export function sayUnsaved(): void {
  if (!inWindow()) return;
  const { projects } = getSession();
  // The changes of a project that is no longer linked wait for nobody; while the list cannot be read, any may be linked.
  // Values changed with no project open have nowhere to be saved, and stay as they are.
  const keys =
    projects?.map((p) => changesKey(p.id)) ??
    Object.keys(localStorage).filter((key) => key.startsWith(changesKey(null) + '.'));
  const now = keys.some(changed)
    ? 'changed'
    : holding.size > 0 || (unfit?.field.isConnected && unfit.field.value === unfit.text)
      ? 'unsaved'
      : 'saved';
  if (now !== told) tellUnsaved(now);
  told = now;
}
subscribe(sayUnsaved);

/** Text typed into a value's field: `fits` once it is a value, which is kept as a change. */
export function typed(field: HTMLInputElement, fits: boolean): void {
  unfit = fits ? null : { field, text: field.value };
  sayUnsaved();
}

/** A screen or a dialog holds what the person typed or chose, as long as `on`. */
export function useUnsaved(on: boolean): void {
  useEffect(() => {
    if (!on) return;
    const mine = Symbol();
    holding.add(mine);
    sayUnsaved();
    return () => {
      holding.delete(mine);
      sayUnsaved();
    };
  }, [on]);
}
