/* compare.ts: whether a page looks as it did (docs/SPEC.md, "화면 비교"): each element's computed style and box, before a
   write of create_values_from_code and after it. `snapshotOf` runs in the page and keeps to itself, so that a check can
   hand it to a browser as it is; `differences` compares two snapshots anywhere. */

export interface Shot {
  /** The element's tag and place among its parent's children, from the body down: the same element on both sides. */
  path: string;
  /** A few words of its own text, to name it. */
  text: string;
  box: [number, number, number, number];
  style: Record<string, string>;
}
export interface Difference {
  path: string;
  text: string;
  box: Shot['box'];
  /** Each property that differs, with what it was and is. */
  changes: { property: string; before: string; after: string }[];
  /** Whether its box moved or changed size. */
  moved: boolean;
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

/** Every element under the body, in order. `root` is the address the project's files were opened at: a style names a
    picture by its whole address, which is another one before and after the write also when the picture is the same. */
export function snapshotOf(doc: Doc, root = ''): Shot[] {
  const shots: Shot[] = [];
  const walk = (el: El, path: string): void => {
    const style = doc.defaultView!.getComputedStyle(el);
    const kept: Record<string, string> = {};
    for (let i = 0; i < style.length; i += 1) {
      const name = style.item(i);
      // a custom property is the means, not the look: what it comes to shows in the others
      if (!name.startsWith('--')) kept[name] = style.getPropertyValue(name).replaceAll(root, '');
    }
    const r = el.getBoundingClientRect();
    const own = [...el.childNodes]
      .filter((n) => n.nodeType === 3)
      .map((n) => n.textContent)
      .join('')
      .trim()
      .slice(0, 24);
    shots.push({
      path,
      text: own,
      box: [r.x, r.y, r.width, r.height].map(Math.round) as Shot['box'],
      style: kept,
    });
    [...el.children].forEach((child, i) =>
      walk(child, `${path}/${child.tagName.toLowerCase()}[${i}]`),
    );
  };
  walk(doc.body, 'body');
  return shots;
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
