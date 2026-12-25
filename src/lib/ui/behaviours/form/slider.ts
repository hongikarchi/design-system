/* slider.ts: fills the track up to the thumb and shows the value */
import { $, on, type El } from '../../dom';

export function wireSlider(el: El): void {
  const input = $('input', el),
    out = $('output', el);
  const sync = () => {
    const at = ((input.value - input.min) / (input.max - input.min)) * 100;
    input.style.setProperty('--_at', at + '%');
    if (out) out.textContent = input.value + '%';
  };
  on(input, 'input', sync);
  sync();
}
