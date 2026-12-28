/* password-strength.ts: follows the field whose id is in data-for as it is typed in; both stand in the page, or
   in one shadow root */
import { $, on, type El } from '../../dom';
import { PASSWORD_LEVELS, PASSWORD_RULES, passwordLevel } from '../../login-rules';

export function wirePasswordStrength(el: El): void {
  const input =
    el.dataset.for && ((el.getRootNode() as Document).getElementById?.(el.dataset.for) as El);
  if (!input) return;
  const meter = $('[role=meter]', el),
    word = $('.ui-password-strength__word', el);
  const sync = () => {
    const v = input.value,
      level = passwordLevel(v);
    el.dataset.level = level;
    word.textContent = PASSWORD_LEVELS[level][0];
    meter.setAttribute('aria-valuenow', PASSWORD_LEVELS[level][1] as any);
    meter.setAttribute('aria-valuetext', PASSWORD_LEVELS[level][0]);
    PASSWORD_RULES.forEach(([k, , f]) => {
      $(`[data-rule="${k}"]`, el).dataset.met = String(f(v));
    });
  };
  on(input, 'input', sync);
  sync();
}
