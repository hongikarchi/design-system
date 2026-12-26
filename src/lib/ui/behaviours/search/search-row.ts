/* search-row.ts: a row of filters whose search is a button at rest. Pressed, the field takes the row and keeps it while
   it has the focus or a word. The cross, and Escape in the empty field, give the row back and the focus to the button;
   an empty field that is left gives back the row alone. The search bar in the row is wired on its own (search-bar.ts) */
import { $, on, type El } from '../../dom';

/** Returns what ends it. Wired again, it looks at the field anew: for a page that sets the word itself. */
export function wireSearchRow(el: El): () => void {
  const button = $('.ui-search-row__open', el),
    input = $('.ui-search-bar input', el),
    ended = new AbortController(),
    { signal } = ended;
  const open = (is: boolean) => {
    el.dataset.expanded = String(is);
  };
  // not :focus, which a window that is left takes away: back in it, the field is still the one typed into
  const look = () =>
    open(!!input.value || (input.getRootNode() as Document | ShadowRoot).activeElement === input);
  const back = () => {
    open(false);
    button.focus();
  };
  const press = () => {
    open(true);
    input.focus(); // in the press itself, or a phone shows no keyboard
  };
  on(button, 'click', press, { signal });
  on(input, 'input', look, { signal });
  on(input, 'blur', look, { signal });
  on(
    el,
    'click',
    (e) => {
      // once the click is over: a React field is empty only then
      if (e.target.closest('.ui-search-bar__clear')) setTimeout(() => input.value || back());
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
  // a press on what takes no focus may leave it in the field
  on(
    document,
    'pointerdown',
    (e) => {
      if (!input.value && !e.composedPath().includes(el)) input.blur();
    },
    { capture: true, signal },
  );
  look();
  return () => ended.abort();
}
