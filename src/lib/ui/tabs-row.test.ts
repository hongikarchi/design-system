import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { wireTabsRow } from './tabs-row';

// seven tabs 50 wide in a row that shows 100 of them
let at: number, room: number, wide: number;
let tabs: object[];
let current: object | null;
let row: object | null;
let on: Record<string, { fn: (e?: object) => void; options?: AddEventListenerOptions }>;
let watching: Record<string, { fn: () => void; target: unknown; options?: MutationObserverInit }>;
let box: HTMLElement;

const watcher = (kind: string) =>
  class {
    constructor(public fn: () => void) {}
    observe(target: unknown, options?: MutationObserverInit) {
      watching[kind] = { fn: this.fn, target, options };
    }
    disconnect() {
      delete watching[kind];
    }
  };

/** What a finger or a wheel does: the row moves, and its scroll is heard. */
const scroll = (to: number) => {
  at = to;
  on.scroll!.fn();
};
const says = () => [at, box.dataset.scrolls];

beforeEach(() => {
  vi.stubGlobal('MutationObserver', watcher('changed'));
  vi.stubGlobal('ResizeObserver', watcher('sized'));
  [at, room, wide, on, watching] = [0, 100, 50, {}, {}];
  tabs = Array.from({ length: 7 }, (_, i) => ({
    getBoundingClientRect: () => ({ left: i * wide - at, right: (i + 1) * wide - at, width: wide }),
  }));
  current = tabs[0]!;
  row = {
    get scrollLeft() {
      return at;
    },
    set scrollLeft(v: number) {
      at = Math.max(0, Math.min(7 * wide - room, v));
    },
    get clientWidth() {
      return room;
    },
    get scrollWidth() {
      return Math.max(room, 7 * wide);
    },
    getBoundingClientRect: () => ({ left: 0, right: room, width: room }),
    querySelector: () => current,
  };
  box = {
    get firstElementChild() {
      return row;
    },
    dataset: {},
    addEventListener: (name: string, fn: () => void, options?: AddEventListenerOptions) =>
      (on[name] = { fn, options }),
    removeEventListener: (name: string, fn: () => void, options?: AddEventListenerOptions) => {
      if (on[name]?.fn === fn && on[name].options?.capture === options?.capture) delete on[name];
    },
  } as unknown as HTMLElement;
});
afterEach(() => vi.unstubAllGlobals());

test('the chosen tab is brought to the middle, and the box says on which sides there are more', () => {
  wireTabsRow(box);
  expect(says()).toEqual([0, 'end']);
  current = tabs[3]!;
  watching.changed!.fn();
  expect(says()).toEqual([125, 'start end']);
  current = tabs[6]!;
  watching.changed!.fn();
  expect(says()).toEqual([250, 'start']);
});

test('a row a person scrolled stays where it is when a count or the room changes', () => {
  wireTabsRow(box);
  scroll(250);
  expect(says()).toEqual([250, 'start']);
  wide = 52; // a count grew
  watching.changed!.fn();
  expect(says()).toEqual([250, 'start end']);
  room = 110;
  watching.sized!.fn();
  expect(says()).toEqual([250, 'start end']);
});

test('a chosen tab in sight stays in sight when the room changes', () => {
  current = tabs[3]!;
  wireTabsRow(box);
  room = 400;
  at = 0; // everything fits, so the browser takes the scroll back
  watching.sized!.fn();
  expect(says()).toEqual([0, undefined]);
  room = 100;
  watching.sized!.fn();
  expect(says()).toEqual([125, 'start end']);
});

test('a tab reached with the keys comes out from under a cue, one that is pressed stays under the pointer', () => {
  wireTabsRow(box);
  const scrollIntoView = vi.fn();
  for (const keys of [false, true]) {
    on.focusin!.fn({ target: { matches: () => keys, scrollIntoView } });
    expect(scrollIntoView).toHaveBeenCalledTimes(keys ? 1 : 0);
  }
});

test('tabs that are taken away leave no cue', () => {
  wireTabsRow(box);
  row = current = null;
  watching.changed!.fn();
  expect(box.dataset).toEqual({});
});

test('it hears the scroll of the row inside the box, what the tabs say of themselves, and lets go of all of it', () => {
  const off = wireTabsRow(box);
  expect(on.scroll!.options!.capture).toBe(true);
  expect(watching.changed!.target).toBe(box);
  expect(watching.changed!.options).toMatchObject({
    subtree: true,
    childList: true,
    characterData: true,
    attributeFilter: ['aria-selected'],
  });
  expect(watching.sized!.target).toBe(box);
  off();
  expect([on, watching]).toEqual([{}, {}]);
});
