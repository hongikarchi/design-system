/* coupon-field.ts: the code in data-code works, anything else is told so under the field. Says ui-coupon with true when
   the code is taken and with false when it is taken off again */
import { $, esc, on, type El } from '../../dom';
import { icon } from '../../icons';

export function wireCouponField(
  el: El,
  {
    hint = '',
    applied = '쿠폰을 적용했습니다',
  }: {
    /** The line under the field while nothing is wrong, written when the field is wired; empty when left out. */
    hint?: string;
    /** What is said when the code works. */
    applied?: string;
  } = {},
): void {
  const input = $('input', el),
    apply = $('.ui-coupon-field__row button', el),
    remove = $('.ui-coupon-field__applied button', el),
    help = $('.ui-help', el);
  const code = (el.dataset.code || '').toUpperCase();
  const say = (state: string, text: string, glyph?: string) => {
    el.dataset.state = state;
    help.innerHTML = (glyph ? icon(glyph, 's') : '') + esc(text);
    state === 'error' ? help.setAttribute('data-tone', 'error') : help.removeAttribute('data-tone');
    input.setAttribute('aria-invalid', String(state === 'error'));
  };
  if (!['error', 'applied'].includes(el.dataset.state!)) help.textContent = hint;
  const tryCode = () => {
    const v = input.value.trim().toUpperCase();
    if (!v) {
      say('error', '코드를 넣어 주세요', 'alert');
      return input.focus();
    }
    if (v !== code) {
      say('error', '쓸 수 없는 코드입니다', 'alert');
      input.focus();
      return input.select();
    }
    say('applied', applied, 'check');
    remove.focus();
    el.dispatchEvent(new CustomEvent('ui-coupon', { bubbles: true, detail: true }));
  };
  on(apply, 'click', tryCode);
  on(input, 'keydown', (e) => {
    if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      tryCode();
    }
  });
  on(input, 'input', () => {
    if (el.dataset.state === 'error') say('default', hint);
  });
  on(remove, 'click', () => {
    input.value = '';
    say('default', hint);
    input.focus();
    el.dispatchEvent(new CustomEvent('ui-coupon', { bubbles: true, detail: false }));
  });
}
