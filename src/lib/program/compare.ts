/* compare.ts: whether a page looks as it did (docs/SPEC.md, "화면 비교"): each element's computed style and box, before a
   write of create_values_from_code and after it, as the page itself tells them (contracts/measure.js). */
import type { Measured, Shot } from '../../../contracts/measure.js';

export interface Difference {
  path: string;
  text: string;
  box: Shot['box'];
  /** Each property that differs, with what it was and is. */
  changes: { property: string; before: string; after: string }[];
  /** Whether its box moved or changed size. */
  moved: boolean;
}

/** More than any page a person writes has. */
const MOST_ELEMENTS = 50_000;
/** A style may hold a whole picture as text. */
const LONGEST = 4_000_000;

/** What a page told of itself (contracts/measure.js), or null when it has another shape. `properties` are
    those a computed style has in this browser. */
export function measuredOf(told: unknown, properties: ReadonlySet<string>): Measured | null {
  const isText = (one: unknown): one is string => typeof one === 'string' && one.length <= LONGEST;
  const isObject = (one: unknown): one is Record<string, unknown> =>
    typeof one === 'object' && one !== null;
  const isShot = (one: unknown): one is Shot =>
    isObject(one) &&
    isText(one.path) &&
    isText(one.text) &&
    Array.isArray(one.box) &&
    one.box.length === 4 &&
    one.box.every(Number.isFinite) &&
    isObject(one.style) &&
    Object.entries(one.style).every(([name, value]) => properties.has(name) && isText(value));
  return isObject(told) &&
    isText(told.title) &&
    Number.isFinite(told.height) &&
    Array.isArray(told.shots) &&
    told.shots.length <= MOST_ELEMENTS &&
    told.shots.every(isShot)
    ? { title: told.title.slice(0, 200), height: Number(told.height), shots: told.shots }
    : null;
}

/** The elements whose look differs; empty when the page looks as it did. */
export function differences(before: Shot[], after: Shot[]): Difference[] {
  const now = new Map(after.map((shot) => [shot.path, shot]));
  const found: Difference[] = [];
  for (const was of before) {
    const is = now.get(was.path);
    if (!is) {
      found.push({ path: was.path, text: was.text, box: was.box, changes: [], moved: true });
      continue;
    }
    const changes = Object.keys(was.style)
      .filter((property) => was.style[property] !== is.style[property])
      .map((property) => ({
        property,
        before: was.style[property]!,
        after: is.style[property] ?? '',
      }));
    const moved = was.box.some((n, i) => n !== is.box[i]);
    if (changes.length || moved)
      found.push({ path: was.path, text: was.text, box: is.box, changes, moved });
  }
  return found;
}
