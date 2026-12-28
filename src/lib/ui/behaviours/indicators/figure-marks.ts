/* figure-marks.ts: the marks of a chart (`line-chart`, `column-chart`, `rank-bars`) under the arrow keys. What a mark
   says shows by its style (the tooltip). */
import { on, type El } from '../../dom';
import { moveMark } from '../../figures';

export function wireFigureMarks(el: El): void {
  on(el, 'keydown', moveMark);
}
