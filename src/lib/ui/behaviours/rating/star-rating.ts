/* star-rating.ts: hovering previews up to that star; a press or an arrow key sets it. Says ui-rate with the number of
   stars as its detail. The root holds data-value (0 is none yet), and the stars are drawn from it when it is wired */
import { $, $$, on, type El } from '../../dom';

/** What each number of stars is called; the first is no star. */
export const words = ['', '아쉬워요', '그저 그래요', '괜찮아요', '좋아요', '아주 좋아요'];

export function wireStarRating(el: El): void {
  const list = $$('.ui-star-rating__star', el),
    word = $('.ui-star-rating__word', el);
  const paint = (n: number) => list.forEach((s, i) => s.toggleAttribute('data-on', i < n));
  const rest = () => {
    const v = Number(el.dataset.value);
    paint(v);
    word.textContent = v ? words[v]! : '골라 주세요';
  };
  const mark = (n: number) => {
    list.forEach((s, i) => {
      s.setAttribute('aria-checked', String(i + 1 === n));
      s.tabIndex = i + 1 === (n || 1) ? 0 : -1;
    });
    rest();
  };
  const set = (n: number) => {
    el.dataset.value = n as any;
    mark(n);
    el.dispatchEvent(new CustomEvent('ui-rate', { bubbles: true, detail: n }));
  };
  list.forEach((s, i) => {
    on(s, 'click', () => set(i + 1));
    on(s, 'pointerenter', () => {
      paint(i + 1);
      word.textContent = words[i + 1]!;
    });
  });
  on(el, 'pointerleave', rest);
  on(el, 'keydown', (e) => {
    const v = Number(el.dataset.value) || 1,
      k = ({ ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 } as Record<string, number>)[
        e.key
      ];
    if (!k) return;
    e.preventDefault();
    const n = Math.min(5, Math.max(1, v + k));
    set(n);
    list[n - 1]!.focus();
  });
  mark(Number(el.dataset.value));
}
