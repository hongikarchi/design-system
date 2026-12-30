/* photo-steps.ts: how one goes on to the picture beside the one seen large: the arrow keys and a swipe. Shared by the
   plain part and the React component of the photo viewer. No DOM at import. */

/** Where a key goes, -1 or 1; 0 for any other. A picture at its actual size keeps the arrows while it has the focus: they
    scroll it. */
export function keyStep(e: KeyboardEvent): number {
  const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key] ?? 0;
  const own = (e.target as Element).closest(
    'input, textarea, select, [contenteditable], [tabindex="0"]',
  );
  return own || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey ? 0 : step;
}

/** One finger across the picture: to the left the next, to the right the one before. Not at actual size, where a finger
    moves the picture, nor while the page is pinched larger. Returns what ends it. */
export function onSwipe(stage: HTMLElement, step: (k: number) => void): () => void {
  let from: Touch | undefined;
  const start = (e: TouchEvent) => {
    const free = stage.tabIndex < 0 && (window.visualViewport?.scale ?? 1) < 1.01;
    from = free && e.touches.length === 1 ? e.touches[0] : undefined;
  };
  const end = (e: TouchEvent) => {
    if (!from) return;
    const to = e.changedTouches[0]!;
    const [x, y] = [to.clientX - from.clientX, to.clientY - from.clientY];
    from = undefined;
    if (Math.abs(x) > 48 && Math.abs(x) > 2 * Math.abs(y)) step(x < 0 ? 1 : -1);
  };
  const drop = () => (from = undefined);
  stage.addEventListener('touchstart', start, { passive: true });
  stage.addEventListener('touchend', end);
  stage.addEventListener('touchcancel', drop);
  return () => {
    stage.removeEventListener('touchstart', start);
    stage.removeEventListener('touchend', end);
    stage.removeEventListener('touchcancel', drop);
  };
}
