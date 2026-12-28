/* figure-marks.ts: the marks of a chart (`line-chart`, `column-chart`, `rank-bars`) under the arrow keys. What a mark
   says shows by its style (the tooltip). In a `line-chart` the words find their places. */
import { on, type El } from '../../dom';
import { placeWords } from '../../amount-place';
import { moveMark } from '../../figures';

export function wireFigureMarks(el: El): void {
  on(el, 'keydown', moveMark);
  placeWords(el);
}
