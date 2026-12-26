/* walkthrough.ts: next turns the page, and so do a swipe, the arrow keys and, where there is no button, a tap; the last
   page and 건너뛰기 end it, and the line under it says that the app starts. The root holds data-page */
import { $, $$, on, type El } from '../../dom';

export function wireWalkthrough(
  el: El,
  {
    onDone,
  }: {
    /** Called once when it has ended: the page goes on to the app, or calls `again` to put it back at its first page.
        Left out, the line that the app starts stays. */
    onDone?: (again: () => void) => void;
  } = {},
): void {
  const track = $('.ui-walkthrough__track', el),
    dots = $$('.ui-walkthrough__dots i', el),
    next = $('.ui-walkthrough__foot .ui-button', el),
    secs = $$('.ui-walkthrough__page', el),
    done = $('.ui-walkthrough__done', el);
  const last = secs.length - 1;
  const show = (n: number) => {
    el.dataset.page = n as any;
    track.style.transform = `translateX(${-n * 100}%)`;
    dots.forEach((d, i) => d.toggleAttribute('data-on', i === n));
    secs.forEach((s, i) => s.setAttribute('aria-hidden', String(i !== n)));
    if (next) next.textContent = n === last ? '시작' : '다음';
  };
  const finish = () => {
    if (!done.hidden) return; // ended already: the button keeps the focus, and may be pressed again
    done.hidden = false;
    onDone?.(() => {
      done.hidden = true;
      show(0);
    });
  };
  if (next)
    on(next, 'click', () => {
      const n = Number(el.dataset.page);
      n < last ? show(n + 1) : finish();
    });
  on($('.ui-walkthrough__skip', el), 'click', finish);
  let x0: number | null = null;
  on(track, 'pointerdown', (e) => {
    x0 = e.clientX;
  });
  on(track, 'pointerup', (e) => {
    if (x0 === null) return;
    const d = e.clientX - x0,
      n = Number(el.dataset.page);
    x0 = null;
    if (d < -16) n < last ? show(n + 1) : finish();
    else if (d > 16 && n > 0) show(n - 1);
    else if (Math.abs(d) <= 16 && !next)
      n < last ? show(n + 1) : finish(); /* a tap on a swipe-only walkthrough turns too */
  });
  on(el, 'keydown', (e) => {
    const n = Number(el.dataset.page);
    if (e.key === 'ArrowRight' && n < last) show(n + 1);
    if (e.key === 'ArrowLeft' && n > 0) show(n - 1);
  });
}
