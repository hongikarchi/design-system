/* banner.ts: the cross hides it. Says ui-dismiss */
import { on, type El } from '../../dom';

export function wireBanner(el: El): void {
  on(el, 'click', (e) => {
    if (e.target.closest('.ui-banner__close')) {
      el.hidden = true;
      el.dispatchEvent(new CustomEvent('ui-dismiss', { bubbles: true }));
    }
  });
}
