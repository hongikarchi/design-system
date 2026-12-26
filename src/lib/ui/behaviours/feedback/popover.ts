/* popover.ts: a button that opens a .ui-float panel with things to press inside. The element to wire is the
   .ui-popover-anchor around both: the button with aria-haspopup and the .ui-popover */
import { $, on, type El } from '../../dom';
import { float } from '../../float';
import { pressFocus } from '../../press-focus';

export function wirePopover(el: El): void {
  const b = $('[aria-haspopup]', el),
    panel = $('.ui-popover', el);
  const f = float(b, panel, {
    onOpen: () => {
      const first = $('input, button', panel);
      if (first) first.focus();
    },
  });
  on(b, 'click', f.toggle);
  on(panel, 'click', pressFocus);
}
