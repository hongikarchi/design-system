/* checkout-steps.ts: a finished step can be pressed to go back to it. Says ui-step with the step's data-step as its
   detail. The page moves the steps on with setStep */
import { $, $$, on, type El } from '../../dom';

/** What a step is while the step `at` of `count` is the current one; the last one is done as soon as it is reached. */
export const stepStatus = (i: number, at: number, count: number) =>
  i < at || at === count - 1 ? 'done' : i === at ? 'current' : 'todo';

/** Makes the step with this data-step the current one. */
export function setStep(el: El, id: string): void {
  const steps = $$('li', el),
    at = steps.findIndex((li) => li.dataset.step === id);
  if (at < 0) return;
  el.dataset.current = id;
  steps.forEach((li, i) => {
    const st = stepStatus(i, at, steps.length),
      b = $('button', li);
    li.dataset.status = st;
    b.disabled = st === 'todo';
    i === at ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current');
  });
}

export function wireCheckoutSteps(el: El): void {
  on(el, 'click', (e) => {
    const li = e.target.closest('li[data-status="done"]');
    if (!li || !el.contains(li)) return;
    setStep(el, li.dataset.step);
    $('button', li).focus();
    el.dispatchEvent(new CustomEvent('ui-step', { bubbles: true, detail: li.dataset.step }));
  });
}
