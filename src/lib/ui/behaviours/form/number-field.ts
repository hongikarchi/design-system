/* number-field.ts: a number, grouped by threes as it is typed; what is taken and refused is
   number-text.ts, shared with the React component. data-decimals says how many places may follow the
   point (none when left out); a minus, - or −, is taken when data-min is below zero. A refused entry
   leaves the value and the helper line says why. On leaving the field a point with nothing after it
   goes and the value is checked against data-min and data-max; a value outside them is marked
   (aria-invalid) and the line says the limit. The plain number, without commas, is on the input as
   data-value. */
import { $, on, type El } from '../../dom';
import { icon } from '../../icons';
import { pastComma, places, rangeError, settleNumber, tidyNumber } from '../../number-text';

export function wireNumberField(el: El): void {
  const input = $('input', el),
    unit = $('.ui-number-field__unit', el);
  let help = $('.ui-help', el);
  if (!help) {
    help = document.createElement('span');
    help.className = 'ui-help';
    el.append(help);
  }
  help.setAttribute('aria-live', 'polite'); /* the reason is said when it appears */
  const min = el.dataset.min ? Number(el.dataset.min) : 0,
    max = el.dataset.max ? Number(el.dataset.max) : Infinity,
    decimals = places(el.dataset.decimals),
    note: string = help.dataset.tone === 'error' ? (help.dataset.note ?? '') : help.innerHTML;
  const say = (text: string) => {
    help.dataset.tone = 'error';
    help.innerHTML = icon('alert', 's') + text;
  };
  const quiet = () => {
    delete help.dataset.tone;
    help.innerHTML = note;
  };
  /* the limits, while typing too once the field is marked; the text itself is left as typed */
  const mark = () => {
    const wrong = rangeError(input.value, min, max);
    if (wrong) {
      input.setAttribute('aria-invalid', 'true');
      say(wrong);
    } else {
      input.removeAttribute('aria-invalid');
      quiet();
      if (el.dataset.state === 'error') el.dataset.state = 'default';
    }
  }; /* on leaving: a point with nothing after it goes, then the limits */
  const check = () => {
    input.value = last = settleNumber(input.value);
    input.dataset.value = last.replace(/,/g, '');
    mark();
  };

  let last: string = input.value;
  const sync = () => {
    const raw: string = input.value;
    const r = tidyNumber(raw, input.selectionStart ?? raw.length, min, last, decimals);
    input.value = last = r.text;
    input.dataset.value = r.text.replace(/,/g, '');
    if (document.activeElement === input) input.setSelectionRange(r.caret, r.caret);
    if (r.refused) say(r.refused);
    else if (input.getAttribute('aria-invalid') === 'true') mark();
    else quiet();
  };
  on(input, 'input', (e) => {
    if (!e.isComposing) sync();
  });
  on(input, 'compositionend', sync);
  on(input, 'keydown', (e) => {
    const at = input.selectionStart;
    if (at === null || at !== input.selectionEnd) return;
    const to = pastComma(input.value, at, e.key);
    if (to !== null) input.setSelectionRange(to, to);
  });
  on(input, 'blur', check);
  sync();
  if (input.value) check();
  /* the digits stop before the unit, however long it is, also once a hidden field is shown */
  if (unit) {
    const fit = () => {
      const w = unit.getBoundingClientRect().width;
      if (w) el.style.setProperty('--_unit', w + 'px');
    };
    new ResizeObserver(fit).observe(unit);
    fit();
  }
}
