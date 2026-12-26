/* pagination.ts: the steps and the numbers move data-page between 1 and data-total; says ui-page with the page as its
   detail. The page may write both: numbers past the total are not shown, and a page past it becomes the last, which is
   said too, but once: a page that writes its own back each time would be told without end */
import { $, $$, on, type El } from '../../dom';

export function wirePagination(el: El): void {
  const [prev, next] = $$('.ui-pagination__step', el) as [El, El],
    count = $('.ui-pagination__count b', el);
  let at = 0;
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
      const rest = count.nextSibling; // " / 1,204": left as the page wrote it while it says the same
      if (rest)
        rest.textContent = rest.textContent!.replace(/\d[\d,]*/, (said) =>
          +said.replaceAll(',', '') === total ? said : total.toLocaleString('en'),
        );
    }
    prev.disabled = n <= 1;
    next.disabled = n >= total;
    if (had && el.contains(had) && (had.disabled || had.hidden)) {
      const now = $('[aria-current]', el);
      [had === prev ? next : had === next ? prev : now, now, prev]
        .find((b) => b && !b.disabled)
        ?.focus();
    }
    const moved = n < to && n !== at;
    at = n;
    if (tell || moved) el.dispatchEvent(new CustomEvent('ui-page', { bubbles: true, detail: n }));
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
