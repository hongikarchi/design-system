/* photo-attachment.ts: the remove button takes the photo away, moves the focus to the next photo's remove button (or
   the previous one's; after the last photo to what the photos stood in), says so and sends "photo-attachment:remove";
   the try-again button sends "photo-attachment:retry" for the host to upload again */
import { $, $$, on, type El } from '../../dom';
import { toast } from '../../messages';

/** Puts the focus on what is no control, for as long as it stays there: Tab goes on from its place. */
const stay = (el: HTMLElement) => {
  if (!el.hasAttribute('tabindex')) {
    el.tabIndex = -1;
    el.style.outline = 'none';
    const leave = () => {
      el.removeAttribute('tabindex');
      el.style.outline = '';
    };
    on(el, 'blur', leave, { once: true });
  }
  el.focus({ preventScroll: true });
};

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
      const list = el.parentNode as ParentNode;
      const others = $$('.ui-photo-attachment', list).filter((x) => x !== el && !x.hidden);
      const next = others.find((x) => el.compareDocumentPosition(x) & 4) || others.pop();
      el.hidden = true;
      if (next) $('.ui-button[data-icon="only"]', next).focus();
      else {
        const left = el.parentElement ?? (list as ShadowRoot).host;
        if (left instanceof HTMLElement) stay(left);
      }
      say(`사진을 뺐습니다: ${name}`);
      el.dispatchEvent(new CustomEvent('photo-attachment:remove', { bubbles: true }));
    } else el.dispatchEvent(new CustomEvent('photo-attachment:retry', { bubbles: true }));
  });
}
