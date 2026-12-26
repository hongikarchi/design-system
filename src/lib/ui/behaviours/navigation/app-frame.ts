/* app-frame.ts: the frame stands over a phone's keyboard. The skip link takes the focus to the frame's screen, and leaves
   the page's address as it is. Returns what ends the listening for the keyboard, for a frame that is taken away */
import { aboveKeyboard } from '../../above-keyboard';
import { $, on, type El } from '../../dom';

export function wireAppFrame(el: El): () => void {
  on(el, 'click', (e) => {
    if (!e.target.closest('.ui-app-frame__skip')) return;
    e.preventDefault();
    $('.ui-app-frame__screen', el)?.focus();
  });
  return aboveKeyboard(el);
}
