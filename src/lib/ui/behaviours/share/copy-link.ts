/* copy-link.ts: copies the address (data-link), shows "복사됨" on the button for a moment, and says so. The element is
   the button itself, or the box around the address and its button */
import { copyText } from '../../copy';
import { $, on, type El } from '../../dom';
import { icon } from '../../icons';
import { toast } from '../../messages';
import { pressKeeps } from '../../press-keeps';

export function wireCopyLink(
  el: El,
  {
    say = toast,
  }: {
    /** Says whether it was copied, in place of the toast of messages.ts. */
    say?: typeof toast;
  } = {},
): void {
  const self = el.matches('button'),
    b = self ? el : $('.ui-copy-link__button', el),
    field = $('.ui-copy-link__url', el);
  if (el.dataset.state === 'copied') return; /* a still specimen */
  const glyph = b.innerHTML,
    done = icon('check') + '<span class="ui-copy-link__label">복사됨</span>';
  let timer: ReturnType<typeof setTimeout> | undefined;
  if (field) {
    const press = pressKeeps();
    on(field, 'focus', () => {
      field.select();
      /* a dialog that opens on it: Safari puts the caret at the start after this */
      queueMicrotask(() => field.selectionEnd || field.select());
    });
    on(field, 'pointerdown', press.pointerDown);
    on(field, 'mousedown', press.mouseDown);
    on(field, 'mouseup', press.mouseUp);
    on(field, 'blur', press.blur);
  }
  on(b, 'click', () => {
    copyText(el.dataset.link!).then((ok) => {
      say(ok ? '링크를 복사했습니다' : '복사하지 못했습니다', { type: ok ? 'success' : 'danger' });
      if (!ok) {
        if (field) {
          field.focus();
          field.select();
        }
        return;
      }
      el.dataset.state = 'copied';
      b.innerHTML = done;
      clearTimeout(timer);
      timer = setTimeout(() => {
        el.dataset.state = 'default';
        b.innerHTML = glyph;
      }, 1600);
    });
  });
}
