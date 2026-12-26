/* setup-checklist.ts: a press on a step does it; the first open one becomes current; all done says so */
import { $, $$, on, type El } from '../../dom';

export function wireSetupChecklist(
  el: El,
  {
    onDone,
  }: {
    /** Called when the last step is done. */
    onDone?: () => void;
  } = {},
): void {
  on(el, 'click', (e) => {
    const row = e.target.closest('.ui-setup-checklist__row');
    if (!row) return;
    const li = row.parentElement;
    if (li.dataset.stepState === 'done') return;
    li.dataset.stepState = 'done';
    row.setAttribute('aria-disabled', 'true');
    const items = $$('.ui-setup-checklist__steps > li', el),
      n = items.filter((x) => x.dataset.stepState === 'done').length;
    items.forEach((x) => {
      if (x.dataset.stepState !== 'done') x.dataset.stepState = 'todo';
    });
    const nextUp = items.find((x) => x.dataset.stepState !== 'done');
    if (nextUp) {
      nextUp.dataset.stepState = 'current';
      $('button', nextUp).focus();
    }
    $('[data-count]', el).textContent = `${n}/${items.length}`;
    if (n === items.length) {
      el.dataset.state = 'done';
      onDone?.();
    }
  });
}
