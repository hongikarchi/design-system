/* photo-viewer.ts: the fit button switches between the photo fitted to the window and its actual size (the stage then
   scrolls); the button's words and pressed state follow.
   With several pictures in the stage, all but one hidden, the two buttons at its sides, the arrow keys and a swipe go
   from one to the next, and ui-step says { index }. A picture's data-title and data-caption become the head's name and
   the caption */
import { $, $$, on, type El } from '../../dom';
import { keyStep, onSwipe } from '../../photo-steps';

export function wirePhotoViewer(el: El): void {
  const first = el.dataset.fit === 'actual';
  const fitTo = (actual: boolean) => {
    el.dataset.fit = actual ? 'actual' : 'contain';
    $('[data-fit-toggle]', el)?.setAttribute('aria-pressed', String(actual));
    const stage = $('.ui-photo-viewer__stage', el);
    if (!stage) return;
    stage.setAttribute('aria-label', `사진, ${actual ? '실제 크기' : '창에 맞춤'}`);
    /* only a scrolling stage needs the keyboard (arrow keys scroll it) */
    if (actual) stage.setAttribute('tabindex', '0');
    else stage.removeAttribute('tabindex');
  };
  on(el, 'click', (e) => {
    if (e.target.closest('[data-fit-toggle]')) fitTo(el.dataset.fit !== 'actual');
  });
  const buttons = $$('.ui-photo-viewer__step', el);
  if (!buttons.length) return;
  const stage = $('.ui-photo-viewer__stage', el);
  const step = (k: number) => {
    const all = [...stage.children] as El[];
    const at = all.findIndex((x) => !x.hidden);
    const index = at + k;
    const next = all[index];
    if (!k || !next) return;
    all[at]!.hidden = true;
    next.hidden = false;
    fitTo(first);
    stage.scrollTo(0, 0);
    for (const part of ['title', 'caption']) {
      const words = $(`.ui-photo-viewer__${part}`, el);
      if (words && next.dataset[part] !== undefined) words.textContent = next.dataset[part]!;
    }
    for (const b of buttons)
      if (all[index + +b.dataset.step!]) b.removeAttribute('aria-disabled');
      else b.setAttribute('aria-disabled', 'true'); // not disabled: the focus stays on it
    $('.ui-photo-viewer__place', el).textContent = `${index + 1} / ${all.length}`;
    $('[role=status]', el).textContent =
      `${$('.ui-photo-viewer__title', el).textContent}, ${all.length}장 중 ${index + 1}번째`;
    el.dispatchEvent(new CustomEvent('ui-step', { bubbles: true, detail: { index } }));
  };
  for (const b of buttons) on(b, 'click', () => step(+b.dataset.step!));
  on(el, 'keydown', (e) => step(keyStep(e)));
  onSwipe(stage, step);
}
