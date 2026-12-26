/* infinite-scroll.ts: at its end it turns to "loading" and says ui-more; whoever listens adds rows and calls
   detail.done(true when nothing is left). Rows that do not fill the pane leave nothing to scroll: it goes on by itself
   as long as its end is seen and rows come. The first rows are the page's: an empty list asks for nothing, and an
   answer without a row is not asked for again until someone scrolls. "처음으로" goes back to the first row */
import { on, type El } from '../../dom';

export function wireInfiniteScroll(el: El): void {
  const list = el.firstElementChild ?? el,
    status = el.lastElementChild ?? el;
  let busy = false,
    came = false;
  const look = () => {
    if (busy || el.dataset.state === 'end' || el.scrollTop + el.clientHeight < el.scrollHeight - 4)
      return;
    busy = true;
    el.dataset.state = 'loading';
    el.dispatchEvent(
      new CustomEvent('ui-more', {
        bubbles: true,
        detail: {
          done: (end: boolean) => {
            busy = false;
            el.dataset.state = end ? 'end' : 'idle';
            again();
          },
        },
      }),
    );
  };
  const seen = new IntersectionObserver((told) => {
    if (told.at(-1)!.isIntersecting && list.childElementCount) look();
  });
  /** Watched anew, it tells whether the end is still seen under the rows that came. */
  const again = () => {
    if (busy || !came) return;
    came = false;
    seen.disconnect();
    seen.observe(status);
  };
  on(el, 'scroll', look);
  seen.observe(status);
  new MutationObserver(() => {
    came = true;
    again();
  }).observe(list, { childList: true });
  on(el, 'click', (e) => {
    if (!e.target.closest('.ui-infinite-scroll__again')) return;
    // the row, not the pane's own scroll: a pane without a height of its own scrolls with the page
    list.firstElementChild?.scrollIntoView({ block: 'nearest' });
    el.focus({ preventScroll: true });
  });
}
