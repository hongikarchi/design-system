/* columns.ts: a `column-chart` under the arrow keys (figure-marks.ts), and a press on a month that is a button. Says
   ui-pick with the button as its detail (its data-month is the month) */
import { $$, on, type El } from '../../dom';
import { stopAt } from '../../figures';
import { wireFigureMarks } from './figure-marks';

export function wireColumns(el: El): void {
  wireFigureMarks(el);
  const marks = $$<El>('button.ui-column-chart__column', el);
  const names = $$<El>('.ui-column-chart__months > span', el);
  on(el, 'click', (e) => {
    const mark = e.target.closest('button.ui-column-chart__column');
    if (!mark) return;
    marks.forEach((m, i) => {
      m.toggleAttribute('aria-current', false);
      delete names[i]!.dataset.chosen;
    });
    mark.setAttribute('aria-current', 'true');
    names[marks.indexOf(mark)]!.dataset.chosen = 'true';
    stopAt(mark, marks);
    el.dispatchEvent(new CustomEvent('ui-pick', { bubbles: true, detail: mark }));
  });
}
