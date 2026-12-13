/* react.ts: what the React components of src/components/ share (ADR-005): the data-* attributes of a root, written as
   UI.attrs writes them, and the line icons as React elements, drawn as UI.icon draws them. No DOM at import, so the
   components render on a server and in the node tests. */
import { createElement, type ReactElement } from 'react';
import { iconDefs } from './icons';

/** `{ 'data-<key>': value }` for every key with a value, as UI.attrs writes `data-<key>="<value>"`. Keys are the
    catalogue's (`has-action`), not the props' camelCase. */
export function dataProps(p: Record<string, string | undefined>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(p)) if (v !== undefined && v !== null) out[`data-${k}`] = v;
  return out;
}

/** The class names given, without the empty ones. */
export function cx(...names: (string | false | null | undefined)[]): string {
  return names.filter(Boolean).join(' ');
}

/** A line icon on the 24 unit grid, the same svg as UI.icon(name, size). */
export function uiIcon(name: string, size?: string | number): ReactElement {
  return createElement('svg', {
    className: 'ui-icon',
    ...(size ? { 'data-size': String(size) } : {}),
    viewBox: '0 0 24 24',
    'aria-hidden': true,
    dangerouslySetInnerHTML: { __html: iconDefs[name] || '' },
  });
}
