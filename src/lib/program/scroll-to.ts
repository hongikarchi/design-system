/* scroll-to.ts: brings the row an address names into view, once per address (a value opened from 개요, a part from 값). */
import { useEffect } from 'react';

/** Scrolls the element whose data-figma is `name` into view when the name changes; nothing when it is undefined. */
export function useScrollTo(name: string | undefined) {
  useEffect(() => {
    if (name)
      document
        .querySelector(`[data-figma="${CSS.escape(name)}"]`)
        ?.scrollIntoView({ block: 'center' });
  }, [name]);
}
