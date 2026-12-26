/* markdown-view.ts: a bare task checkbox (GitHub writes "<input> text" with no label) takes its item's text as its
   name, so a screen reader says what is ticked */
import { $$, type El } from '../../dom';

export function wireMarkdownView(el: El): void {
  $$('li > input[type="checkbox"], li > p > input[type="checkbox"]', el).forEach((box) => {
    if (box.closest('label') || box.hasAttribute('aria-label')) return;
    /* the item's own text, without its sub-list */
    let text = '';
    for (const n of Array.from(box.parentElement!.childNodes)) {
      if (n instanceof Element && /^(UL|OL)$/.test(n.tagName)) break;
      text += n.textContent || '';
    }
    text = text.trim();
    if (text) box.setAttribute('aria-label', text);
  });
}
