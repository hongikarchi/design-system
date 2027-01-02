/* dots.ts: the charts of dots (`dot-map`, `before-after`, `limit-dots`, `slope-chart`) under the arrow keys, and their names in free
   places (name-place.ts). What a dot says shows by its style (the tooltip). */
import { on, type El } from '../../dom';
import { moveMark } from '../../figures';
import { placeEnds, placeNames } from '../../name-place';

export function wireDots(el: El): void {
  on(el, 'keydown', moveMark);
  placeNames(el);
  placeEnds(el);
}
