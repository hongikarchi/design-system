/* radio.ts: on a .ui-radio with data-arrows="move": the arrows move the focus, Space chooses. A radio without it needs
   no script */
import { moveAmongRadios } from '../../radio-keys';
import { $, on, type El } from '../../dom';

export function wireRadio(el: El): void {
  on($('input', el), 'keydown', moveAmongRadios);
}
