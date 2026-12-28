/* wheel-picker.ts: each column scrolls and snaps; the option in the band is the value. An element with data-wheel-out
   beside it shows the time in words; of several wheels in one place each has its own, in their order. Says ui-change with
   { value, values } as its detail: the words, and what each column is at. In a closed panel the columns have no size yet:
   they go to their value when they are first seen */
import { $, $$, on, type El } from '../../dom';

export function wireWheelPicker(el: El): void {
  const around = el.parentNode as ParentNode | null;
  const out = around && $$('[data-wheel-out]', around)[$$('.ui-wheel-picker', around).indexOf(el)];
  const cols = $$('.ui-wheel-picker__col', el);
  const value = (c: El) => $('[aria-selected="true"]', c).textContent;
  const words = () => `${value(cols[0]!)} ${value(cols[1]!)}:${value(cols[2]!)}`;
  let told = words();
  const say = () => {
    const now = words();
    if (out) out.textContent = now;
    if (now === told) return;
    told = now;
    const detail = { value: now, values: cols.map(value) };
    el.dispatchEvent(new CustomEvent('ui-change', { bubbles: true, detail }));
  };
  cols.forEach((c) => {
    const opts = $$('[role=option]', c);
    const h = () => opts[0]!.offsetHeight;
    let goal: El | null = null; // where a turn that goes on ends: the next key counts from there
    let t = 0;
    const settle = () => {
      clearTimeout(t);
      t = window.setTimeout(() => {
        goal = null;
        say();
      }, 120);
    };
    const jump = (o: El, smooth: boolean) => {
      goal = o;
      settle();
      c.scrollTo({ top: o.offsetTop - opts[0]!.offsetTop, behavior: smooth ? 'smooth' : 'auto' });
    };
    const picked = () => $('[aria-selected="true"]', c);
    on(c, 'scroll', () => {
      if (!h()) return;
      const i = Math.max(0, Math.min(opts.length - 1, Math.round(c.scrollTop / h())));
      opts.forEach((o, j) => o.setAttribute('aria-selected', String(j === i)));
      settle();
    });
    on(c, 'wheel', () => (goal = null), { passive: true });
    on(c, 'click', (e) => {
      const o = e.target.closest('[role=option]');
      if (o) jump(o, true);
    });
    on(c, 'keydown', (e) => {
      const k = ({ ArrowUp: -1, ArrowDown: 1 } as Record<string, number>)[e.key];
      if (!k) return;
      e.preventDefault();
      const i = opts.indexOf(goal ?? picked());
      jump(opts[Math.max(0, Math.min(opts.length - 1, i + k))]!, true);
    });
    /* drag with the pointer, as a finger would */
    let y0: number | null = null,
      s0 = 0;
    on(c, 'pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      goal = null;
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
    new ResizeObserver(() => h() && jump(picked(), false)).observe(c);
  });
}
