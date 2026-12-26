/* above-keyboard.ts: while a phone's keyboard is up, an open layer stands in the part of the window that is still seen.
   For the React BottomSheet, Modal and AlertDialog, and every dialog opened with UI.open(); one a page opens with
   showModal() stays where it is. The app frame, which fills the window, does the same (AppFrame, or
   data-ui="app-frame"). The keyboard takes its room from the visual viewport alone, in Safari and in Chrome (a page may ask
   for more with `interactive-widget`; then there is nothing left to do here), while what is fixed keeps to the whole
   window, behind the keyboard too. So the layer gets `data-keyboard` and private lengths, where what is seen begins
   (--_over), how high it is (--_seen) and how high the layer's answers are (--_answers), and its stylesheet stands it
   there by its edges and its height: `transform` is the opening's, and a page's own where it lets the sheet be dragged.
   No DOM at import. */

/** Less than this, in px, is no keyboard: the bar that stays with a hardware one, a scrollbar, rounding. */
const LEAST = 100;

/** The window's height, behind the keyboard too: on an iPhone innerHeight loses what the page is moved up by, where the
    page itself does not scroll. */
export const windowHeight = () =>
  Math.max(window.innerHeight, document.documentElement.clientHeight);

/** Zoomed in with two fingers: what is seen is a piece that moves about, and says nothing of a keyboard. */
const zoomed = (view: VisualViewport) => document.documentElement.clientWidth > view.width + 1;

const LAYER = '.ui-layer, dialog';
const FRAME = '.ui-app-frame';
const FOOT = '.ui-modal__foot, .ui-bottom-sheet__foot, .ui-drawer__foot';
/** A field whose answers stand under it: they are seen together. */
const WRITING = '.ui-comment-box';

/** Told by the document when the keyboard has moved a layer: what stands beside something in it goes along
    (beside-opener.ts). */
export const MOVED = 'ui-keyboard';

export function keyboardUp(): boolean {
  const view = window.visualViewport;
  return !!view && !zoomed(view) && windowHeight() - view.height >= LEAST;
}

/** Once per opened layer, after the focus has moved in, or once for a frame. Returns what ends it. */
export function aboveKeyboard(box: HTMLElement): () => void {
  const view = window.visualViewport;
  const frame = box.matches(FRAME);
  // a frame in a frame or in a layer goes along with what it stands in
  if (!view || (frame && box.parentElement?.closest(`${FRAME}, ${LAYER}`))) return () => {};
  let was = 0,
    over = 0;
  const rest = () => {
    over = 0;
    box.removeAttribute('data-keyboard');
    box.style.removeProperty('--_over');
    box.style.removeProperty('--_seen');
    box.style.removeProperty('--_answers');
  };
  /** The field typed in, if it is in the layer. A pressed button sends the keyboard away: no more room is kept for it.
      One in a dialog that is written in the frame is the dialog's. */
  const typed = () => {
    const field = document.activeElement!;
    if (frame && box.contains(field.closest(LAYER))) return null;
    return box.contains(field) && field !== box && !field.matches('a, button') ? field : null;
  };
  const place = () => {
    const field = typed();
    const keyboard = field ? windowHeight() - view.height : 0;
    if (field && zoomed(view)) return; // the layer stays as it is
    // and with a field in a popover of its own, which hangs from its opener and closes when that moves
    if (keyboard >= LEAST && field?.closest('[popover]')?.contains(box) === false) return;
    if (Math.max(keyboard, was) < LEAST) return;
    // a frame that has grown higher than the window, as a project may let it, is moved by the page's scroll
    if (frame && was < LEAST && box.offsetHeight > windowHeight() + 1) return;
    const rose = keyboard > was;
    was = keyboard;
    const stood = box.style.cssText,
      running = transitions(box);
    if (keyboard < LEAST) rest();
    else {
      // a frame may stand under something: it is moved, and is high, from its own place on
      const own = frame ? box.getBoundingClientRect().top - over : 0;
      over = Math.max(view.offsetTop - own, 0);
      box.setAttribute('data-keyboard', '');
      box.style.setProperty('--_over', `${over}px`);
      box.style.setProperty('--_seen', `${view.height - Math.max(own - view.offsetTop, 0)}px`);
      const foot = frame ? null : box.querySelector<HTMLElement>(FOOT);
      if (foot) box.style.setProperty('--_answers', `${foot.offsetHeight}px`);
    }
    if (box.style.cssText === stood) return;
    // it stands there at once, for what is measured next: under reduced motion ui.css gives every element a transition of
    // 1 ms, of its edges and heights too. What ran before, its opening or a fold in it, runs on
    for (const t of transitions(box)) if (!running.includes(t)) t.finish();
    if (rose) show(field!.closest(WRITING) ?? field!, box);
    document.dispatchEvent(new Event(MOVED));
  };
  const moved = () => (box.isConnected ? place() : end());
  // a comment box grows as it is taken and written in, and the browser keeps only the line in sight: its answers come along
  const grown = () => {
    const writing = was < LEAST ? null : typed()?.closest(WRITING);
    if (writing) show(writing, box, true);
  };
  // the focus comes back while the keyboard is up, as when a layer over this one closes: the viewport tells nothing
  const back = () => {
    if (!typed()) return;
    place();
    // two frames on, a comment box has opened, under reduced motion too (the 1 ms above)
    requestAnimationFrame(() => requestAnimationFrame(grown));
  };
  const end = () => {
    view.removeEventListener('resize', moved);
    view.removeEventListener('scroll', moved);
    box.removeEventListener('focusin', back);
    box.removeEventListener('input', grown);
    rest();
  };
  view.addEventListener('resize', moved);
  view.addEventListener('scroll', moved);
  box.addEventListener('focusin', back);
  box.addEventListener('input', grown);
  place();
  return end;
}

const transitions = (box: HTMLElement) =>
  box.getAnimations({ subtree: true }).filter((a) => a instanceof CSSTransition);

/** What is left between the field and an edge, in px: its focus band is seen too. */
const ROOM = 8;

/** Where what is seen of a scroller ends for a field in it: at its own edge, or in a layer at its answers, which stay over
    what scrolls (feedback.css, navigation.css). */
export function seenTo(el: Element, field: Element): number {
  const { bottom } = el.getBoundingClientRect();
  const foot = el.querySelector(FOOT);
  return foot?.closest(LAYER) !== el || foot.contains(field)
    ? bottom
    : Math.min(bottom, foot.getBoundingClientRect().top);
}

/** Scrolls what scrolls in the layer until the field is seen, and nothing outside it, as scrollIntoView would. `whole`:
    not where the field is higher than the room, which would take the line typed in out of sight. */
function show(field: Element, box: HTMLElement, whole = false) {
  for (let el = field.parentElement; el && box.contains(el); el = el.parentElement) {
    const [it, room] = [field.getBoundingClientRect(), el.getBoundingClientRect()];
    const end = seenTo(el, field);
    const under = Math.max(it.bottom + ROOM - end, 0);
    if (whole && it.height + 2 * ROOM > end - room.top) continue;
    // from below its edge up to it, but never so far that the field's own top leaves
    el.scrollTop += Math.min(it.top - ROOM - room.top, under);
  }
}
