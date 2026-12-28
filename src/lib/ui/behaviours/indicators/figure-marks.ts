/* figure-marks.ts: the marks of a chart (`line-chart`, `column-chart`, `rank-bars`) under the arrow keys. What a mark
   says shows by its style (the tooltip). In a `line-chart` the amount of the current month finds its place. */
import { on, type El } from '../../dom';
import { placeAmount } from '../../amount-place';
import { moveMark } from '../../figures';

export function wireFigureMarks(el: El): void {
  on(el, 'keydown', moveMark);
  placeAmount(el);
}
