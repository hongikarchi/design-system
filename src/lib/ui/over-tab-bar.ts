/* over-tab-bar.ts: a message at the window's bottom (toast, snackbar) stands over the tab bar of an app frame, and over
   the foot that a detail panel pins above it, so that both are seen and pressed while it shows (issue #572). The bar is
   measured: a phone's own bar at its foot is part of it. Without a tab bar nothing is written, and the message stands
   where feedback.css puts it. No DOM at import. */
const BAR = '.ui-app-frame:not([data-static]) > .ui-app-frame__tab-bar:not(:empty)';
const FOOT =
  '.ui-app-frame__screen > .ui-detail-panel[data-foot="pinned"] > .ui-detail-panel__foot';

/** `el` is what feedback.css places. It goes on while the message shows: the bar gives way to a keyboard and comes back,
    or the window gets wider. Returns what ends it. */
export function overTabBar(el: HTMLElement): () => void {
  const bars = [...document.querySelectorAll<HTMLElement>(BAR)];
  const place = () => {
    const bar = bars.find((b) => b.offsetHeight);
    const foot = bar?.parentElement!.querySelector<HTMLElement>(FOOT);
    if (bar) el.style.setProperty('--_under', `${bar.offsetHeight + (foot?.offsetHeight ?? 0)}px`);
    else el.style.removeProperty('--_under');
  };
  place();
  if (!bars.length) return () => {};
  const watch = new ResizeObserver(place);
  bars.forEach((bar) => watch.observe(bar));
  return () => watch.disconnect();
}
