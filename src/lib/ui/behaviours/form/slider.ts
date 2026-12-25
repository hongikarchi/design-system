/* slider.ts: fills the track up to the thumb and shows the value in the place of the number beside it: the unit is what
   the page wrote around that number. A range that is not written is the browser's own, 0 to 100. */
import { $, on, type El } from '../../dom';

export function wireSlider(el: El): void {
  const input = $('input', el),
    out = $('output', el);
  const words = out?.textContent;
  const sync = () => {
    const min = Number(input.min),
      max = input.max === '' ? 100 : Number(input.max);
    const at = ((input.value - min) / (max - min)) * 100 || 0; // a range of nothing: 0 / 0
    input.style.setProperty('--_at', at + '%');
    if (out) out.textContent = words.replace(/[-+−]?\d+([.,]\d+)*|$/, input.value);
  };
  on(input, 'input', sync);
  sync();
}
