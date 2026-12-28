/* order-confirmation.ts: the small button copies the order number, shows a check for a moment and says so */
import { copyText } from '../../copy';
import { $, on, type El } from '../../dom';
import { icon } from '../../icons';
import { toast } from '../../messages';

export function wireOrderConfirmation(
  el: El,
  {
    say = toast,
  }: {
    /** Says whether the number was copied, in place of the toast of messages.ts. */
    say?: typeof toast;
  } = {},
): void {
  const b = $('.ui-order-confirmation__no button', el),
    no = $('.ui-order-confirmation__no b', el);
  if (!b) return;
  on(b, 'click', () => {
    copyText(no.textContent!, el).then((ok) => {
      say(ok ? '주문 번호를 복사했습니다' : '복사하지 못했습니다', {
        type: ok ? 'success' : 'danger',
      });
      if (!ok) return;
      b.innerHTML = icon('check', 's');
      setTimeout(() => {
        b.innerHTML = icon('copy', 's');
      }, 1200);
    });
  });
}
