/* pick.ts: one of the [data-pick] children is current (a menu bar, a list, a tab bar). No DOM at import. */
import { $$, on, type El } from './dom';

export function wirePick(el: El): void {
  on(el, 'click', (e) => {
    const it = e.target.closest('[data-pick]');
    if (!it || !el.contains(it) || it.getAttribute('aria-disabled') === 'true') return;
    $$('[data-pick]', el).forEach((x) =>
      x === it
        ? x.setAttribute('aria-current', el.dataset.current || 'page')
        : x.removeAttribute('aria-current'),
    );
  });
}
