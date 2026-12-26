/* button-loading.ts: a press starts the wait, and the button says so (data-busy-label) and takes no second press; then
   the tick (data-done-label), then it rests again. el.setState('loading' | 'success' | 'default') shows a state without
   a press. Every change sends "ui-state" with the state as its detail */
import { on, type El } from '../../dom';

export function wireButtonLoading(
  el: El,
  {
    onPress,
  }: {
    /** Called after a press, with what shows how the work it began goes on: 'success', and 'default' for a button at
        rest. It counts until the next press. Left out, the button waits until el.setState says otherwise. */
    onPress?: (set: (state: string) => void) => void;
  } = {},
): void {
  const name = el.getAttribute('aria-label');
  const set = (s: string) => {
    el.dataset.state = s;
    if (s === 'loading') el.setAttribute('aria-busy', 'true');
    else el.removeAttribute('aria-busy');
    if (s === 'default') {
      if (name) el.setAttribute('aria-label', name);
      else el.removeAttribute('aria-label');
    } else
      el.setAttribute(
        'aria-label',
        s === 'loading' ? el.dataset.busyLabel || '처리 중' : el.dataset.doneLabel || '마침',
      );
    el.dispatchEvent(new CustomEvent('ui-state', { bubbles: true, detail: s }));
  };
  el.setState = set;
  let press = 0; // the one the button shows
  on(el, 'click', () => {
    if (el.dataset.state !== 'default')
      return; /* a waiting button, and a specimen drawn in a state, do not start again */
    const mine = ++press;
    set('loading');
    onPress?.((s) => {
      if (mine === press) set(s);
    });
  });
}
