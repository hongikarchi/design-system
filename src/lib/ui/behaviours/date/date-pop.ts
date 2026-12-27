/* date-pop.ts: the panel of the date picker, the range picker and the time picker: a popover that stays under the
   button that opens it. */
import { besideOpener, type Beside } from '../../beside-opener';
import { $, on, type El } from '../../dom';

export const datePop = (el: El, onOpen: (panel: HTMLElement) => void) => {
  const button = $('[popovertarget]', el),
    panel = button && document.getElementById(button.getAttribute('popovertarget')!);
  if (!panel) return null;
  let beside: Beside | undefined;
  on(panel, 'toggle', (e) => {
    const open = e.newState === 'open';
    button.setAttribute('aria-expanded', String(open));
    beside?.end();
    if (open) {
      beside = besideOpener(button, panel);
      if (onOpen) onOpen(panel);
    }
  });
  addEventListener('resize', (e) => {
    if (panel.matches(':popover-open') && !beside?.stays(e)) beside?.place();
  });
  return {
    button,
    panel,
    close: () => {
      panel.hidePopover();
      button.focus();
    },
  };
};
