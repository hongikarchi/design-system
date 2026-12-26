/* date-range-picker.ts: a button that opens a month to pick a start and an end from. The month in its panel is an
   inline-calendar with data-mode="range", wired on its own (wireInlineCalendar) */
import { pad, parseDay as parse } from '../../days';
import { $, on, type El } from '../../dom';
import { datePop } from './date-pop';

/** 12.14 */
export const short = (s: string) => {
  const d = parse(s);
  return `${d.getMonth() + 1}.${pad(d.getDate())}`;
};
/** How many days, the first and the last with them. */
export const dayCount = (a: string, b: string) =>
  Math.round(((parse(b) as any) - (parse(a) as any)) / 864e5) + 1;

export function wireDateRangePicker(el: El): void {
  const pop = datePop(el, (panel) => {
    const d = $('[data-edge="start"]', panel) || $('[data-today]', panel);
    if (d) d.focus();
  });
  if (!pop) return;
  const note = $('.ui-date-range-picker__note', pop.panel);
  on(pop.panel, 'ui-date', (e) => {
    const { from, to } = e.detail;
    if (!to) {
      note.textContent = `${short(from)} 부터, 끝날을 고르세요`;
      return;
    }
    note.textContent = `${short(from)} – ${short(to)} · ${dayCount(from, to)}일`;
    $('.ui-date-range-picker__value', el).innerHTML =
      `<b>${short(from)}</b><i>–</i><b>${short(to)}</b><em>${dayCount(from, to)}일</em>`;
    setTimeout(pop.close, 300);
  });
}
