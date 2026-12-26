/* social-login.ts: on the group: the pressed button waits for the other account, the rest stand by */
import { $, $$, on, type El } from '../../dom';

export function wireSocialLogin(
  el: El,
  {
    onConnect,
  }: {
    /** Called with the pressed button's data-mark: the page goes on to that account, and calls `done` to put the
        buttons back. Left out, the pressed button goes on saying that it is connecting. */
    onConnect?: (mark: string, done: () => void) => void;
  } = {},
): void {
  on(el, 'click', (e) => {
    const b = e.target.closest('.ui-social-login');
    if (!b || b.dataset.state === 'connecting') return;
    const all = $$('.ui-social-login', el),
      label = $('.ui-social-login__label', b),
      was = label && label.textContent;
    b.dataset.state = 'connecting';
    b.setAttribute('aria-busy', 'true');
    if (label) label.textContent = '연결하는 중';
    all.forEach((x) => {
      if (x !== b) x.disabled = true;
    });
    onConnect?.(b.dataset.mark, () => {
      b.dataset.state = 'default';
      b.removeAttribute('aria-busy');
      if (label) label.textContent = was;
      all.forEach((x) => {
        x.disabled = false;
      });
    });
  });
}
