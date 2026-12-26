/* photo-attachment.ts: the remove button takes the photo away, moves the focus to the next photo's remove button (or
   the previous one's), says so and sends "photo-attachment:remove"; the try-again button sends
   "photo-attachment:retry" for the host to upload again */
import { $, $$, on, type El } from '../../dom';
import { toast } from '../../messages';

export function wirePhotoAttachment(
  el: El,
  {
    say = toast,
  }: {
    /** Says that the photo was taken away, in place of the toast of messages.ts. */
    say?: typeof toast;
  } = {},
): void {
  const name = $('.ui-photo-attachment__name', el)?.textContent || '사진';
  on(el, 'click', (e) => {
    const b = e.target.closest('.ui-button');
    if (!b) return;
    if (b.dataset.icon === 'only') {
      const others = $$('.ui-photo-attachment', el.parentElement!).filter(
        (x) => x !== el && !x.hidden,
      );
      const next = others.find((x) => el.compareDocumentPosition(x) & 4) || others.pop();
      el.hidden = true;
      ($('.ui-button[data-icon="only"]', next) as HTMLElement | null)?.focus();
      say(`사진을 뺐습니다: ${name}`);
      el.dispatchEvent(new CustomEvent('photo-attachment:remove', { bubbles: true }));
    } else el.dispatchEvent(new CustomEvent('photo-attachment:retry', { bubbles: true }));
  });
}
