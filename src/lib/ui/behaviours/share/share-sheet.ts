/* share-sheet.ts: a pressed target says ui-pick with itself as the detail: 링크 복사 (data-target="link") copies by itself,
   the mail, the message and the download are the page's. The sheet goes down, then what happened is said (data-said).
   The sheet is a layer (layer.ts), and the page opens it */
import { copyText } from '../../copy';
import { $$, on, type El } from '../../dom';
import { closeLayer } from '../../layer';
import { toast } from '../../messages';

export function wireShareSheet(
  el: El,
  {
    link,
    say = toast,
  }: {
    /** The address that 링크 복사 copies; the page's own when left out. */
    link?: string;
    /** Says what happened, in place of the toast of messages.ts. */
    say?: typeof toast;
  } = {},
): void {
  on(el, 'click', (e) => {
    const t = e.target.closest('.ui-share-sheet__target');
    if (!t) return;
    const did =
      t.dataset.target === 'link' ? copyText(link ?? location.href) : Promise.resolve(true);
    el.dispatchEvent(new CustomEvent('ui-pick', { bubbles: true, detail: t }));
    const closed = new Promise((res) => on(el, 'close', res, { once: true }));
    closeLayer(el as unknown as HTMLDialogElement);
    Promise.all([did, closed]).then(([ok]) =>
      say(ok ? t.dataset.said : '복사하지 못했습니다', { type: ok ? 'success' : 'danger' }),
    );
  });
  on(el, 'keydown', (e) => {
    const k = ({ ArrowRight: 1, ArrowLeft: -1 } as Record<string, number>)[e.key],
      list = $$('.ui-share-sheet__target', el),
      i = list.indexOf(document.activeElement as El);
    if (!k || i < 0) return;
    e.preventDefault();
    list[(i + k + list.length) % list.length]!.focus();
  });
}
