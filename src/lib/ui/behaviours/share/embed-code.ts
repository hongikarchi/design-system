/* embed-code.ts: the copy button copies the code as text; a width switch in the bar (radio buttons, wired on their own)
   rewrites it. The root holds data-width */
import { copyText } from '../../copy';
import { $, on, type El } from '../../dom';
import { icon } from '../../icons';
import { toast } from '../../messages';

export function wireEmbedCode(
  el: El,
  {
    code: lines,
    say = toast,
  }: {
    /** The code, as HTML, for the data-value of the width that was picked. Left out, a switch leaves the code as it is. */
    code?: (width: string) => string;
    /** Says whether it was copied, in place of the toast of messages.ts. */
    say?: typeof toast;
  } = {},
): void {
  const b = $('.ui-embed-code__copy', el),
    code = $('code', el);
  if (el.dataset.state === 'copied') return; /* a still specimen */
  const glyph = b.innerHTML;
  let timer: ReturnType<typeof setTimeout> | undefined;
  on(b, 'click', () => {
    copyText(code.textContent!).then((ok) => {
      say(ok ? '코드를 복사했습니다' : '복사하지 못했습니다', { type: ok ? 'success' : 'danger' });
      if (!ok) return;
      el.dataset.state = 'copied';
      b.innerHTML = icon('check', 's') + '<span>복사됨</span>';
      clearTimeout(timer);
      timer = setTimeout(() => {
        el.dataset.state = 'default';
        b.innerHTML = glyph;
      }, 1600);
    });
  });
  on(el, 'ui-pick', (e) => {
    el.dataset.width = e.detail.dataset.value;
    if (lines) code.innerHTML = lines(el.dataset.width!);
  });
}
