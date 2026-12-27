/* undo-ends.ts: a write can be undone for a day (UNDO_FOR). A screen that has been open for longer takes its offer back
   by itself. */
import { useCallback, useSyncExternalStore } from 'react';
import { UNDO_FOR } from './api';

const left = (time: string) => Date.parse(time) + UNDO_FOR - Date.now();

/** Tells once when the write of this time can no longer be undone, and never when that is so already. Gives what stops
    it. A timer stands still while the computer sleeps, so the clock is read again whenever the page is shown. */
export function whenUndoEnds(time: string, then: () => void): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const stop = () => {
    clearTimeout(timer);
    document.removeEventListener('visibilitychange', look);
  };
  const look = () => {
    clearTimeout(timer);
    if (left(time) > 0) return void (timer = setTimeout(look, left(time)));
    stop();
    then();
  };
  if (left(time) > 0) {
    document.addEventListener('visibilitychange', look);
    look();
  }
  return stop;
}

/** Whether the write of this time can still be undone; no time, no write. */
export const useUndo = (time?: string): boolean =>
  useSyncExternalStore(
    useCallback((again) => (time ? whenUndoEnds(time, again) : () => {}), [time]),
    () => time !== undefined && left(time) > 0,
  );
