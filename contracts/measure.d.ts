export interface Shot {
  /** The element's tag and place among its parent's children, from the body down: the same element on both sides. */
  path: string;
  /** A few words of its own text, to name it. */
  text: string;
  box: [number, number, number, number];
  style: Record<string, string>;
}

/** What a page tells of itself. It comes from the page, so nothing in it is sure (`measuredOf`,
    src/lib/program/compare.ts). */
export interface Measured {
  title: string;
  /** How tall it is, all of it. */
  height: number;
  shots: Shot[];
}

/** What `snapshotOf` reads of a page: a Document, named by its shape so that checks run in Node type it too. */
interface El {
  tagName: string;
  children: ArrayLike<El> & Iterable<El>;
  childNodes: Iterable<{ nodeType: number; textContent: string | null }>;
  getBoundingClientRect(): { x: number; y: number; width: number; height: number };
}
interface Doc {
  body: El;
  defaultView: {
    getComputedStyle(el: El): {
      length: number;
      item(i: number): string;
      getPropertyValue(name: string): string;
    };
  } | null;
}

export function snapshotOf(doc: Doc, root?: string): Shot[];
export function answer(screens: string[], there: boolean): void;
