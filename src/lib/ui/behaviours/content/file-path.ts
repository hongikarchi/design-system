/* file-path.ts: the button copies the whole path (data-path), says so, and shows a check for a moment */
import { copyText } from '../../copy';
import { $, on, type El } from '../../dom';
import { icon } from '../../icons';
import { toast } from '../../messages';
import { copiedLabel, copySaid } from '../../topics/content-path';

export function wireFilePath(
  el: El,
  {
    say = toast,
  }: {
    /** Says whether it was copied, in place of the toast of messages.ts. */
    say?: typeof toast;
  } = {},
): void {
  if (el.dataset.state === 'copied') return; /* a still specimen */
  const b = $('.ui-button', el);
  if (!b) return;
  const glyph = b.innerHTML,
    name = b.getAttribute('aria-label') || '';
  let timer: ReturnType<typeof setTimeout> | undefined;
  on(b, 'click', () => {
    copyText(el.dataset.path!, b).then((ok) => {
      say(copySaid(ok), {
        type: ok ? 'success' : 'danger',
      });
      if (!ok) return;
      el.dataset.state = 'copied';
      b.innerHTML = icon('check');
      b.setAttribute('aria-label', copiedLabel);
      clearTimeout(timer);
      timer = setTimeout(() => {
        el.dataset.state = 'default';
        b.innerHTML = glyph;
        b.setAttribute('aria-label', name);
      }, 1600);
    });
  });
}
