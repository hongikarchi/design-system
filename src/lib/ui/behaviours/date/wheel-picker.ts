/* wheel-picker.ts: each column scrolls and snaps; the option in the band is the value. An element with data-wheel-out
   beside it shows the time in words */
import { $, $$, on, type El } from '../../dom';

export function wireWheelPicker(el: El): void {
  const out = el.parentElement && $('[data-wheel-out]', el.parentElement);
  const cols = $$('.ui-wheel-picker__col', el);
  const value = (c: El) => $('[aria-selected="true"]', c).textContent;
  const say = () => {
    if (out) out.textContent = `${value(cols[0]!)} ${value(cols[1]!)}:${value(cols[2]!)}`;
  };
  cols.forEach((c) => {
    const opts = $$('[role=option]', c);
    const h = () => opts[0]!.offsetHeight;
    const jump = (o: El, smooth: boolean) =>
      c.scrollTo({ top: o.offsetTop - opts[0]!.offsetTop, behavior: smooth ? 'smooth' : 'auto' });
    let t = 0;
    on(c, 'scroll', () => {
      const i = Math.max(0, Math.min(opts.length - 1, Math.round(c.scrollTop / h())));
      opts.forEach((o, j) => o.setAttribute('aria-selected', String(j === i)));
      clearTimeout(t);
      t = window.setTimeout(say, 60);
    });
    on(c, 'click', (e) => {
      const o = e.target.closest('[role=option]');
      if (o) jump(o, true);
    });
    on(c, 'keydown', (e) => {
      const k = ({ ArrowUp: -1, ArrowDown: 1 } as Record<string, number>)[e.key];
      if (!k) return;
      e.preventDefault();
      const i = opts.findIndex((o) => o.getAttribute('aria-selected') === 'true');
      jump(opts[Math.max(0, Math.min(opts.length - 1, i + k))]!, true);
    });
    /* drag with the pointer, as a finger would */
    let y0: number | null = null,
      s0 = 0;
    on(c, 'pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      y0 = e.clientY;
      s0 = c.scrollTop;
      c.dataset.drag = '';
    });
    on(c, 'pointermove', (e) => {
      if (y0 === null) return;
      if (Math.abs(e.clientY - y0) > 3 && !c.hasPointerCapture(e.pointerId))
        c.setPointerCapture(e.pointerId);
      c.scrollTop = s0 - (e.clientY - y0);
    });
    const end = () => {
      if (y0 === null) return;
      y0 = null;
      delete c.dataset.drag;
      jump(opts[Math.round(c.scrollTop / h())]!, true);
    };
    on(c, 'pointerup', end);
    on(c, 'pointercancel', end);
    requestAnimationFrame(() => jump($('[aria-selected="true"]', c), false));
  });
}
