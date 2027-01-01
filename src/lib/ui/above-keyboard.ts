/* above-keyboard.ts: while a phone's keyboard is up, an open layer stands in the part of the window that is still seen.
   For the React BottomSheet, Modal and AlertDialog, and every dialog opened with UI.open(); one a page opens with
   showModal() stays where it is. The app frame, which fills the window, does the same (AppFrame, or
   data-ui="app-frame"). The keyboard takes its room from the visual viewport alone, in Safari and in Chrome (a page may ask
   for more with `interactive-widget`; then there is nothing left to do here), while what is fixed keeps to the whole
   window, behind the keyboard too. So the layer gets `data-keyboard` and private lengths, where what is seen begins
   (--_over), how high it is (--_seen) and how high the layer's answers are (--_answers), and its stylesheet stands it
   there by its edges and its height: `transform` is the opening's, and a page's own where it lets the sheet be dragged.
   `data-stays` on its head, and on all that this stands in up to the layer itself: the head stays in sight too, --_head
   high, where only the close button in it leads out, unless no field fits under it. That holds without a keyboard as
   well, however long the layer is.
   `data-over` in the same way on a title that stands still while something has gone under it: the stylesheet then keeps
   the space under it clear, beside the body's scroll bar (--_bar wide). At the top nothing is marked (issue #608).
   No DOM at import. */

/** Less than this, in px, is no keyboard: the bar that stays with a hardware one, a scrollbar, rounding. */
const LEAST = 100;

/** The window's height, behind the keyboard too: on an iPhone innerHeight loses what the page is moved up by, where the
    page itself does not scroll. */
export const windowHeight = () =>
  Math.max(window.innerHeight, document.documentElement.clientHeight);

/** Where `position: fixed; top: 0` stands in the numbers of getBoundingClientRect(). 0, but on an iPhone whose page the
    keyboard has moved up they count from the edge of what is seen, and what is fixed from the window's: -visualViewport.
    offsetTop there (Safari 26.5, issue #447). Looked at, since not every Safari does so. */
export function fixedTop(): number {
  // the page moves back before the keyboard is told to be gone
  if (!window.visualViewport?.offsetTop && !keyboardUp()) return 0;
  const probe = document.createElement('i');
  probe.style.cssText = 'position: fixed; top: 0; visibility: hidden';
  document.documentElement.append(probe);
  const { top } = probe.getBoundingClientRect();
  probe.remove();
  return top;
}

/** Zoomed in with two fingers: what is seen is a piece that moves about, and says nothing of a keyboard. */
const zoomed = (view: VisualViewport) => document.documentElement.clientWidth > view.width + 1;

const LAYER = '.ui-layer, dialog';
const FRAME = '.ui-app-frame';
const HEAD = '.ui-modal__head, .ui-bottom-sheet__head, .ui-drawer__head';
const FOOT = '.ui-modal__foot, .ui-bottom-sheet__foot, .ui-drawer__foot';
const STAYS = ':is(.ui-modal__head, .ui-bottom-sheet__head, .ui-drawer__head)[data-stays]';
/** A title with next to no space of its own under it, and what may scroll by itself there. The drawer's head has some. */
const TITLE = '.ui-modal__head, .ui-bottom-sheet__head, .ui-bottom-sheet__title';
const BODY = '.ui-modal__body, .ui-bottom-sheet__body, .ui-bottom-sheet__text';
/** The head or the foot of the layer itself, not of a dialog that is written in it. */
const partOf = (layer: Element, css: string, inside = layer) =>
  [...inside.querySelectorAll<HTMLElement>(css)].find((part) => part.closest(LAYER) === layer);
/** A field whose answers stand under it: they are seen together. */
const WRITING = '.ui-comment-box';

/** Told by the document when the keyboard has moved a layer: what stands beside something in it goes along
    (beside-opener.ts). */
export const MOVED = 'ui-keyboard';

export function keyboardUp(): boolean {
  const view = window.visualViewport;
  return !!view && !zoomed(view) && windowHeight() - view.height >= LEAST;
}

/** What the keyboard leaves of the window, from edge to edge as what is fixed counts; nothing where there is none. */
export function overKeyboard(): { top: number; bottom: number } | null {
  if (!keyboardUp()) return null;
  const { offsetTop: top, height } = window.visualViewport!;
  return { top, bottom: top + height };
}

/** Tells when the keyboard comes, goes or moves what is seen. Returns what ends it. */
export function onKeyboard(moved: () => void): () => void {
  const view = window.visualViewport;
  let was = JSON.stringify(overKeyboard());
  const look = () => {
    const now = JSON.stringify(overKeyboard());
    if (now === was) return; // two fingers zoom, or a computer's window grows
    was = now;
    moved();
  };
  view?.addEventListener('resize', look);
  view?.addEventListener('scroll', look);
  let end = () => {
    view?.removeEventListener('resize', look);
    view?.removeEventListener('scroll', look);
    end = () => {}; // once: a panel taken away while open ends by itself, and is closed later
  };
  return () => end();
}

/** Once per opened layer, after the focus has moved in, or once for a frame. Returns what ends it. */
export function aboveKeyboard(box: HTMLElement): () => void {
  const view = window.visualViewport;
  const frame = box.matches(FRAME);
  // a frame in a frame or in a layer goes along with what it stands in
  if (!view || (frame && box.parentElement?.closest(`${FRAME}, ${LAYER}`))) return () => {};
  let was = 0,
    over = 0,
    watched: Element | undefined;
  const rest = () => {
    over = 0;
    watched = undefined;
    grew?.disconnect();
    box.removeAttribute('data-keyboard');
    mark(partOf(box, STAYS), 'data-stays', false);
    for (const name of ['--_over', '--_seen', '--_head', '--_answers', '--_bar'])
      box.style.removeProperty(name);
  };
  /** Each one is marked, for the stylesheet: a :has() that looks for the head from every element makes each change on a
      page of many parts slow. */
  const mark = (head: Element | undefined, name: string, on: boolean) => {
    for (let el = head; el && box.contains(el); el = el.parentElement ?? undefined)
      el.toggleAttribute(name, on);
  };
  /** The field typed in, if it is in the layer. A pressed button sends the keyboard away: no more room is kept for it.
      One in a dialog that is written in the frame is the dialog's. */
  const typed = () => {
    const field = document.activeElement!;
    if (frame && box.contains(field.closest(LAYER))) return null;
    return box.contains(field) && field !== box && !field.matches('a, button') ? field : null;
  };
  /** The head stays where nothing else leads out (a foot with two buttons has one to leave by, unless the layer
      says `data-footer-exit="none"`), as long as a field (3.25rem) has room under it. `seen`: how high the keyboard
      leaves the layer; there the answers give way first, and a phone's clock takes from it, by the layer's limit or the
      drawer's own space at its top. */
  const lead = (seen?: number) => {
    const [head, foot] = [partOf(box, HEAD), partOf(box, FOOT)];
    const ways = foot?.querySelectorAll('button, a.ui-button').length ?? 0;
    const out = ways > 1 && box.dataset.footerExit !== 'none';
    const high = head?.querySelector('button') && !out ? head.offsetHeight : 0;
    const { maxHeight, paddingTop } = getComputedStyle(box);
    const room = seen
      ? Math.min(seen, parseFloat(maxHeight) + 2 * ROOM || seen - parseFloat(paddingTop))
      : box.clientHeight - (foot?.offsetHeight ?? 0);
    const stays = high > 0 && room - high >= 52 + 2 * ROOM;
    mark(head, 'data-stays', stays);
    // with a keyboard also 0: a frame around the layer has a length of that name
    if (stays || seen) box.style.setProperty('--_head', `${stays ? high : 0}px`);
    else box.style.removeProperty('--_head');
  };
  /** Without a keyboard. Looked at again as something in it scrolls: by then what came in later is there. */
  const still = () => {
    if (!frame && was < LEAST) lead();
  };
  /** The layer has scrolled under a head that stays, or its body under the title. */
  const passed = ({ target }: Event) => {
    still();
    const el = target as HTMLElement,
      title = partOf(box, TITLE);
    if (!title || !(el.contains(title) ? title.matches(STAYS) : el === partOf(box, BODY))) return;
    mark(title, 'data-over', el.scrollTop > 0);
    const bar = el.contains(title) ? 0 : el.offsetWidth - el.clientWidth;
    box.style.setProperty('--_bar', `${bar}px`);
  };
  const place = () => {
    const field = typed();
    const keyboard = field ? windowHeight() - view.height : 0;
    if (field && zoomed(view)) return; // the layer stays as it is
    // and with a field in a popover of its own, which hangs from its opener and closes when that moves
    if (keyboard >= LEAST && field?.closest('[popover]')?.contains(box) === false) return;
    if (Math.max(keyboard, was) < LEAST) return still();
    // a frame that has grown higher than the window, as a project may let it, is moved by the page's scroll
    if (frame && was < LEAST && box.offsetHeight > windowHeight() + 1) return;
    const rose = keyboard > was;
    was = keyboard;
    const stood = box.style.cssText,
      running = transitions(box);
    if (keyboard < LEAST) {
      rest();
      still();
    } else {
      // a frame may stand under something: it is moved, and is high, from its own place on
      const own = frame ? box.getBoundingClientRect().top - fixedTop() - over : 0;
      over = Math.max(view.offsetTop - own, 0);
      const foot = frame ? undefined : partOf(box, FOOT);
      box.setAttribute('data-keyboard', '');
      box.style.setProperty('--_over', `${over}px`);
      box.style.setProperty('--_seen', `${view.height - Math.max(own - view.offsetTop, 0)}px`);
      if (!frame) {
        lead(view.height);
        box.style.setProperty('--_answers', `${foot?.offsetHeight ?? 0}px`);
      }
      // one that is written anew while the keyboard is up too
      if (foot !== watched) {
        grew?.disconnect();
        if (foot) grew?.observe(foot);
        watched = foot;
      }
    }
    if (box.style.cssText === stood) return;
    // it stands there at once, for what is measured next: under reduced motion ui.css gives every element a transition of
    // 1 ms, of its edges and heights too. What ran before, its opening or a fold in it, runs on
    for (const t of transitions(box)) if (!running.includes(t)) t.finish();
    if (rose) show(field!.closest(WRITING) ?? field!, box);
    document.dispatchEvent(new Event(MOVED));
  };
  const moved = () => (box.isConnected ? place() : end());
  /** The answers lie over what scrolls, and so may the head: the field comes out from under them. `by`: only if that is
      what the answers have grown by, since a field further down was out of sight before. */
  const clear = (by = Infinity) => {
    const field = frame || was < LEAST ? null : typed();
    // what hangs from a control lies over the answers, and closes when that is scrolled
    if (!field || field.closest('[popover], .ui-float')?.contains(box) === false) return;
    const [it, room] = [field.getBoundingClientRect(), seenIn(box, field)];
    const under = it.bottom - room.bottom,
      behind = by === Infinity && room.top - it.top > 1;
    if (!behind && (under <= 1 || under > by + 1)) return;
    show(field.closest(WRITING) ?? field, box, true);
    document.dispatchEvent(new Event(MOVED));
  };
  // as when a save that is refused says why in the foot: nothing else is told of it
  const high = () => parseFloat(box.style.getPropertyValue('--_answers'));
  const grew =
    typeof ResizeObserver === 'undefined'
      ? null
      : new ResizeObserver(() => {
          if (!typed()) return;
          const before = high();
          place();
          clear(high() - before);
        });
  // a comment box grows as it is taken and written in, and the browser keeps only the line in sight: its answers come along
  const grown = () => {
    const writing = was < LEAST ? null : typed()?.closest(WRITING);
    if (writing) show(writing, box, true);
  };
  // the focus comes back while the keyboard is up, as when a layer over this one closes: the viewport tells nothing
  const back = () => {
    if (!typed()) return;
    place();
    // two frames on, a comment box has opened, under reduced motion too (the 1 ms above), and the browser has scrolled:
    // in a scroller of the page's own it knows of no answers
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        grown();
        clear();
      }),
    );
  };
  /* by Tab: Safari brings only the line in a field into sight, and Firefox nothing of one that is seen in part. Chrome has
     done it already */
  const reached = (e: KeyboardEvent) => {
    if (e.key === 'Tab') document.activeElement?.scrollIntoView({ block: 'nearest' });
  };
  const end = () => {
    view.removeEventListener('resize', moved);
    view.removeEventListener('scroll', moved);
    box.removeEventListener('focusin', back);
    box.removeEventListener('input', grown);
    box.removeEventListener('keyup', reached);
    box.removeEventListener('scroll', passed, true);
    mark(partOf(box, TITLE), 'data-over', false);
    rest();
  };
  view.addEventListener('resize', moved);
  view.addEventListener('scroll', moved);
  box.addEventListener('focusin', back);
  box.addEventListener('input', grown);
  box.addEventListener('keyup', reached);
  box.addEventListener('scroll', passed, true);
  place();
  return end;
}

const transitions = (box: HTMLElement) =>
  box.getAnimations({ subtree: true }).filter((a) => a instanceof CSSTransition);

/** What is left between the field and an edge, in px: its focus band is seen too. */
const ROOM = 8;

/** What is seen of a scroller for a field in it: up to its own edges, or as far as the layer's head, with the space under
    it (its scroll-padding), and answers stay over what scrolls (feedback.css, navigation.css).
    `scrolled`: with the head where it comes to stand as `el` scrolls: a sheet's first goes up by the height of its
    handle (issue #739). */
export function seenIn(
  el: Element,
  field: Element,
  scrolled = false,
): { top: number; bottom: number } {
  const { top, bottom } = el.getBoundingClientRect();
  const { scrollPaddingTop, paddingTop } = getComputedStyle(el);
  const layer = field.closest(LAYER);
  const over = (css: string) => {
    const part = layer && partOf(layer, css, el);
    return part && !part.contains(field) ? part.getBoundingClientRect() : null;
  };
  const head = over(STAYS);
  const stands = scrolled ? top + el.clientTop + parseFloat(paddingTop) : Infinity;
  return {
    top: Math.max(
      top + (parseFloat(scrollPaddingTop) || 0),
      head ? Math.min(head.top, stands) + head.height : top,
    ),
    bottom: Math.min(bottom, over(FOOT)?.top ?? bottom),
  };
}

/** Scrolls what scrolls in the layer until the field is seen, and nothing outside it, as scrollIntoView would. `whole`:
    not where the field is higher than the room, which would take the line typed in out of sight. */
export function show(field: Element, box: HTMLElement, whole = false) {
  for (let el = field.parentElement; el && box.contains(el); el = el.parentElement) {
    const [it, room] = [field.getBoundingClientRect(), seenIn(el, field, true)];
    const under = Math.max(it.bottom + ROOM - room.bottom, 0);
    if (whole && it.height + ROOM > room.bottom - room.top) continue;
    // from below its edge up to it, but never so far that the field's own top leaves
    el.scrollTop += Math.min(it.top - ROOM - room.top, under);
  }
}
