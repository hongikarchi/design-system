/* date-field.ts: three number boxes; arrows step a box, two digits move on, the weekday follows */
import { pad, WEEKDAYS as WD } from '../../days';
import { $, $$, on, type El } from '../../dom';
import { icon } from '../../icons';

export function wireDateField(el: El): void {
  const [y, m, d] = $$('input', el) as [El, El, El],
    box = $('.ui-date-field__box', el),
    wd = $('.ui-date-field__wd', el),
    help = $('.ui-help', el);
  const hint = help.innerHTML;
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
    let pressed = false,
      keep = false,
      mouse = false;
    on(inp, 'focus', () => {
      inp.select();
      /* a dialog that opens on it: Safari puts the caret at the start after this */
      queueMicrotask(() => inp.selectionEnd || inp.select());
    });
    /* the press that brings the focus keeps all of the box selected; so does the first one on a box that had it already:
       a tap, as in Chrome, and a mouse while all of it is selected. The next places the caret */
    on(inp, 'pointerdown', (e) => {
      const all = inp.selectionEnd - inp.selectionStart === inp.value.length;
      keep = !inp.matches(':focus') || (!pressed && (e.pointerType === 'touch' || all));
      pressed = true;
      mouse = e.pointerType === 'mouse';
    });
    /* a mouse that moves as it presses would select a part or drag the text away, and the end of a press puts the caret
       where it was: Safari's after a finger, every browser's where a press before had put one */
    on(inp, 'mousedown', (e) => {
      if (!keep || !mouse) return;
      e.preventDefault();
      inp.focus({ preventScroll: true });
    });
    on(inp, 'mouseup', (e) => keep && e.preventDefault());
    on(inp, 'dragstart', (e) => e.preventDefault()); // digits dragged into the next box: a wrong date
    on(inp, 'blur', () => {
      pressed = false;
      if (inp.dataset.seg !== 'y' && inp.value.length === 1) {
        inp.value = pad(inp.value);
        check();
      }
    });
  });
  on(box, 'click', (e) => {
    if (e.target === box && !box.matches(':focus-within')) y.focus(); // not a press that began in a box of it
  });
}
