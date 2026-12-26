/* color-picker.ts: the swatch opens the panel; the plane and the hue write a hex literal, a project colour writes
   var(--name), and what is typed is shown on the swatch as it is */
import { $, $$, on, type El } from '../../dom';
import { float } from '../../float';
import { pressFocus } from '../../press-focus';

export function wireColorPicker(el: El): void {
  const btn = $('.ui-color-picker__swatch', el),
    panel = $('.ui-color-picker__panel', el),
    input = $('.ui-color-picker__value', el),
    chip = $('.ui-value-swatch', btn),
    plane = $('.ui-color-picker__plane', el),
    thumb = $('.ui-color-picker__thumb', el),
    hue = $('.ui-color-picker__hue', el);
  if (panel.hasAttribute('data-static')) return;
  const f = float(btn, panel);
  on(panel, 'click', pressFocus);
  const show = (v: string) => {
    input.value = v;
    chip.style.setProperty('--_v', v);
  };
  /* hsv to hex: the plane's x is saturation, its y the brightness turned over */
  const hex = (h: number, s: number, v: number) => {
    const k = (n: number) => (n + h / 60) % 6;
    const c = (n: number) => v - v * s * Math.max(0, Math.min(k(n), 4 - k(n), 1));
    return (
      '#' +
      [5, 3, 1]
        .map((n) =>
          Math.round(c(n) * 255)
            .toString(16)
            .padStart(2, '0'),
        )
        .join('')
        .toUpperCase()
    );
  };
  let s = 0.66,
    v = 0.54;
  const write = () => {
    plane.style.backgroundColor = `hsl(${hue.value} 100% 50%)`;
    thumb.style.left = s * 100 + '%';
    thumb.style.top = (1 - v) * 100 + '%';
    show(hex(+hue.value, s, v));
  };
  on(btn, 'click', f.toggle);
  on(hue, 'input', write);
  on(plane, 'pointerdown', (e) => {
    const move = (ev: PointerEvent) => {
      const r = plane.getBoundingClientRect();
      s = Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width));
      v = 1 - Math.max(0, Math.min(1, (ev.clientY - r.top) / r.height));
      write();
    };
    plane.setPointerCapture(e.pointerId);
    move(e);
    on(plane, 'pointermove', move);
    on(plane, 'pointerup', () => plane.removeEventListener('pointermove', move), { once: true });
  });
  on(panel, 'click', (e) => {
    const o = e.target.closest('[role=option]');
    if (!o) return;
    $$('[role=option]', panel).forEach((x) => x.setAttribute('aria-selected', String(x === o)));
    show(o.dataset.value);
    f.close(true);
  });
  on(input, 'input', () => chip.style.setProperty('--_v', input.value));
}
