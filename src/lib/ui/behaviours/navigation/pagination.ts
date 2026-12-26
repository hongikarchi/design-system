/* pagination.ts: the steps and the numbers move data-page between 1 and data-total; says ui-page with the page as its
   detail. The page may write both: numbers past the total are not shown, and a page past it becomes the last, which is
   said once for each total, or a page that writes its own back would be told without end */
import { $, $$, on, type El } from '../../dom';

export function wirePagination(el: El): void {
  const [prev, next] = $$('.ui-pagination__step', el) as [El, El],
    count = $('.ui-pagination__count b', el);
  let total = 0,
    said = false;
  const go = (to: number, tell: boolean) => {
    const numbers = $$('.ui-pagination__page', el),
      rest = count?.nextSibling, // " / 1,204"
      of = +(rest?.textContent!.replace(/\D/g, '') ?? 0);
    // without a total, as many as are written
    const now = +el.dataset.total! || Math.max(1, of, ...numbers.map((b) => +b.dataset.page!));
    if (now !== total) [total, said] = [now, false];
    const n = Math.max(1, Math.min(total, to)),
      had = document.activeElement as El;
    if (+el.dataset.page! !== n) el.dataset.page = n as any; // watched below: written again it would never end
    numbers.forEach((b) => {
      b.hidden = +b.dataset.page! > total;
      if (+b.dataset.page! === n) b.setAttribute('aria-current', 'page');
      else b.removeAttribute('aria-current');
    });
    const shown = numbers.filter((b) => !b.hidden),
      last = shown.at(-1);
    // a gap that no number follows any more
    for (const gap of $$('*', el))
      if (/^\s*(…|⋯|\.{3})\s*$/.test(gap.textContent!))
        gap.hidden = !last || !(gap.compareDocumentPosition(last) & Node.DOCUMENT_POSITION_FOLLOWING);
    if (count) {
      count.textContent = n.toLocaleString('en');
      if (rest && of !== total)
        rest.textContent = rest.textContent!.replace(/\d[\d,]*/, total.toLocaleString('en'));
    }
    prev.disabled = n <= 1;
    next.disabled = n >= total;
    if (had && el.contains(had) && (had.disabled || had.hidden)) {
      const other = had === prev ? next : had === next ? prev : null;
      const to = [other, $('[aria-current]', el), last].find((b) => b && !b.disabled && !b.hidden);
      if (!to) el.tabIndex = -1; // nothing is left to press
      (to ?? el).focus();
    }
    if (tell || (n < to && !said)) {
      said ||= n < to;
      el.dispatchEvent(new CustomEvent('ui-page', { bubbles: true, detail: n }));
    }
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
