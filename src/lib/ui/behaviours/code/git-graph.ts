/* git-graph.ts: one row in the tab order; arrows, Home, End and the page keys move, a press selects. Says ui-pick with
   the row as its detail (its data-commit is the commit's id) */
import { $$, on, type El } from '../../dom';

export function wireGitGraph(el: El): void {
  const rows = () => $$<El>('.ui-git-graph__row', el);
  const go = (r: El) => {
    rows().forEach((x) => (x.tabIndex = x === r ? 0 : -1));
    r.focus();
  };
  on(el, 'click', (e) => {
    const r = e.target.closest('.ui-git-graph__row');
    if (!r) return;
    rows().forEach((x) => x.removeAttribute('aria-current'));
    r.setAttribute('aria-current', 'true');
    go(r);
    el.dispatchEvent(new CustomEvent('ui-pick', { bubbles: true, detail: r }));
  });
  on(el, 'keydown', (e) => {
    const r = e.target.closest('.ui-git-graph__row');
    if (!r) return;
    const list = rows(),
      i = list.indexOf(r),
      page = Math.max(1, Math.floor(el.clientHeight / r.offsetHeight) - 1);
    const to = (
      {
        ArrowDown: i + 1,
        ArrowUp: i - 1,
        Home: 0,
        End: list.length - 1,
        PageDown: i + page,
        PageUp: i - page,
      } as Record<string, number>
    )[e.key];
    if (to == null) return;
    e.preventDefault();
    go(list[Math.max(0, Math.min(list.length - 1, to))]!);
  });
}
