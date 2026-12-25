/* above-keyboard.ts: while a phone's keyboard is up, an open layer stands in the part of the window that is still seen.
   For the React BottomSheet and Modal, and every dialog opened with UI.open; a page that opens one with showModal() can
   call it itself. The keyboard takes its room from the visual viewport alone, in Safari and in Chrome (a page may ask
   for more with `interactive-widget`; then there is nothing left to do here), while what is fixed keeps to the whole
   window, behind the keyboard too. So the layer gets `data-keyboard` and two private lengths, where what is seen begins
   (--_over) and how high it is (--_seen), and its stylesheet stands it there by its edges and its height: `transform` is
   the opening's, and a page's own where it lets the sheet be dragged. No DOM at import. */

/** Less than this, in px, is no keyboard: the bar that stays with a hardware one, a scrollbar, rounding. */
const LEAST = 100;

/** Once per opened layer, after the focus has moved in. Returns what ends it. */
export function aboveKeyboard(box: HTMLElement): () => void {
  const view = window.visualViewport;
  if (!view) return () => {};
  let was = 0;
  const rest = () => {
    box.removeAttribute('data-keyboard');
    box.style.removeProperty('--_over');
    box.style.removeProperty('--_seen');
  };
  const place = () => {
    const field = document.activeElement!;
    // a button pressed in the layer sends the keyboard away: no more room is kept for it
    const typing = box.contains(field) && field !== box && !field.matches('a, button');
    // zoomed in with two fingers, what is seen is a piece that moves about: the layer stays as it is
    if (typing && document.documentElement.clientWidth > view.width + 1) return;
    const keyboard = typing ? window.innerHeight - view.height : 0;
    if (keyboard < LEAST) rest();
    else {
      box.setAttribute('data-keyboard', '');
      box.style.setProperty('--_over', `${view.offsetTop}px`);
      box.style.setProperty('--_seen', `${view.height}px`);
      if (keyboard > was) show(field, box);
    }
    was = keyboard;
  };
  const moved = () => (box.isConnected ? place() : end());
  const end = () => {
    view.removeEventListener('resize', moved);
    view.removeEventListener('scroll', moved);
    rest();
  };
  view.addEventListener('resize', moved);
  view.addEventListener('scroll', moved);
  place();
  return end;
}

/** What is left between the field and an edge, in px: its focus band is seen too. */
const ROOM = 8;

/** Scrolls what scrolls in the layer until the field is seen, and nothing outside it, as scrollIntoView would. */
function show(field: Element, box: HTMLElement) {
  for (let el = field.parentElement; el && box.contains(el); el = el.parentElement) {
    const [it, room] = [field.getBoundingClientRect(), el.getBoundingClientRect()];
    const under = Math.max(it.bottom + ROOM - room.bottom, 0);
    // from below its edge up to it, but never so far that the field's own top leaves
    el.scrollTop += Math.min(it.top - ROOM - room.top, under);
  }
}
