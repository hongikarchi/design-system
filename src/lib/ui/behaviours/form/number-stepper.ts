/* number-stepper.ts: minus and plus around a number, between data-min and data-max */
import { $, $$, on, type El } from '../../dom';

export function wireNumberStepper(el: El): void {
  const [minus, plus] = $$('button', el) as [El, El],
    input = $('input', el);
  const min = +el.dataset.min! || 0,
    max = +el.dataset.max! || 99;
  const set = (n: number) => {
    n = Math.max(min, Math.min(max, isNaN(n) ? min : n));
    input.value = n;
    if (el.dataset.state === 'disabled') return;
    minus.disabled = n <= min;
    plus.disabled = n >= max;
  };
  on(minus, 'click', () => set(+input.value - 1));
  on(plus, 'click', () => set(+input.value + 1));
  on(input, 'change', () => set(parseInt(input.value, 10)));
  on(input, 'keydown', (e) => {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      set(+input.value + 1);
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      set(+input.value - 1);
    }
  });
  set(+input.value);
}
