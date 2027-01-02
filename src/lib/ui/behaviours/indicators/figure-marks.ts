/* figure-marks.ts: the marks of a chart (`line-chart`, `column-chart`, `rank-bars`, `stacked-areas`) under the arrow keys.
   What a mark says shows by its style (the tooltip). The words in the plot find their places. */
import { on, type El } from '../../dom';
import { placeWords } from '../../amount-place';
import { moveMark } from '../../figures';
import { placeNotes } from '../../time-notes';

export function wireFigureMarks(el: El): void {
  on(el, 'keydown', moveMark);
  placeWords(el);
  placeNotes(el);
}
