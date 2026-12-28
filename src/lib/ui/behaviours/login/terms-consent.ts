/* terms-consent.ts: "agree to all" stands for every row; data-ok says whether the required ones are done. Sends
   ui-change (detail: { ok }) */
import { $, $$, on, type El } from '../../dom';

export function wireTermsConsent(el: El): void {
  const all = $('[data-all]', el),
    rows = $$('.ui-terms-consent__row input', el),
    status = $('.ui-terms-consent__status', el);
  const sync = () => {
    const n = rows.filter((c) => c.checked).length,
      left = rows.filter((c) => c.hasAttribute('data-required') && !c.checked).length;
    const done = n > 0 && n === rows.length; // no terms yet: nothing is agreed to
    all.checked = done;
    all.indeterminate = n > 0 && n < rows.length;
    el.dataset.state = done ? 'all-done' : left || !rows.length ? 'empty' : 'required-done';
    el.dataset.ok = String(!left);
    status.textContent = left ? `필수 ${left}개 남음` : '필수 완료';
    el.dispatchEvent(new CustomEvent('ui-change', { bubbles: true, detail: { ok: !left } }));
  };
  on(all, 'change', () => {
    rows.forEach((c) => {
      c.checked = all.checked;
    });
    sync();
  });
  rows.forEach((c) => on(c, 'change', sync));
  sync();
}
