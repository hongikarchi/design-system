/* tree-view.ts: a press on a row with rows under it opens or closes them; a press on a leaf picks it
   and says ui-pick with the row as its detail.
   Arrow keys: right opens, left closes, up and down move between visible rows (tree-keys.ts has all of them).
   A branch's row says that the group after it is its own (aria-owns), so the page's markup need not. */
import { $, $$, on, type El } from '../../dom';
import { ownGroup, treeMove } from '../../tree-keys';

export function wireTreeView(el: El): void {
  // the rows the keys reach: none under a closed branch's hidden group, and none that is off
  const rows = () =>
    $$('.ui-tree-view__row:not(:disabled)', el).filter((r) => !r.closest('[hidden]'));
  /* the row last reached is the tree's one Tab stop */
  const stop = (r: El) =>
    $$('.ui-tree-view__row', el).forEach((x) => x.setAttribute('tabindex', x === r ? '0' : '-1'));
  const own = () => $$('.ui-tree-view__row', el).forEach(ownGroup);
  own();
  on(el, 'focusin', (e) => {
    own(); // also for the branches the page has added since
    const r = e.target.closest('.ui-tree-view__row');
    if (r) stop(r);
  });
  on(el, 'click', (e) => {
    const r = e.target.closest('.ui-tree-view__row');
    if (!r) return;
    // the row pressed is the Tab stop, also where a click does not focus (Safari); a closed branch keeps it too
    stop(r);
    if (r.hasAttribute('data-leaf')) {
      $$('.ui-tree-view__row', el).forEach((x) => x.removeAttribute('aria-current'));
      r.setAttribute('aria-current', 'true');
      el.dispatchEvent(new CustomEvent('ui-pick', { bubbles: true, detail: r }));
      return;
    }
    const open = r.getAttribute('aria-expanded') !== 'true';
    r.setAttribute('aria-expanded', String(open));
    r.nextElementSibling.hidden = !open;
  });
  on(el, 'keydown', (e) => {
    const r = e.target.closest('.ui-tree-view__row');
    const move =
      r &&
      !e.defaultPrevented &&
      treeMove(e, r, rows(), (x) => $('.ui-tree-view__name', x)?.textContent ?? '');
    if (!move) return;
    e.preventDefault();
    if (move.toggle) r.click();
    else move.to?.focus();
  });
}
