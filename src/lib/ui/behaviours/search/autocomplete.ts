/* autocomplete.ts: a combobox. Focus stays in the field; the arrows move the active option. Says ui-pick with the value
   of the picked row (data-value) as its detail. The field is a search bar, wired on its own and after this one
   (wireSearchBar): the first Escape closes the list, the next clears the field */
import { $, $$, esc, on, type El } from '../../dom';
import { markMatches } from './match';

/** A row of the list: what goes into the field, and a quiet word at its end. */
export interface Suggestion {
  name: string;
  meta?: string;
}

/** The rows of the list as markup, with what was typed in bold; `id` is the list's own. */
export const suggestionRows = (found: Suggestion[], q: string, id: string, none: string): string =>
  found.length
    ? found
        .map(
          (s, i) =>
            `<li class="ui-opt" role="option" id="${id}-${i}" aria-selected="false" data-value="${esc(s.name)}"><span>${markMatches(s.name, q, 'bold')}</span>${s.meta ? `<span class="ui-autocomplete__meta">${esc(s.meta)}</span>` : ''}</li>`,
        )
        .join('')
    : `<li class="ui-opt" role="option" aria-disabled="true">${esc(none)}</li>`;

export function wireAutocomplete(
  el: El,
  {
    find,
    none = '맞는 것이 없습니다',
  }: {
    /** What the list shows for the words in the field, from the start in place of the rows of the HTML. Left out, the
        rows stay as they are, for a page that writes them itself, when the field says input or later. */
    find?: (q: string) => Suggestion[];
    /** The line in place of the rows when nothing is found. */
    none?: string;
  } = {},
): void {
  const input = $('input', el),
    list = $('[role=listbox]', el);
  if (list.hasAttribute('data-static')) return;
  let at = -1;
  const opts = () => $$('[role=option]:not([aria-disabled])', list);
  const point = (i: number) => {
    const o = opts();
    at = o.length && i >= -1 ? (i + o.length) % o.length : -1;
    o.forEach((x, n) => {
      x.setAttribute('aria-selected', String(n === at));
      x.dataset.active = String(n === at);
    });
    if (o[at]) {
      input.setAttribute('aria-activedescendant', o[at]!.id);
      o[at]!.scrollIntoView({ block: 'nearest' });
    } else input.removeAttribute('aria-activedescendant');
  };
  const outside = (e: any) => {
    if (!e.composedPath().includes(el)) shut(); // in a shadow root the target is its host
  };
  const open = () => {
    if (!list.hidden) return;
    list.hidden = false;
    input.setAttribute('aria-expanded', 'true');
    document.addEventListener('pointerdown', outside, true);
  };
  const shut = () => {
    if (list.hidden) return;
    point(-2);
    list.hidden = true;
    input.setAttribute('aria-expanded', 'false');
    document.removeEventListener('pointerdown', outside, true);
  };
  const rows = () => {
    if (find) list.innerHTML = suggestionRows(find(input.value), input.value, list.id, none);
  };
  const draw = () => {
    point(-2);
    rows();
  };
  const pick = (o: El) => {
    input.value = o.dataset.value!;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    shut();
    el.dispatchEvent(new CustomEvent('ui-pick', { bubbles: true, detail: o.dataset.value }));
  };
  on(input, 'input', () => {
    draw();
    open();
  });
  on(input, 'click', open);
  on(input, 'keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      open();
      point(e.key === 'ArrowDown' ? at + 1 : at <= 0 ? opts().length - 1 : at - 1);
    } else if (e.key === 'Enter' && !list.hidden && at >= 0) {
      e.preventDefault();
      pick(opts()[at]!);
    } else if (e.key === 'Escape' && !list.hidden) {
      e.preventDefault();
      e.stopPropagation();
      shut();
    } else if (e.key === 'Tab') shut();
  });
  on(list, 'pointerdown', (e) => e.preventDefault());
  on(list, 'click', (e) => {
    const o = e.target.closest('[role=option]:not([aria-disabled])');
    if (o) pick(o);
  });
  rows();
  // rows the page writes, now or once they have come: a marked one that is gone is marked no more
  if (!find)
    new MutationObserver(() => point(opts()[at]?.dataset.active === 'true' ? at : -2)).observe(
      list,
      { childList: true, subtree: true },
    );
}
