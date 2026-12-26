/* personalization.ts: chips toggle; the count and the continue button follow */
import { $, $$, on, type El } from '../../dom';

export function wirePersonalization(el: El): void {
  on(el, 'click', (e) => {
    const c = e.target.closest('.ui-chip');
    if (c) c.setAttribute('aria-pressed', String(c.getAttribute('aria-pressed') !== 'true'));
    const n = $$('.ui-chip[aria-pressed="true"]', el).length,
      go = $('.ui-personalization__q .ui-button', el),
      said = $('.ui-personalization__said', el);
    $('[data-count]', el).textContent = `${n}개 고름`;
    go.disabled = !n;
    go.dataset.state = n ? 'default' : 'disabled';
    el.dataset.state = n ? 'picked' : 'empty';
    if (e.target.closest('.ui-personalization__q .ui-button') && n)
      said.textContent = `${n}개 분야로 맞췄습니다`;
    else if (c) said.textContent = '';
  });
}
