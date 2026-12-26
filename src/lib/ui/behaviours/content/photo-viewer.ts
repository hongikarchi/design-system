/* photo-viewer.ts: the fit button switches between the photo fitted to the window and its actual size (the stage then
   scrolls); the button's words and pressed state follow */
import { $, on, type El } from '../../dom';

export function wirePhotoViewer(el: El): void {
  on(el, 'click', (e) => {
    const b = e.target.closest('[data-fit-toggle]');
    if (!b) return;
    const actual = el.dataset.fit !== 'actual';
    el.dataset.fit = actual ? 'actual' : 'contain';
    b.setAttribute('aria-pressed', String(actual));
    const stage = $('.ui-photo-viewer__stage', el);
    if (!stage) return;
    stage.setAttribute('aria-label', `사진, ${actual ? '실제 크기' : '창에 맞춤'}`);
    /* only a scrolling stage needs the keyboard (arrow keys scroll it) */
    if (actual) stage.setAttribute('tabindex', '0');
    else stage.removeAttribute('tabindex');
  });
}
