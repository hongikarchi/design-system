/* compare-target.ts: which write 화면 비교 shows (docs/SPEC.md, "화면 비교"): set by the change dialog of
   create_values_from_code once it has written, and by 활동; 코드에서 찾기 shows it while it is set. */

export interface CompareTarget {
  project: string;
  /** The id of the written entry. */
  id: string;
  /** When it was written: it is compared while it can be undone. */
  time: string;
  /** The files it wrote. */
  files: string[];
  /** The values merged, each with the value it became. */
  shifts: { from: string; to: string }[];
}

let target: CompareTarget | null = null;
const listeners = new Set<() => void>();

export const comparing = {
  get: (): CompareTarget | null => target,
  subscribe(fn: () => void) {
    listeners.add(fn);
    return () => void listeners.delete(fn);
  },
};
/** What each write compared in this page held, so that 활동 opens it again with its merges. */
const known = new Map<string, CompareTarget>();
export const knownWrite = (id: string): CompareTarget | undefined => known.get(id);

export function compareWrite(to: CompareTarget | null): void {
  if (to) known.set(to.id, to);
  target = to;
  listeners.forEach((fn) => fn());
}
