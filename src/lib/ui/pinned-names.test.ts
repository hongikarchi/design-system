import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { clearNames } from './pinned-names';

// a frame 300 wide whose names take 150 of it; the strip at its end is 16
let frame: { scrollLeft: number };
let longest: boolean;
let keys: boolean;
let menu: boolean;

/** Puts the focus on a control that lies from `left` to `right` in the frame, and says how far the frame moved. */
const focus = (left: number, right: number, cellIndex = 2) => {
  frame.scrollLeft = 100;
  const cell = {
    cellIndex,
    parentElement: { cells: [{ getBoundingClientRect: () => ({ right: 150 }) }] },
  };
  clearNames(
    frame as unknown as HTMLElement,
    {
      closest: (what: string) => (menu && what.includes('[popover]') ? {} : cell),
      matches: () => keys,
      getBoundingClientRect: () => ({ left, right }),
    } as unknown as Element,
  );
  return frame.scrollLeft - 100;
};

beforeEach(() => {
  [longest, keys, menu] = [true, true, false];
  vi.stubGlobal('getComputedStyle', () => ({ scrollPaddingRight: '16px' }));
  frame = {
    scrollLeft: 0,
    firstElementChild: { matches: () => longest },
    getBoundingClientRect: () => ({ right: 300 }),
  } as unknown as typeof frame;
});
afterEach(() => vi.unstubAllGlobals());

test('what lies behind the names comes out, its ring included', () => {
  expect(focus(90, 170)).toBe(-64);
  expect(focus(151, 231)).toBe(-3);
});

test('what runs past the end comes in, but never so far that its start goes behind the names', () => {
  expect(focus(200, 310)).toBe(26);
  expect(focus(200, 400)).toBe(46);
});

test('what is in sight stays where it is, and so do the names themselves', () => {
  expect(focus(160, 280)).toBe(0);
  expect(focus(12, 140, 0)).toBe(0);
});

test('a menu open from a cell moves nothing: it would close', () => {
  menu = true;
  expect(focus(90, 170)).toBe(0);
});

test('a pressed button moves nothing, nor does a table without the option', () => {
  keys = false;
  expect(focus(90, 170)).toBe(0);
  [keys, longest] = [true, false];
  expect(focus(90, 170)).toBe(0);
});
