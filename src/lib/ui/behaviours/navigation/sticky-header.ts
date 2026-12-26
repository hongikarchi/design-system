/* sticky-header.ts: marks itself (data-scrolled) once what it sticks to, a pane or the page, has been scrolled */
import { on, type El } from '../../dom';

/** What an element sticks to: the nearest box that scrolls, or the page. */
function scroller(el: El): Element {
  const root = document.documentElement;
  const cuts = (box: Element) => !/visible|clip/.test(getComputedStyle(box).overflowY);
  for (let box = el.parentElement; box && box !== root; box = box.parentElement)
    // what the body says of its overflow is the page's, unless the root says something of its own
    if (cuts(box) && (box !== document.body || cuts(root))) return box;
  return document.scrollingElement ?? root;
}

/** Calls `say` with whether something has gone under the element. Returns what ends it. */
export function whenScrolled(el: El, say: (scrolled: boolean) => void): () => void {
  const box = scroller(el),
    ended = new AbortController();
  const look = () => {
    if (!el.isConnected) return ended.abort(); // or the page would hold every header it ever had
    say(box.scrollTop > 0);
  };
  // the page's own scroll is said on the document
  on(box === document.scrollingElement ? document : box, 'scroll', look, {
    passive: true,
    signal: ended.signal,
  });
  if (box.scrollTop > 0) look();
  return () => ended.abort();
}

export function wireStickyHeader(el: El): void {
  whenScrolled(el, (scrolled) => (el.dataset.scrolled = String(scrolled)));
}
