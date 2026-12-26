/* infinite-scroll.ts: at the end of the pane it turns to "loading" and says ui-more; whoever listens adds rows and calls
   detail.done(true when nothing is left) */
import { on, type El } from '../../dom';

export function wireInfiniteScroll(el: El): void {
  let busy = false;
  on(el, 'scroll', () => {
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
          },
        },
      }),
    );
  });
}
