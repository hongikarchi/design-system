/* segments.ts: a row of choices, one of them on, as the catalogue's bar and panels use it. */
import { UI } from '../ui/ui';

const { $$ } = UI;

export const seg = (id: string, label: string, items: [string, string][], current: string) =>
  `<div class="ui-segmented-control" data-size="s" role="radiogroup" aria-label="${label}" data-ui="radios" id="${id}">${items
    .map(
      ([v, html]) =>
        `<button type="button" role="radio" data-value="${v}" aria-checked="${v === current}" tabindex="${v === current ? 0 : -1}">${html}</button>`,
    )
    .join('')}</div>`;
export const setSeg = (id: string, v: string) =>
  $$(`#${id} [role=radio]`).forEach((b) => {
    const s = b.dataset.value === v;
    b.setAttribute('aria-checked', String(s));
    b.tabIndex = s ? 0 : -1;
  });
