/* search-row.ts: a row of filters whose search is a button at rest. Pressed, the field takes the row and keeps it while
   it has the focus or a word. The cross, and Escape in the empty field, give the row back and the focus to the button;
   an empty field that is left gives back the row alone. The search bar in the row is wired on its own (search-bar.ts) */
import { $, on, type El } from '../../dom';

/** Returns what ends it. Wired again, it looks at the field anew: for a page that sets the word itself. */
export function wireSearchRow(el: El): () => void {
  // the row's own, not those of a filter that has a search in it. Two plain paths: happy-dom finds nothing for a :scope
  // inside :is()
  const button = $(
      ':scope > .ui-search-row__open, :scope > .ui-tooltip-anchor > .ui-search-row__open',
      el,
    ),
    bar = $(':scope > .ui-search-bar', el),
    input = $('input', bar),
    tip = button.closest('.ui-tooltip-anchor') as HTMLElement | null,
    ended = new AbortController(),
    { signal } = ended;
  const open = (is: boolean) => {
    el.dataset.expanded = String(is);
    // listened to while it is open: a row at rest that is taken off the page leaves nothing behind
    if (is) document.addEventListener('pointerdown', outside, { capture: true, signal });
    else document.removeEventListener('pointerdown', outside, true);
  };
  const look = () => {
    // not :focus, which a window that is left takes away: back in it, the field is still the one typed into
    const at = (input.getRootNode() as Document | ShadowRoot).activeElement;
    if (el.crossed && !input.value) return back();
    open(!!input.value || at === input);
    if (!input.value || !el.contains(at) || bar.contains(at)) return;
    // the word came while the focus was among the filters, which are not seen now: a menu open there closes as after a
    // press beside it, and the field takes the focus
    input.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true }));
    input.focus();
  };
  /** Typed in or left: a cross pressed before is over. */
  const anew = () => {
    el.crossed = false;
    look();
  };
  const back = () => {
    el.crossed = false;
    open(false);
    // who comes back from the field knows the button: its name does not lie over the filters till the focus goes on
    if (tip) tip.dataset.off = 'true';
    button.focus();
  };
  // a press on what takes no focus may leave it in the field; and a form or the page may have emptied it unsaid
  const outside = (e: any) => {
    if (!el.isConnected) return document.removeEventListener('pointerdown', outside, true);
    if (input.value || e.composedPath().includes(el)) return;
    input.blur();
    look();
  };
  const press = () => {
    open(true);
    input.focus(); // in the press itself, or a phone shows no keyboard
  };
  on(button, 'click', press, { signal });
  on(button, 'blur', () => tip && delete tip.dataset.off, { signal });
  on(input, 'input', anew, { signal });
  on(input, 'blur', anew, { signal });
  on(
    bar,
    'click',
    (e) => {
      if (!e.target.closest('.ui-search-bar__clear')) return;
      el.crossed = true; // kept on the row, which is wired again when a page empties it later than that
      setTimeout(() => input.value || back()); // once the click is over: a React field is empty only then
    },
    { signal },
  );
  on(
    el,
    'keydown',
    (e) => {
      if (e.key !== 'Escape' || e.target !== input || input.value || e.defaultPrevented) return;
      e.preventDefault(); // the browser would close a <dialog> around it too
      e.stopPropagation();
      back();
    },
    { signal },
  );
  look();
  return () => ended.abort();
}
