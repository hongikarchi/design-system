/* recent-searches.ts: a term moves to the top when used and is said as ui-pick; the cross removes one; "전체 삭제"
   clears, with a way back */
import { $, on, type El } from '../../dom';
import { snackbar } from '../../messages';

export function wireRecentSearches(
  el: El,
  {
    say = snackbar,
  }: {
    /** Says that all are gone and offers the way back, in place of the snackbar of messages.ts. */
    say?: typeof snackbar;
  } = {},
): void {
  const list = $('.ui-recent-searches__list', el),
    none = $('.ui-recent-searches__none', el),
    clear = $('.ui-recent-searches__clear', el);
  const sync = () => {
    const empty = !list.children.length;
    none.hidden = !empty;
    clear.hidden = empty;
    el.dataset.state = empty ? 'empty' : 'default';
  };
  on(el, 'click', (e) => {
    const li = e.target.closest('li');
    if (li && e.target.closest('[data-remove]')) {
      const next = li.nextElementSibling || li.previousElementSibling;
      li.remove();
      sync();
      const to = next ? $('[data-term]', next) : null;
      if (to) to.focus();
    } else if (li && e.target.closest('[data-term]')) {
      list.prepend(li);
      const term = $('[data-term]', li);
      term.focus();
      el.dispatchEvent(
        new CustomEvent('ui-pick', { bubbles: true, detail: term.textContent!.trim() }),
      );
    } else if (e.target.closest('.ui-recent-searches__clear')) {
      const kept = Array.from(list.children);
      list.replaceChildren();
      sync();
      say('최근 검색어를 모두 지웠습니다', {
        action: '되돌리기',
        onAction: () => {
          list.append(...kept);
          sync();
        },
      });
    }
  });
}
