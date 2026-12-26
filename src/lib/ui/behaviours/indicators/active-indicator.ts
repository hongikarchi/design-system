/* active-indicator.ts: the bar slides under the picked tab */
import { $, $$, on, type El } from '../../dom';

export function wireActiveIndicator(el: El): void {
  const list = $$('[role=tab]', el),
    bar = $('.ui-active-indicator__bar', el);
  const put = (t: El) => {
    bar.style.setProperty('--_x', t.offsetLeft + 'px');
    bar.style.setProperty('--_w', t.offsetWidth + 'px');
  };
  const pick = (t: El, focus?: boolean) => {
    list.forEach((x) => {
      x.setAttribute('aria-selected', String(x === t));
      x.tabIndex = x === t ? 0 : -1;
    });
    put(t);
    if (focus) t.focus();
  };
  list.forEach((t) => on(t, 'click', () => pick(t)));
  on(el, 'keydown', (e) => {
    const i = list.indexOf(document.activeElement as El),
      k = ({ ArrowRight: 1, ArrowLeft: -1 } as Record<string, number>)[e.key];
    if (i < 0 || !k) return;
    e.preventDefault();
    pick(list[(i + k + list.length) % list.length]!, true);
  });
  requestAnimationFrame(() => {
    el.dataset.ready = '';
    put($('[aria-selected="true"]', el) || list[0]);
  });
}
