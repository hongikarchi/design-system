/* pagination.ts: the steps and the numbers move data-page between 1 and data-total; says ui-page with the page as its
   detail. The page may write both: numbers past the total are not shown, and a page past it becomes the last, which is
   said too */
import { $, $$, on, type El } from '../../dom';

export function wirePagination(el: El): void {
  const [prev, next] = $$('.ui-pagination__step', el) as [El, El],
    count = $('.ui-pagination__count b', el);
  const go = (to: number, tell: boolean) => {
    const total = +el.dataset.total! || 1,
      n = Math.max(1, Math.min(total, to)),
      had = document.activeElement as El;
    if (+el.dataset.page! !== n) el.dataset.page = n as any; // watched below: written again it would never end
    $$('.ui-pagination__page', el).forEach((b) => {
      b.hidden = +b.dataset.page! > total;
      if (+b.dataset.page! === n) b.setAttribute('aria-current', 'page');
      else b.removeAttribute('aria-current');
    });
    if (count) {
      count.textContent = n as any;
      const rest = count.nextSibling; // " / 5"
      if (rest) rest.textContent = rest.textContent!.replace(/\d[\d,]*/, String(total));
    }
    prev.disabled = n <= 1;
    next.disabled = n >= total;
    if (had && el.contains(had) && (had.disabled || had.hidden))
      (had === prev ? next : had === next ? prev : $('[aria-current]', el))?.focus();
    if (tell || n < to) el.dispatchEvent(new CustomEvent('ui-page', { bubbles: true, detail: n }));
  };
  const look = () => go(+el.dataset.page! || 1, false);
  on(el, 'click', (e) => {
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    go(b.dataset.step ? +el.dataset.page! + +b.dataset.step : +b.dataset.page!, true);
  });
  look();
  new MutationObserver(look).observe(el, {
    attributes: true,
    attributeFilter: ['data-page', 'data-total'],
  });
}
