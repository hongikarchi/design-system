/* product-tour.ts: next moves the ring and the card to the next target; skip or the end closes it. The element to wire
   is the frame around both: what the tour points at (data-tour-at) and the card (.ui-product-tour). A card that is not
   hidden starts at once */
import { $, $$, on, type El } from '../../dom';

/** Wires it, and gives what starts the tour from its first step. */
export function wireProductTour(
  el: El,
  {
    steps = [],
    onEnd,
  }: {
    /** The words of each step, in the order of the targets. Left out, the card keeps the words it has. */
    steps?: { title: string; text: string }[];
    /** Called when the tour has ended: the card is gone, and the page gives the focus a place. */
    onEnd?: () => void;
  } = {},
): () => void {
  const card = $('.ui-product-tour', el),
    targets = $$('[data-tour-at]', el);
  let i = 0;
  const show = (n: number) => {
    i = n;
    el.toggleAttribute('data-touring', true);
    targets.forEach((t, k) => t.toggleAttribute('data-tour-target', k === n));
    $('[data-n]', card).textContent = (n + 1) as any;
    const step = steps[n];
    if (step) {
      $('[data-t]', card).textContent = step.title;
      $('[data-d]', card).textContent = step.text;
    }
    $('[data-next]', card).textContent = n === targets.length - 1 ? '마침' : '다음';
    card.style.setProperty('--_at', `${targets[n]!.offsetLeft + targets[n]!.offsetWidth / 2}px`);
  };
  const end = () => {
    card.hidden = true;
    el.removeAttribute('data-touring');
    targets.forEach((t) => t.removeAttribute('data-tour-target'));
    onEnd?.();
  };
  on(card, 'click', (e) => {
    if (e.target.closest('[data-skip]')) end();
    else if (e.target.closest('[data-next]')) i < targets.length - 1 ? show(i + 1) : end();
  });
  if (!card.hidden) requestAnimationFrame(() => show(0));
  return () => {
    card.hidden = false;
    show(0);
    $('[data-next]', card).focus();
  };
}
