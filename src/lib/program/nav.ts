/* nav.ts: where the program is (docs/SPEC.md, "Screens" and "Flow"): the screen, its state, and a dialog over it.
   Kept in the address (/app/<screen>?state=…&dialog=…&dstate=…) so that every screen and state opens by its own
   address, which is also how each is put on the Figma canvas: its frame is named by frameName. */
import { useSyncExternalStore, type MouseEvent } from 'react';

export const screens = [
  { id: 'projects', ko: '프로젝트' },
  { id: 'overview', ko: '개요' },
  { id: 'values', ko: '값' },
  { id: 'parts', ko: '부품' },
  { id: 'from-code', ko: '코드에서 찾기' },
  { id: 'map', ko: '대응 파일' },
  { id: 'figma', ko: 'Figma 변수' },
  { id: 'presets', ko: '프리셋' },
  { id: 'activity', ko: '활동' },
] as const;
export type ScreenId = (typeof screens)[number]['id'];
export type DialogId = 'link-project' | 'change';

/** The screens of the open project, in the side column's order. */
export const projectScreens: ScreenId[] = [
  'overview',
  'values',
  'parts',
  'from-code',
  'map',
  'figma',
];

export interface Place {
  screen: ScreenId;
  state?: string;
  dialog?: DialogId;
  dstate?: string;
}

export function placeOf(loc: { pathname: string; search: string }): Place {
  const id = loc.pathname.replace(/^.*\/app\/?/, '').replace(/\/$/, '');
  const q = new URLSearchParams(loc.search);
  const screen = (screens.some((s) => s.id === id) ? id : 'projects') as ScreenId;
  return {
    screen,
    state: q.get('state') || undefined,
    dialog: (q.get('dialog') as DialogId) || undefined,
    dstate: q.get('dstate') || undefined,
  };
}

export function hrefOf(p: Place): string {
  const q = new URLSearchParams();
  if (p.state) q.set('state', p.state);
  if (p.dialog) q.set('dialog', p.dialog);
  if (p.dstate) q.set('dstate', p.dstate);
  const s = q.toString();
  return `/app/${p.screen}${s ? '?' + s : ''}`;
}

/** The Figma frame of a place: `page:<screen>[-<state>]@pc`, a dialog's own name when one is open. */
export function frameName(p: Place): string {
  const [id, st] = p.dialog ? [p.dialog, p.dstate] : [p.screen, p.state];
  return `page:${id}${st ? '-' + st : ''}@pc`;
}

const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  window.addEventListener('popstate', fn);
  return () => {
    listeners.delete(fn);
    window.removeEventListener('popstate', fn);
  };
};
let last = '';
let lastPlace: Place = { screen: 'projects' };
const snapshot = () => {
  const key = location.pathname + location.search;
  if (key !== last) {
    last = key;
    lastPlace = placeOf(location);
  }
  return lastPlace;
};

/** The current place, following the address. */
export const usePlace = (): Place => useSyncExternalStore(subscribe, snapshot, () => lastPlace);

export function go(p: Place) {
  history.pushState(null, '', hrefOf(p));
  listeners.forEach((fn) => fn());
}

/** Props that make an element lead to a place: on the screen a press goes there, in Figma (data-to) the prototype
    link does. */
export function to(p: Place) {
  return {
    'data-to': frameName(p),
    onClick: (e: MouseEvent) => {
      e.preventDefault();
      go(p);
    },
  };
}
