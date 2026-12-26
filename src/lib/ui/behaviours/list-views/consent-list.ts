/* consent-list.ts: a required row (aria-disabled) stays ticked whatever is pressed. Its first row, "모두 허용", is wired
   on its own (wireCheckAll, on the same element) */
import { on, type El } from '../../dom';

export function wireConsentList(el: El): void {
  on(el, 'click', (e) => {
    if (e.target.closest('input[aria-disabled="true"]')) e.preventDefault();
  });
}
