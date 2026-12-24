/* tabs-row.ts: a row of tabs with no more room than its place has: the tabs beside the name in a split view's bar
   (`tabs-place=beside`) and top-tabs' own row that stays or stands in a bar (`place`), in one place for the registry and
   the React parts. Where there is no room for them they scroll sideways: their box (`.ui-split-view__tabs`,
   `.ui-top-tabs`; its first child is what scrolls) says on which sides there are more (data-scrolls="start end", as a
   table's frame does), for the cue. The current tab is brought to the middle when another one is chosen, and again when
   the room changes and cuts it. A person who scrolled it away keeps the row where they left it. */

export function wireTabsRow(box: HTMLElement): () => void {
  /** The tab last brought to the middle. */
  let chosen: Element | null = null;
  /** Whether it was in sight when the row last stood still. */
  let seen = false;

  /** The row, its current tab, and how far that one is from the middle of the row's `width`. */
  const now = () => {
    const row = box.firstElementChild;
    const tab = row?.querySelector('[role=tab][aria-selected=true]') ?? null;
    if (!row || !tab) return { row, tab, off: 0, width: 0, cut: false };
    const r = row.getBoundingClientRect();
    const t = tab.getBoundingClientRect();
    const off = (t.left + t.right - r.left - r.right) / 2;
    return { row, tab, off, width: r.width, cut: Math.abs(off) > (r.width - t.width) / 2 + 1 };
  };
  const read = () => {
    const { row, tab, off, width } = now();
    const more = [
      row && row.scrollLeft > 1 ? 'start' : '',
      row && row.scrollLeft + row.clientWidth < row.scrollWidth - 1 ? 'end' : '',
    ]
      .filter(Boolean)
      .join(' ');
    if (more) box.dataset.scrolls = more;
    else delete box.dataset.scrolls;
    seen = tab !== null && Math.abs(off) < width / 2;
  };
  const show = () => {
    const { row, tab, off } = now();
    if (row) row.scrollLeft += off;
    chosen = tab;
    read();
  };
  show();
  // a browser takes a tab under a cue for seen; reached with the keys it comes out (the row's scroll padding)
  const reach = ({ target }: FocusEvent) => {
    const tab = target as Element;
    if (tab.matches(':focus-visible')) tab.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  };
  box.addEventListener('focusin', reach);
  // a scroll does not bubble, so it is heard on its way down
  box.addEventListener('scroll', read, { capture: true, passive: true });
  const changed = new MutationObserver(() => (now().tab === chosen ? read() : show()));
  changed.observe(box, {
    subtree: true,
    childList: true,
    characterData: true,
    attributeFilter: ['aria-selected'],
  });
  const sized =
    typeof ResizeObserver === 'undefined'
      ? null
      : new ResizeObserver(() => (seen && now().cut ? show() : read()));
  sized?.observe(box);
  return () => {
    box.removeEventListener('focusin', reach);
    box.removeEventListener('scroll', read, { capture: true });
    changed.disconnect();
    sized?.disconnect();
  };
}
