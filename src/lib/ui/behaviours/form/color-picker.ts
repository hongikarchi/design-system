/* color-picker.ts: the swatch opens the panel; the plane and the hue write a hex literal, a project colour writes
   var(--name), and what is typed is shown on the swatch as it is. The plane and the hue follow the colour in the
   field. Says ui-change with { value } as its detail */
import { $, $$, on, type El } from '../../dom';
import { float } from '../../float';
import { hexToHsv, hsvToHex } from '../../hsv';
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
  let s = 0,
    v = 0;
  const draw = () => {
    plane.style.backgroundColor = `hsl(${hue.value} 100% 50%)`;
    thumb.style.left = s * 100 + '%';
    thumb.style.top = (1 - v) * 100 + '%';
  };
  /* the colour in the field, also a named one; what is no hex literal leaves the plane where it is */
  const follow = () => {
    const name = /^var\((--[\w-]+)\)$/.exec(input.value.trim())?.[1],
      hsv = hexToHsv(name ? getComputedStyle(el).getPropertyValue(name) : input.value);
    if (!hsv) return;
    [hue.value, s, v] = hsv;
    draw();
  };
  const show = (value: string) => {
    input.value = value;
    chip.style.setProperty('--_v', value);
    el.dispatchEvent(new CustomEvent('ui-change', { bubbles: true, detail: { value } }));
  };
  /* the plane's x is saturation, its y the brightness turned over */
  const write = () => {
    draw();
    show(hsvToHex(+hue.value, s, v));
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
    follow();
    f.close(true);
  });
  on(input, 'input', () => {
    show(input.value);
    follow();
  });
  follow();
}
