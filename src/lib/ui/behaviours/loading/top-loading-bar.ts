/* top-loading-bar.ts: el.start() creeps towards the end without reaching it; el.finish() fills it and lets it fade */
import type { El } from '../../dom';

export function wireTopLoadingBar(el: El): void {
  let timer = 0,
    at = 0;
  const put = (v: number) => {
    at = v;
    el.style.setProperty('--_at', v + '%');
    el.setAttribute('aria-valuenow', String(Math.round(v)));
  };
  el.start = () => {
    clearInterval(timer);
    el.dataset.state = 'idle';
    put(0);
    void el.offsetWidth; /* lets the fill jump back to the start before it moves again */
    el.dataset.state = 'loading';
    put(12);
    timer = window.setInterval(() => {
      if (!el.isConnected) return clearInterval(timer);
      put(at + (90 - at) * 0.22);
    }, 260);
  };
  el.finish = () => {
    clearInterval(timer);
    put(100);
    el.dataset.state = 'done';
  };
}
