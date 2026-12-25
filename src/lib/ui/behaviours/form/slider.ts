/* slider.ts: fills the track up to the thumb and shows the value in the place of the number beside it: the unit is what
   the page wrote around that number. A range that is not written is the browser's own, 0 to 100. */
import { $, on, type El } from '../../dom';

/** Where the number stands in the words beside the input: the one that is its value, the thousands set apart or not
    (`1:100`, `1 200 kg`), or else the first; at the end where there is none. */
function place(words: string, value: string): [string, string] {
  const digits = value
    .replace('-', '[-−]')
    .replace('.', '[.,]')
    .replace(/\B(?=(\d{3})+\b)/g, '[\\s.,]?');
  const at =
    new RegExp(`(^|[^\\d.,])\\+?${digits}([.,]0+)?(?![.,]?\\d)`).exec(words) ??
    /[-+−]?\d+(?:[.,]\d+)*|$/.exec(words)!;
  return [words.slice(0, at.index) + (at[1] ?? ''), words.slice(at.index + at[0].length)];
}

export function wireSlider(el: El): void {
  const input = $('input', el),
    out = $('output', el);
  const [before, after] = place(out?.textContent ?? '', input.value);
  const sync = () => {
    const min = Number(input.min),
      max = input.max === '' ? 100 : Number(input.max);
    const at = ((input.value - min) / (max - min)) * 100 || 0; // a range of nothing: 0 / 0
    input.style.setProperty('--_at', at + '%');
    if (out) out.textContent = before + input.value + after;
  };
  on(input, 'input', sync);
  if (input.form) on(input.form, 'reset', () => setTimeout(sync)); // the form puts the value back after the event
  sync();
}
