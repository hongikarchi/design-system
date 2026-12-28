/* coupon-field.ts: the page says whether a code works, so no code stands in the HTML; one that does not is told so under
   the field. Says ui-coupon with true when the code is taken and with false when it is taken off again */
import { $, esc, focused, on, type El } from '../../dom';
import { icon } from '../../icons';

export function wireCouponField(
  el: El,
  options: {
    /** Says whether the code works, asked at every try; the code comes in capitals, as it is shown when it is taken.
        Only true takes it. While a promise is out, the field waits; a refusal says that the code could not be checked,
        and so does an older page that hands over no check. */
    check: (code: string) => boolean | Promise<boolean>;
    /** The line under the field while nothing is wrong, written when the field is wired; empty when left out. */
    hint?: string;
    /** What is said when the code works. */
    applied?: string;
  },
): void {
  const { check, hint = '', applied = '쿠폰을 적용했습니다' } = options ?? ({} as typeof options);
  if (!check) console.error('UI: wireCouponField needs `check`; without it no code is taken');
  const input = $('input', el),
    apply = $('.ui-coupon-field__row button', el),
    remove = $('.ui-coupon-field__applied button', el),
    help = $('.ui-help', el);
  let asking = false;
  const say = (state: string, text: string, glyph?: string) => {
    el.dataset.state = state;
    help.innerHTML = (glyph ? icon(glyph, 's') : '') + esc(text);
    state === 'error' ? help.setAttribute('data-tone', 'error') : help.removeAttribute('data-tone');
    input.setAttribute('aria-invalid', String(state === 'error'));
  };
  if (!['error', 'applied'].includes(el.dataset.state!)) help.textContent = hint;
  const tryCode = async () => {
    if (asking) return;
    const v = input.value.trim().toUpperCase();
    if (!v) {
      say('error', '코드를 넣어 주세요', 'alert');
      return input.focus();
    }
    asking = input.readOnly = true;
    say('default', '확인하는 중');
    let good = false,
      wrong = '쓸 수 없는 코드입니다';
    try {
      good = (await check(v)) === true;
    } catch {
      wrong = '코드를 확인하지 못했습니다';
    }
    asking = input.readOnly = false;
    /* an answer that comes late leaves the focus where the person has gone on to */
    const here = document.activeElement === document.body || el.contains(focused(el));
    if (!good) {
      say('error', wrong, 'alert');
      if (here) input.focus();
      if (here) input.select();
      return;
    }
    $('.ui-coupon-field__applied b', el).textContent = v;
    say('applied', applied, 'check');
    if (here) remove.focus();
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
