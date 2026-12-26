/* password-field.ts: the eye shows and hides what was typed; the help line warns about Caps Lock */
import { $, on, type El } from '../../dom';
import { icon } from '../../icons';

export function wirePasswordField(el: El): void {
  const input = $('.ui-password-field__input', el),
    b = $('.ui-password-field__toggle', el),
    help = $('.ui-help', el);
  const was = help ? help.innerHTML : '';
  on(b, 'click', () => {
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    el.dataset.visible = String(show);
    b.setAttribute('aria-pressed', String(show));
    b.innerHTML = icon(show ? 'eye-off' : 'eye');
  });
  const caps = (e: any) => {
    if (!help || !e.getModifierState) return;
    const locked = e.getModifierState('CapsLock');
    if (locked === (help.dataset.caps === 'true')) return;
    help.dataset.caps = String(locked);
    help.innerHTML = locked ? icon('alert', 's') + 'Caps Lock이 켜져 있습니다' : was;
  };
  on(input, 'keydown', caps);
  on(input, 'keyup', caps);
}
