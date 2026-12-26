/* permission-priming.ts: allow brings the system's own question, which stands in the element
   (.ui-permission-priming__system), and says what was answered; later leaves it for another time */
import { $, on, type El } from '../../dom';

export function wirePermissionPriming(el: El): void {
  const sys = $('.ui-permission-priming__system', el),
    said = $('.ui-permission-priming__said', el),
    main = $('.ui-permission-priming__foot .ui-button', el);
  let t = 0;
  const say = (text: string) => {
    el.dataset.answered = 'true';
    said.hidden = false;
    said.textContent = text;
    clearTimeout(t);
    t = window.setTimeout(() => {
      el.removeAttribute('data-answered');
      said.hidden = true;
    }, 2400);
  };
  on(main, 'click', () => {
    sys.hidden = false;
    $('[data-answer="yes"]', sys).focus();
  });
  on($('[data-later]', el), 'click', () => say('설정에서 언제든 켤 수 있습니다'));
  on(sys, 'click', (e) => {
    const b = e.target.closest('[data-answer]');
    if (!b) return;
    sys.hidden = true;
    say(b.dataset.answer === 'yes' ? '켰습니다' : '꺼 두었습니다');
    el.focus();
  });
}
