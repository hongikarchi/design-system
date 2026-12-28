/* check-all.ts: the first checkbox in the element stands for the rest; one that is aria-disabled stays as it is */
import { $$, on, type El } from '../../dom';

export function wireCheckAll(el: El): void {
  const [all, ...rest] = $$('input[type=checkbox]', el) as [El, ...El[]];
  const sync = () => {
    const n = rest.filter((c) => c.checked).length;
    all.checked = n > 0 && n === rest.length;
    all.indeterminate = n > 0 && n < rest.length;
  };
  on(all, 'change', () => {
    rest.forEach((c) => {
      if (c.getAttribute('aria-disabled') !== 'true') c.checked = all.checked;
    });
    sync();
  });
  rest.forEach((c) => on(c, 'change', sync));
  sync();
}
