/* date-field.ts: three number boxes; arrows step a box, two digits move on, the weekday follows. The button in the well,
   where there is one, opens the <dialog> in the field (layer.ts) on the date typed; its calendar, wired on its own
   (inline-calendar.ts), says ui-date and the boxes take the day */
import { pad, WEEKDAYS as WD } from '../../days';
import { $, $$, on, type El } from '../../dom';
import { icon } from '../../icons';
import { closeLayer } from '../../layer';
import { pressKeeps } from '../../press-keeps';

export function wireDateField(el: El): void {
  const [y, m, d] = $$('.ui-date-field__box input', el) as [El, El, El],
    box = $('.ui-date-field__box', el),
    wd = $('.ui-date-field__wd', el),
    help = $('.ui-help', el);
  const hint = help.innerHTML;
  /** Marks what the boxes hold; gives the date when it is one. */
  const check = () => {
    const Y = +y.value,
      M = +m.value,
      D = +d.value,
      dt = new Date(Y, M - 1, D);
    const ok =
      y.value.length === 4 &&
      M >= 1 &&
      M <= 12 &&
      D >= 1 &&
      dt.getMonth() === M - 1 &&
      dt.getDate() === D;
    /* wrong only once every box is full: a year being retyped is not an error yet */
    const wrong = !ok && y.value.length === 4 && !!(m.value && d.value);
    [box, y, m, d].forEach((x) => x.setAttribute('aria-invalid', String(wrong)));
    wd.textContent = ok ? `(${WD[dt.getDay()]})` : '';
    if (!wrong) {
      help.removeAttribute('data-tone');
      help.innerHTML = hint;
    } else {
      help.dataset.tone = 'error';
      help.innerHTML =
        icon('alert', 's') +
        (M < 1 || M > 12 ? '월은 1부터 12까지입니다' : `${M}월에는 ${D}일이 없습니다`);
    }
    return ok ? `${y.value}-${pad(M)}-${pad(D)}` : '';
  };
  const lim: Record<string, [number, number]> = { y: [1900, 2100], m: [1, 12], d: [1, 31] };
  [y, m, d].forEach((inp, i, all) => {
    on(inp, 'keydown', (e) => {
      const k = ({ ArrowUp: 1, ArrowDown: -1 } as Record<string, number>)[e.key];
      if (k) {
        e.preventDefault();
        const [lo, hi] = lim[inp.dataset.seg!]!;
        let v = (+inp.value || 0) + k;
        if (v > hi) v = lo;
        if (v < lo) v = hi;
        inp.value = inp.dataset.seg === 'y' ? String(v) : pad(v);
        check();
      }
      if (e.key === 'ArrowRight' && inp.selectionStart === inp.value.length && all[i + 1]) {
        e.preventDefault();
        all[i + 1]!.focus();
        all[i + 1]!.select();
      }
      if (e.key === 'ArrowLeft' && inp.selectionStart === 0 && all[i - 1]) {
        e.preventDefault();
        all[i - 1]!.focus();
        all[i - 1]!.select();
      }
      if (e.key === 'Backspace' && !inp.value && all[i - 1]) {
        e.preventDefault();
        all[i - 1]!.focus();
      }
    });
    on(inp, 'input', (e) => {
      inp.value = inp.value.replace(/\D/g, '');
      /* a full box takes no digit, and Safari alone still says input, with '': the next box is not to get the rest */
      if (e.data !== '' && inp.value.length >= +inp.maxLength && all[i + 1]) {
        all[i + 1]!.focus();
        all[i + 1]!.select();
      }
      check();
    });
    const press = pressKeeps(true);
    on(inp, 'focus', () => {
      inp.select();
      /* a dialog that opens on it: Safari puts the caret at the start after this */
      queueMicrotask(() => inp.selectionEnd || inp.select());
    });
    on(inp, 'pointerdown', press.pointerDown);
    on(inp, 'mousedown', press.mouseDown);
    on(inp, 'mouseup', press.mouseUp);
    on(inp, 'dragstart', (e) => e.preventDefault()); // digits dragged into the next box: a wrong date
    on(inp, 'blur', (e) => {
      press.blur(e);
      if (inp.dataset.seg !== 'y' && inp.value.length === 1) {
        inp.value = pad(inp.value);
        check();
      }
    });
  });
  const layer = $<HTMLDialogElement>('dialog', el),
    days = layer && $('.ui-inline-calendar', layer);
  if (days) {
    /* before the press reaches the document, where layer.ts opens the dialog: the focus goes to the day it marks */
    on($('.ui-date-field__open', el), 'click', () => {
      const day = check();
      days.dataset.value = day;
      days.dataset.month = day.slice(0, 7);
      days.dispatchEvent(new Event('ui-draw'));
      ($('[aria-pressed="true"]', days) ?? $('[data-today]', days)).autofocus = true;
    });
    on(days, 'ui-date', (e) => {
      [y.value, m.value, d.value] = e.detail.value.split('-');
      check();
      closeLayer(layer);
    });
  }
  on(box, 'click', (e) => {
    if (e.target === box && !box.matches(':focus-within')) y.focus(); // not a press that began in a box of it
  });
}
