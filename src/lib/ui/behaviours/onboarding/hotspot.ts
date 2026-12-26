/* hotspot.ts: the dot opens its note; "got it" puts the dot away */
import { $, on, type El } from '../../dom';
import { float } from '../../float';

export function wireHotspot(
  el: El,
  {
    onSeen,
  }: {
    /** Called when the dot has gone: the page remembers it, and gives the focus a place. */
    onSeen?: () => void;
  } = {},
): void {
  const dot = $('.ui-hotspot__dot', el),
    card = $('.ui-hotspot__card', el);
  const f = float(dot, card, { onOpen: () => $('[data-got-it]', card).focus() });
  on(dot, 'click', f.toggle);
  on($('[data-got-it]', card), 'click', () => {
    f.close(false);
    el.dataset.state = 'seen';
    el.hidden = true;
    onSeen?.();
  });
}
