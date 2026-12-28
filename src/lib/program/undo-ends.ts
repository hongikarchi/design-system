/* undo-ends.ts: a write can be undone for a day (UNDO_FOR). A screen that has been open for longer takes its offer back
   by itself. */
import { useCallback, useSyncExternalStore } from 'react';
import { UNDO_FOR } from './api';

/** The same question as the server's: less than a day from the write, before it too, for a clock that was set back. */
const holds = (time: string) => Math.abs(Date.now() - Date.parse(time)) < UNDO_FOR;

/** Tells once when the write of this time can no longer be undone, and never when that is so already. Gives what stops
    it. A timer stands still while the computer sleeps, and the clock may be set, so the clock is read once a minute, as the
    server does, and whenever the page is shown. */
export function whenUndoEnds(time: string, then: () => void): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const stop = () => {
    clearTimeout(timer);
    document.removeEventListener('visibilitychange', look);
  };
  const look = () => {
    clearTimeout(timer);
    if (holds(time)) {
      const left = Date.parse(time) + UNDO_FOR - Date.now();
      return void (timer = setTimeout(look, Math.min(left, 60_000)));
    }
    stop();
    then();
  };
  if (holds(time)) {
    document.addEventListener('visibilitychange', look);
    look();
  }
  return stop;
}

/** Whether the write of this time can still be undone; no time, no write. */
export const useUndo = (time?: string): boolean =>
  useSyncExternalStore(
    useCallback((again) => (time ? whenUndoEnds(time, again) : () => {}), [time]),
    () => time !== undefined && holds(time),
  );
