/* infinite-scroll.ts: at its end it turns to "loading" and says ui-more; whoever listens adds rows and calls
   detail.done(true when nothing is left). Rows that do not fill the pane leave nothing to scroll: it goes on by itself
   as long as its end is seen and each call brings more rows. After one that brought none it waits until someone scrolls
   or presses, whatever the page draws in the list meanwhile: a server that fails would be asked without end. The first
   rows are the page's: an empty list, and one that the page has put at "loading", ask for nothing. "처음으로" goes back
   to the first row */
import { on, type El } from '../../dom';

export function wireInfiniteScroll(el: El): void {
  // both looked up each time: a page may put new ones in their place
  const list = () => el.firstElementChild ?? el,
    rows = () => list().childElementCount,
    top = () => el.getBoundingClientRect().top;
  let busy = false,
    had = 0, // the rows there were at the last call, until it has brought more
    at = NaN, // where the list stood then
    end = false, // its end is seen
    left = false; // it was scrolled out of sight since
  const look = () => {
    if (
      busy ||
      /end|loading/.test(el.dataset.state!) ||
      el.scrollTop + el.clientHeight < el.scrollHeight - 4
    )
      return;
    busy = true;
    [had, at, left] = [rows(), top(), false];
    el.dataset.state = 'loading';
    el.dispatchEvent(
      new CustomEvent('ui-more', {
        bubbles: true,
        detail: {
          done: (end: boolean) => {
            busy = false;
            el.dataset.state = end ? 'end' : 'idle';
          },
        },
      }),
    );
  };
  const seen = new IntersectionObserver((told) => {
    end = told.at(-1)!.isIntersecting;
    // by a scroll of the page: a row put in and taken out leaves the list where it stands
    if (told.some((t) => !t.isIntersecting) && top() !== at) left = true;
    if (busy) return;
    if (rows() > had || !rows()) had = 0;
    if (end && rows() && (!had || left)) look();
  });
  /** Watched anew, it tells whether the end is still seen under what is there now. */
  const again = () => {
    if (busy) return;
    seen.disconnect();
    seen.observe(el.lastElementChild ?? el);
  };
  again();
  new MutationObserver(again).observe(el, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['data-state'],
  });
  on(el, 'scroll', look);
  // where there is nothing to scroll, this is how someone asks again
  for (const kind of ['wheel', 'touchmove', 'click'])
    on(el, kind, () => end && rows() && look(), { passive: true });
  on(el, 'click', (e) => {
    if (!e.target.closest('.ui-infinite-scroll__again')) return;
    // the row, not the pane's own scroll: a pane without a height of its own scrolls with the page
    list().firstElementChild?.scrollIntoView({ block: 'nearest' });
    el.focus({ preventScroll: true });
  });
}
