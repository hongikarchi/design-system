/* figure-markup.ts: what the charts of two topics (indicators.ts, charts.ts) write in the same words. A topic does not
   import another one: it would be read before what it is built on. */
import type { FigureRows } from './figures';
import type { noteFigure } from './time-notes';
import { UI } from './ui';

const { attrs } = UI;

/* light faces in a sample, as the theme, a page or one chart asks for them: a value, after what is in its style
   already */
export const lightOf = (p: { light?: string }) => (p.light === 'true' ? ';--figure-light:1' : '');
export const litOf = (p: { light?: string }) => lightOf(p) && ` style="${lightOf(p).slice(1)}"`;

/* the pattern of a part that has a hue of its own, after what is in its style already */
export const maskOf = (style?: Record<string, string>) =>
  style
    ? Object.entries(style)
        .map((s) => `;${s.join(':')}`)
        .join('')
    : '';

/* the year or the month that begins, under the names */
export const periodRow = (id: string, periods: { x: number; words: string; room?: number }[]) =>
  periods.length
    ? `<div class="ui-${id}__periods" aria-hidden="true">${periods.map((p) => `<span style="--_x:${p.x}${p.room === undefined ? '' : `;--_room:${p.room}`}">${p.words}</span>`).join('')}</div>`
    : '';
/* the names of the times, under the plot; `room` is how wide names of their own are (figures.ts, roomOf) */
export const monthNames = (
  marks: {
    now: boolean;
    whole: boolean;
    x: number;
    room: number;
    name: string;
    suffix: string;
  }[],
  room?: number,
) =>
  `<div class="ui-line-chart__months" aria-hidden="true"${room ? ` data-named="true" style="--_short:${room}em"` : ''}>${marks.map((m) => `<span${m.now ? ' data-now="true"' : ''}${m.whole ? ' data-whole="true"' : ''} style="--_x:${m.x};--_room:${m.room}">${m.name}<i>${m.suffix}</i></span>`).join('')}</div>`;
const linked = (words: string, href?: string) =>
  href === undefined ? words : `<a class="ui-link" href="${href}">${words}</a>`;
/* the same figures as a table; data-view is written only when asked for */
export const figureTable = (
  root: string,
  label: string,
  { heads, rows }: FigureRows,
  pin: 'none' | 'first' = 'none',
) =>
  `<div ${root}><div class="ui-table-wrap"${pin === 'first' ? ' data-pin="first"' : ''} data-ui="table-scroll"><table ${attrs('table', { density: 'compact', state: 'default', total: 'false', pin, 'name-width': 'fixed', scroll: 'own', frame: 'none' })} tabindex="0" aria-label="${label}"><thead><tr>${heads.map((h, i) => `<th${i ? ' data-type="num"' : ''}><span class="ui-table__label">${h}</span></th>`).join('')}</tr></thead><tbody>${rows
    .map(
      (r) =>
        `<tr><th scope="row">${linked(r.name, r.href)}</th>${r.cells.map((c) => `<td data-type="num"${c.long ? ' data-wrap=""' : ''}>${linked(c.words, c.href)}</td>`).join('')}</tr>`,
    )
    .join('')}</tbody></table></div></div>`;
/* what was done at a time: an upright line and its number in the plot, its words beside them or in a list under it all
   (time-notes.ts) */
export const noteMarks = (notes: ReturnType<typeof noteFigure>) =>
  notes.length
    ? `<div class="ui-line-chart__marks" role="group" aria-label="번호 표시">${notes.map((n, i) => `<span style="--_x:${n.x};--_place:${n.place}"><i></i><b class="ui-tooltip-anchor" role="img" aria-label="${n.said}" tabindex="${i ? -1 : 0}">${n.number}<span class="ui-tooltip" data-side="top" role="tooltip">${n.tip}</span></b><em aria-hidden="true">${n.words}</em></span>`).join('')}</div>`
    : '';
export const noteList = (notes: ReturnType<typeof noteFigure>) =>
  notes.length
    ? `<ol class="ui-line-chart__notes" aria-label="표시한 일">${notes.map((n) => `<li><b aria-hidden="true">${n.number}</b><span>${n.words} <small>${n.date}</small></span></li>`).join('')}</ol>`
    : '';
