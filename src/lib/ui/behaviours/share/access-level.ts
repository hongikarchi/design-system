/* access-level.ts: the menu picks (wireMenu, on the same element); this keeps the button and the root in step: the root
   holds data-level, and data-who names the person. "권한 없애기" is announced as ui-remove for whatever list the control
   sits in */
import { $, on, type El } from '../../dom';

export function wireAccessLevel(el: El): void {
  const b = $('.ui-access-level__button', el),
    val = $('.ui-access-level__value', el);
  on(el, 'ui-pick', (e) => {
    const v = e.detail.dataset.value,
      name = e.detail.textContent;
    if (v === 'remove') return el.dispatchEvent(new CustomEvent('ui-remove', { bubbles: true }));
    el.dataset.level = v;
    val.textContent = name;
    if (el.dataset.who) b.setAttribute('aria-label', `${el.dataset.who} 권한: ${name}`);
  });
}
