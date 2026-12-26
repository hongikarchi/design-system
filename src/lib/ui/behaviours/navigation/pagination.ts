/* pagination.ts: the steps and the numbers move data-page between 1 and data-total; says ui-page with the page as its
   detail */
import { $, $$, on, type El } from '../../dom';

export function wirePagination(el: El): void {
  const total = +el.dataset.total! || 1;
  const [prev, next] = $$('.ui-pagination__step', el) as [El, El],
    count = $('.ui-pagination__count b', el);
  const go = (n: number, tell: boolean) => {
    n = Math.max(1, Math.min(total, n));
    el.dataset.page = n as any;
    $$('.ui-pagination__page', el).forEach((b) =>
      +b.dataset.page! === n
        ? b.setAttribute('aria-current', 'page')
        : b.removeAttribute('aria-current'),
    );
    if (count) count.textContent = n as any;
    const had = document.activeElement as El;
    prev.disabled = n <= 1;
    next.disabled = n >= total;
    if (had && el.contains(had) && had.disabled) (had === prev ? next : prev).focus();
    if (tell) el.dispatchEvent(new CustomEvent('ui-page', { bubbles: true, detail: n }));
  };
  on(el, 'click', (e) => {
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    go(b.dataset.step ? +el.dataset.page! + +b.dataset.step : +b.dataset.page!, true);
  });
  go(+el.dataset.page! || 1, false);
}
