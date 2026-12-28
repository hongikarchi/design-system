import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { UNDO_FOR } from './api';
import { whenUndoEnds } from './undo-ends';

const START = Date.parse('2026-01-01T00:00:00.000Z');
const written = new Date(START).toISOString();
let page: EventTarget;

beforeEach(() => {
  page = new EventTarget();
  vi.stubGlobal('document', page);
  vi.useFakeTimers({ now: START });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test('the end is told once, a day after the write', () => {
  const ended = vi.fn();
  whenUndoEnds(written, ended);
  vi.advanceTimersByTime(UNDO_FOR - 1);
  page.dispatchEvent(new Event('visibilitychange'));
  expect(ended).not.toHaveBeenCalled();
  vi.advanceTimersByTime(1);
  expect(ended).toHaveBeenCalledTimes(1);
  page.dispatchEvent(new Event('visibilitychange'));
  vi.advanceTimersByTime(UNDO_FOR);
  expect(ended).toHaveBeenCalledTimes(1);
});

test('after the computer has slept past the end, it is told when the page is shown', () => {
  const ended = vi.fn();
  whenUndoEnds(written, ended);
  vi.setSystemTime(START + UNDO_FOR);
  expect(ended).not.toHaveBeenCalled();
  page.dispatchEvent(new Event('visibilitychange'));
  expect(ended).toHaveBeenCalledTimes(1);
});

test('after a sleep with the page in sight, it is told within a minute', () => {
  const ended = vi.fn();
  whenUndoEnds(written, ended);
  vi.setSystemTime(START + UNDO_FOR);
  vi.advanceTimersByTime(60_000);
  expect(ended).toHaveBeenCalledTimes(1);
});

test('the clock set back a little keeps it, and set back by a day or more ends it', () => {
  const ended = vi.fn();
  whenUndoEnds(written, ended);
  vi.setSystemTime(START - 60 * 60 * 1000);
  vi.advanceTimersByTime(60_000);
  expect(ended).not.toHaveBeenCalled();
  vi.setSystemTime(START - 30 * UNDO_FOR);
  vi.advanceTimersByTime(60_000);
  expect(ended).toHaveBeenCalledTimes(1);
});

test('nothing is told once it is stopped, nor of a write that is over a day old', () => {
  const ended = vi.fn();
  whenUndoEnds(written, ended)();
  vi.advanceTimersByTime(UNDO_FOR);
  whenUndoEnds(written, ended);
  page.dispatchEvent(new Event('visibilitychange'));
  vi.advanceTimersByTime(UNDO_FOR);
  expect(ended).not.toHaveBeenCalled();
});
