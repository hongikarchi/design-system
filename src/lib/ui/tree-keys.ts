/* tree-keys.ts: the keys of a tree (the WAI-ARIA tree pattern), shared by the registry's tree-view part and the React
   TreeView. Each row is a treeitem with its aria-level, and a branch says aria-expanded; the rows given are the ones
   shown, in order. No DOM at import. */

/** What a key does to a tree: the row to move to, or `toggle` to open or close the row the key was pressed on. */
export interface TreeMove {
  to?: HTMLElement;
  toggle?: boolean;
}

const level = (r: HTMLElement) => Number(r.getAttribute('aria-level')) || 1;

/** The parts of a key event the tree reads; a DOM KeyboardEvent and a React one both fit. */
export interface TreeKey {
  key: string;
  altKey?: boolean;
  ctrlKey?: boolean;
  metaKey?: boolean;
}

/** What `key` does on `row` among the rows shown: null when it is not a key of the tree (a key held with Alt, Ctrl or
    Cmd is the browser's, such as Alt+Left for Back); an empty move when it is one
    with nothing to do (the first row and ArrowUp), so the page does not scroll. Down and Up move one row; Home and End
    go to the first and last; Right opens a closed branch or moves into an open one; Left closes an open branch or moves
    to the row above it in the tree. */
export function treeMove(
  { key, altKey, ctrlKey, metaKey }: TreeKey,
  row: HTMLElement,
  shown: HTMLElement[],
): TreeMove | null {
  if (altKey || ctrlKey || metaKey) return null;
  const i = shown.indexOf(row);
  const open = row.getAttribute('aria-expanded');
  switch (key) {
    case 'ArrowDown':
      return { to: shown[i + 1] };
    case 'ArrowUp':
      return { to: shown[i - 1] };
    case 'Home':
      return { to: shown[0] };
    case 'End':
      return { to: shown[shown.length - 1] };
    case 'ArrowRight':
      if (open === 'false') return { toggle: true };
      if (open === 'true') {
        const next = shown[i + 1];
        return { to: next && level(next) > level(row) ? next : undefined };
      }
      return {};
    case 'ArrowLeft': {
      if (open === 'true') return { toggle: true };
      const up = shown
        .slice(0, i)
        .reverse()
        .find((r) => level(r) < level(row));
      return { to: up };
    }
    default:
      return null;
  }
}
