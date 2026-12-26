/* comment-fold.ts: on a comment item: the button opens the whole of a long comment and folds it again (fold.ts sees to
   the full stop before the "…") */
import { $, on, type El } from '../../dom';
import { hideLastStop } from '../../fold';

export function wireCommentFold(el: El): void {
  const text = $('.ui-comment-item__text', el);
  let show = () => {};
  const look = () => {
    show();
    show = text.dataset.open === 'true' ? () => {} : hideLastStop(text);
  };
  new ResizeObserver(look).observe(text);
  on($('.ui-comment-item__more', el), 'click', (e) => {
    const b = e.currentTarget as HTMLElement,
      open = b.getAttribute('aria-expanded') !== 'true';
    text.dataset.open = String(open);
    b.setAttribute('aria-expanded', String(open));
    b.textContent = open ? '접기' : '펼치기';
    look();
  });
}
