/* sticky-head.ts: a grouped list's head that stays while its rows scroll (`header=sticky`), in one place for the
   registry and the React GroupedList. It is as high as its words need, so its group is told how high (--_group-head):
   what takes the focus in a row then stops under the head and not behind it (list-views.css, scroll-margin-top). */

/** Watches one head (the group's h3); what it returns lets go of it. Written as a React ref, which may be given null. */
export function wireStickyHead(head: HTMLElement | null): () => void {
  if (!head || typeof ResizeObserver === 'undefined') return () => {};
  const sized = new ResizeObserver(([now]) =>
    head.parentElement?.style.setProperty('--_group-head', `${now!.contentRect.height}px`),
  );
  sized.observe(head);
  return () => sized.disconnect();
}
