/* nav.ts: where the program is (docs/SPEC.md, "Screens" and "Flow"): the screen, its state, and a dialog over it,
   the open project and the chosen row. Kept in the address (/app/<screen>?state=…&dialog=…&dstate=…&project=…&item=…)
   so that every screen and state opens by its own address and the browser's back button steps back through them.
   The screen, state and dialog are also how each is put on the Figma canvas: its frame is named by frameName. */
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
  /** The open project, by its id: the first sample project when left out. Not part of the frame's name. */
  project?: string;
  /** The chosen row of the screen (a part, a value, an activity entry): the first when left out. Not part of the
      frame's name. */
  item?: string;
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
    project: q.get('project') || undefined,
    item: q.get('item') || undefined,
  };
}

export function hrefOf(p: Place): string {
  const q = new URLSearchParams();
  if (p.state) q.set('state', p.state);
  if (p.dialog) q.set('dialog', p.dialog);
  if (p.dstate) q.set('dstate', p.dstate);
  if (p.project) q.set('project', p.project);
  if (p.item) q.set('item', p.item);
  const s = q.toString();
  return `/app/${p.screen}${s ? '?' + s : ''}`;
}

/** The Figma frame of a place: `page:<screen>[-<state>]@pc`, a dialog's own name when one is open. */
export function frameName(p: Place): string {
  const [id, st] = p.dialog ? [p.dialog, p.dstate] : [p.screen, p.state];
  return `page:${id}${st ? '-' + st : ''}@pc`;
}

const listeners = new Set<() => void>();
/* a close that went back and has not landed yet: a second press (a double click on 취소) must not go back again */
let closing = false;
const landed = () => {
  closing = false;
};
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  window.addEventListener('popstate', landed); /* the same function is added once */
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

/** The states drawn on a project of their own (src/lib/program/sample.ts): no design system on the project just
    linked, the gone folder on the one whose folder is gone, the filled map on the one that keeps a map. */
const projectOfState: Record<string, string> = {
  'no-design-system': 'exhibition',
  'root-missing': 'archive',
  apply: 'exhibition',
};

/** The id of the project a place shows: its own, else the one its state is drawn on, else the first. */
export function projectIdOf(p: Place): string {
  if (p.project) return p.project;
  if (p.screen === 'map' && p.state === 'rows') return 'competition';
  return projectOfState[p.state ?? ''] ?? 'office-site';
}

/** How a move enters the browser's history: `push` adds a step (back returns), `replace` takes the current step's
    place (a step inside a dialog, a write that closes it), `close` returns to the step that opened the dialog (the
    place goes only where the dialog was opened by its address), so back does not open the dialog again. */
export type Move = 'push' | 'replace' | 'close';

/** Goes to a place. The open project carries over when the place does not name one. */
export function go(p: Place, move: Move = 'push') {
  /* the project the current place shows, unless it is the first (kept out of the address) */
  const here = projectIdOf(placeOf(location));
  const project = p.project ?? (projectIdOf(p) !== 'office-site' ? undefined : here);
  const href = hrefOf({ ...p, project: project === 'office-site' ? undefined : project });
  const from = location.pathname + location.search;
  const opener = (history.state as { from?: string } | null)?.from;
  if (move === 'close' && closing) return;
  if (move === 'close' && opener) {
    closing = true;
    history.back();
  } else if (move === 'push') history.pushState({ from }, '', href);
  else history.replaceState(history.state, '', href);
  listeners.forEach((fn) => fn());
}

/** Props that make an element lead to a place: on the screen a press goes there, in Figma (data-to) the prototype
    link does. */
export function to(p: Place, move: Move = 'push') {
  return {
    'data-to': frameName(p),
    onClick: (e: MouseEvent) => {
      e.preventDefault();
      go(p, move);
    },
  };
}
