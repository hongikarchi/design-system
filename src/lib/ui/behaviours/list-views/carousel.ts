/* carousel.ts: the arrows, on the screen and on the keyboard, turn one card; the dots follow the scroll */
import { $, $$, on, type El } from '../../dom';

export function wireCarousel(el: El): void {
  const track = $('.ui-carousel__track', el),
    cards = $$('.ui-carousel__card', el),
    dots = $$('.ui-carousel__dots i', el);
  const at = () => Math.round(track.scrollLeft / (cards[1]!.offsetLeft - cards[0]!.offsetLeft));
  const sync = () => {
    const i = Math.min(at(), cards.length - 1);
    dots.forEach((d, k) => d.toggleAttribute('data-on', k === i));
    $$('.ui-carousel__step', el).forEach((b) => {
      b.disabled =
        b.dataset.step === '-1'
          ? i === 0
          : track.scrollLeft + track.clientWidth >= track.scrollWidth - 2;
    });
  };
  on(el, 'click', (e) => {
    const b = e.target.closest('.ui-carousel__step');
    if (b)
      track.scrollBy({
        left: Number(b.dataset.step) * (cards[1]!.offsetLeft - cards[0]!.offsetLeft),
        behavior: 'smooth',
      });
  });
  on(track, 'scroll', sync, { passive: true });
  on(track, 'keydown', (e) => {
    const k = ({ ArrowRight: 1, ArrowLeft: -1 } as Record<string, number>)[e.key];
    if (k) {
      e.preventDefault();
      track.scrollBy({
        left: k * (cards[1]!.offsetLeft - cards[0]!.offsetLeft),
        behavior: 'smooth',
      });
    }
  });
  requestAnimationFrame(sync);
}
