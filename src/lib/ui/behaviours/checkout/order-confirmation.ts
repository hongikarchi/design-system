/* order-confirmation.ts: the small button copies the order number and shows a check for a moment */
import { $, on, type El } from '../../dom';
import { icon } from '../../icons';
import { toast } from '../../messages';

export function wireOrderConfirmation(
  el: El,
  {
    say = toast,
  }: {
    /** Says that the number was copied, in place of the toast of messages.ts. */
    say?: typeof toast;
  } = {},
): void {
  const b = $('.ui-order-confirmation__no button', el),
    no = $('.ui-order-confirmation__no b', el);
  if (!b) return;
  on(b, 'click', () => {
    try {
      if (navigator.clipboard) navigator.clipboard.writeText(no.textContent!).catch(() => {});
    } catch (err) {
      /* not allowed here */
    }
    b.innerHTML = icon('check', 's');
    setTimeout(() => {
      b.innerHTML = icon('copy', 's');
    }, 1200);
    say('주문 번호를 복사했습니다', { type: 'success' });
  });
}
