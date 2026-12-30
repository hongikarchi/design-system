/* infinite-scroll.ts: at its end it turns to "loading" and says ui-more; whoever listens adds rows and calls
   detail.done(true when nothing is left), or detail.failed() when they did not come: then nothing is asked for until
   its button is pressed. Rows that do not fill the pane leave nothing to scroll: it goes on by itself
   as long as its end is seen and the calls bring rows. After one that brought none it waits until its end comes into
   sight anew or someone scrolls, whatever the page drew in the list meanwhile: a row put in while it reads and taken out
   again would have a server that fails asked at every frame. The first rows are the page's: an empty list, and one that
   the page has put at "loading", ask for nothing. "처음으로" goes back to the first row */
import { on, type El } from '../../dom';

export function wireInfiniteScroll(el: El): void {
  const list = () => el.firstElementChild ?? el, // looked up each time: a page may put a new one in its place
    rows = () => list().childElementCount;
  let busy = false,
    end = false, // its end is seen
    had = 0; // the rows there were at the last call, until it has brought some
  const ask = () => {
    busy = true;
    had = rows();
    el.dataset.state = 'loading';
    el.dispatchEvent(
      new CustomEvent('ui-more', {
        bubbles: true,
        detail: {
          done: (end: boolean) => {
            busy = false;
            el.dataset.state = end ? 'end' : 'idle';
          },
          failed: () => {
            busy = false;
            el.dataset.state = 'failed';
          },
        },
      }),
    );
  };
  const look = () => {
    if (
      !busy &&
      !['end', 'loading', 'failed'].includes(el.dataset.state!) &&
      el.scrollTop + el.clientHeight >= el.scrollHeight - 4
    )
      ask();
  };
  const seen = new IntersectionObserver((told) => {
    end = told.at(-1)!.isIntersecting;
    const now = rows();
    if (busy || (end && now && now <= had)) return;
    had = 0; // longer, emptied or out of sight: the next time is a new one
    if (end && now) look();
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
    attributeFilter: ['data-state'],
  });
  on(el, 'scroll', look);
  // where nothing scrolls there is no scroll to hear; one movement of the hand is many events, and asks once
  let last = -Infinity;
  for (const kind of ['wheel', 'touchmove', 'keydown'])
    on(
      el,
      kind,
      (e) => {
        if (e.key && !['ArrowDown', 'PageDown', 'End'].includes(e.key)) return;
        const begins = e.timeStamp - last > 300;
        last = e.timeStamp;
        if (begins && end && rows()) look();
      },
      { passive: true },
    );
  on(el, 'click', (e) => {
    if (e.target.closest('.ui-infinite-scroll__retry')) {
      el.focus({ preventScroll: true }); // the button goes away
      ask();
    }
    if (!e.target.closest('.ui-infinite-scroll__again')) return;
    // the row, not the pane's own scroll: a pane without a height of its own scrolls with the page
    list().firstElementChild?.scrollIntoView({ block: 'nearest' });
    el.focus({ preventScroll: true });
  });
}
