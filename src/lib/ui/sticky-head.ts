/* sticky-head.ts: a head that stays while its rows scroll, in one place for the registry and the React parts: a grouped
   list's (`header=sticky`) and a table's. It is as high as its words need, so its group, or the table's frame, is told
   how high (--_sticky-head): what takes the focus in a row then stops under the head and not behind it (list-views.css
   and basics.css, scroll-margin-top and scroll-padding). */

/** Watches one head (the group's h3, the table's thead); what it returns lets go of it. Written as a React ref, which
    may be given null. */
export function wireStickyHead(head: HTMLElement | null): () => void {
  if (!head || typeof ResizeObserver === 'undefined') return () => {};
  const sized = new ResizeObserver(([now]) =>
    head
      .closest<HTMLElement>('.ui-grouped-list__group, .ui-table-wrap')
      ?.style.setProperty('--_sticky-head', `${now!.contentRect.height}px`),
  );
  sized.observe(head);
  return () => sized.disconnect();
}
