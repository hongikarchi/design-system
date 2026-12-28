/* personalization.ts: chips toggle; the count and the continue button follow. Says ui-change at every press
   and ui-complete at 계속, each with the names of the picked ones as its detail (a chip's data-value, or its words) */
import { $, $$, on, type El } from '../../dom';

export function wirePersonalization(el: El): void {
  on(el, 'click', (e) => {
    const c = e.target.closest('.ui-chip');
    if (c) c.setAttribute('aria-pressed', String(c.getAttribute('aria-pressed') !== 'true'));
    const picked = $$('.ui-chip[aria-pressed="true"]', el).map(
        (x) => x.dataset.value ?? x.textContent!.trim(),
      ),
      n = picked.length,
      go = $('.ui-personalization__q .ui-button', el),
      said = $('.ui-personalization__said', el);
    $('[data-count]', el).textContent = `${n}개 고름`;
    go.disabled = !n;
    go.dataset.state = n ? 'default' : 'disabled';
    el.dataset.state = n ? 'picked' : 'empty';
    const tell = (type: string) =>
      el.dispatchEvent(new CustomEvent(type, { bubbles: true, detail: picked }));
    if (e.target.closest('.ui-personalization__q .ui-button') && n) {
      said.textContent = `${n}개 분야로 맞췄습니다`;
      tell('ui-complete');
    } else if (c) {
      said.textContent = '';
      tell('ui-change');
    }
  });
}
