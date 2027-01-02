/* figure-markup.ts: what the charts of two topics (indicators.ts, charts.ts) write in the same words. A topic does not
   import another one: it would be read before what it is built on. */
import type { tableFigure } from './figures';
import type { noteFigure } from './time-notes';
import { UI } from './ui';

const { attrs } = UI;

/* the pattern of a part that has a hue of its own, after what is in its style already */
export const maskOf = (style?: Record<string, string>) =>
  style
    ? Object.entries(style)
        .map((s) => `;${s.join(':')}`)
        .join('')
    : '';

/* the year or the month that begins, under the names */
export const periodRow = (id: string, periods: { x: number; words: string }[]) =>
  periods.length
    ? `<div class="ui-${id}__periods" aria-hidden="true">${periods.map((p) => `<span style="--_x:${p.x}">${p.words}</span>`).join('')}</div>`
    : '';
/* the same figures as a table; data-view is written only when asked for */
export const figureTable = (
  root: string,
  label: string,
  { heads, rows }: ReturnType<typeof tableFigure>,
) =>
  `<div ${root}><div class="ui-table-wrap" data-ui="table-scroll"><table ${attrs('table', { density: 'compact', state: 'default', total: 'false', pin: 'none', 'name-width': 'fixed', scroll: 'own', frame: 'none' })} tabindex="0" aria-label="${label}"><thead><tr>${heads.map((h, i) => `<th${i ? ' data-type="num"' : ''}><span class="ui-table__label">${h}</span></th>`).join('')}</tr></thead><tbody>${rows
    .map(
      (r) =>
        `<tr><th scope="row">${r.name}</th>${r.cells.map((c) => `<td data-type="num"${c.long ? ' data-wrap=""' : ''}>${c.words}</td>`).join('')}</tr>`,
    )
    .join('')}</tbody></table></div></div>`;
/* what was done at a time: an upright line and its number in the plot, its words beside them or in a list under it all
   (time-notes.ts) */
export const noteMarks = (notes: ReturnType<typeof noteFigure>) =>
  notes.length
    ? `<div class="ui-line-chart__marks" aria-hidden="true">${notes.map((n) => `<span style="--_x:${n.x};--_place:${n.place}"><i></i><b>${n.number}</b><em>${n.words}</em></span>`).join('')}</div>`
    : '';
export const noteList = (notes: ReturnType<typeof noteFigure>) =>
  notes.length
    ? `<ol class="ui-line-chart__notes" aria-label="표시한 일">${notes.map((n) => `<li><b aria-hidden="true">${n.number}</b><span>${n.words} <small>${n.date}</small></span></li>`).join('')}</ol>`
    : '';
