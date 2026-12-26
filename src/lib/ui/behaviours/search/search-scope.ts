/* search-scope.ts: the menu in front of the field and the tabs under it name the same choice. Says ui-scope with it. The
   root holds data-scope. The menu, the tabs and the field are wired on their own (wireMenu, wireRadios, wireSearchBar) */
import { $, $$, on, type El } from '../../dom';

export function wireSearchScope(
  el: El,
  {
    count,
  }: {
    /** How many of a place hold the words in the field, for the number on its tab, from the start. Left out, the numbers
        of the HTML stay. */
    count?: (scope: string, q: string) => number;
  } = {},
): void {
  const input = $('input', el),
    button = $('.ui-search-scope__button', el),
    tabs = $('.ui-search-scope__tabs', el);
  const set = (s: string) => {
    el.dataset.scope = s;
    input.placeholder = `${s}에서 찾기`;
    if (button) {
      $('span', button).textContent = s;
      button.setAttribute('aria-label', `찾을 곳: ${s}`);
    }
    $$('[role=menuitemradio]', el).forEach((x) =>
      x.setAttribute('aria-checked', String(x.dataset.value === s)),
    );
    if (tabs)
      $$('[role=radio]', tabs).forEach((x) => {
        const now = x.dataset.value === s;
        x.setAttribute('aria-checked', String(now));
        x.tabIndex = now ? 0 : -1;
      });
    el.dispatchEvent(new CustomEvent('ui-scope', { bubbles: true, detail: s }));
  };
  on(el, 'ui-pick', (e) => {
    const s = e.detail && e.detail.dataset && e.detail.dataset.value;
    if (s && s !== el.dataset.scope) set(s);
  });
  const numbers = () => {
    if (tabs && count)
      $$('[role=radio]', tabs).forEach((x) => {
        $('i', x).textContent = count(x.dataset.value!, input.value) as any;
      });
  };
  on(input, 'input', numbers);
  numbers();
}
