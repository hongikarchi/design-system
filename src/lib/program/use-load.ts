/* use-load.ts: one read of the program for a React screen: what is being read, what came, or why not. */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ApiError } from './api';
import { asApiError } from './session';

export interface Load<T> {
  data?: T;
  error?: ApiError;
  /** Reads again; what was there stays until the new answer comes. */
  again(): void;
}
/** Reads when the screen opens and when `key` changes. An answer a later read has overtaken is dropped. */
export function useLoad<T>(read: () => Promise<T>, key: string): Load<T> {
  const [answer, setAnswer] = useState<{ key: string; data?: T; error?: ApiError }>();
  const turn = useRef(0);
  const latest = useRef(read);
  latest.current = read;
  const again = useCallback(() => {
    const mine = (turn.current += 1);
    latest.current().then(
      (data) => mine === turn.current && setAnswer({ key, data }),
      (e: unknown) => mine === turn.current && setAnswer({ key, error: asApiError(e) }),
    );
  }, [key]);
  useEffect(() => {
    again();
    return () => {
      turn.current += 1;
    };
  }, [again]);
  return answer?.key === key ? { data: answer.data, error: answer.error, again } : { again };
}
