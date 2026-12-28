/* date-pop.ts: the panel of the date picker, the range picker and the time picker: a popover that stays under the
   button that opens it. */
import { besideOpener, type Beside } from '../../beside-opener';
import { $, on, type El } from '../../dom';

export const datePop = (el: El, onOpen: (panel: HTMLElement) => void) => {
  const button = $('[popovertarget]', el),
    /* the button's own tree: in a shadow root the document does not find it */
    panel =
      button &&
      (button.getRootNode() as Document).getElementById?.(button.getAttribute('popovertarget')!);
  if (!panel) return null;
  let beside: Beside | undefined;
  const end = () => {
    beside?.end();
    removeEventListener('resize', resized);
  };
  const resized = (e: Event) => {
    if (!panel.isConnected) return end(); // taken out of the page while open: no toggle is told
    if (!beside?.stays(e)) beside?.place();
  };
  on(panel, 'toggle', (e) => {
    const open = e.newState === 'open';
    button.setAttribute('aria-expanded', String(open));
    end();
    if (open) {
      beside = besideOpener(button, panel);
      addEventListener('resize', resized);
      if (onOpen) onOpen(panel);
    }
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
