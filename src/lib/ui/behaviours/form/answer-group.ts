/* answer-group.ts: on the group: the pressed answer is being sent, and no other can be pressed until it is */
import { $, $$, on, type El } from '../../dom';

export function wireAnswerGroup(
  el: El,
  {
    onAnswer,
  }: {
    /** Called with the pressed answer's data-value: the page sends it, and calls `done` to put the buttons back (it
        could not be sent); only the first call of it counts. One that throws at once puts them back too. Left out, the
        pressed one goes on saying that it is being sent. */
    onAnswer?: (value: string, done: () => void) => void;
  } = {},
): void {
  const status = $('[role="status"]', el);
  // Enter held presses a button again and again: after each refusal the answer would be sent anew
  on(
    el,
    'keydown',
    (e) =>
      e.repeat && e.key === 'Enter' && e.target.closest('.ui-answer-button') && e.preventDefault(),
  );
  on(el, 'click', (e) => {
    const b: El | null = e.target.closest('.ui-answer-button');
    if (!b || $('[aria-busy="true"]', el)) return;
    const others = $$('.ui-answer-button:not(:disabled)', el).filter((x) => x !== b),
      mark = $('.ui-answer-button__mark', b),
      busy = document.createElement('span');
    busy.className = 'ui-answer-button__mark';
    busy.innerHTML = '<span class="ui-spinner" data-size="s" aria-hidden="true"></span>보내는 중';
    if (mark) mark.replaceWith(busy);
    else $('.ui-answer-button__title', b).after(busy);
    b.dataset.state = 'sending';
    b.setAttribute('aria-busy', 'true');
    others.forEach((x) => (x.disabled = true));
    if (status) status.textContent = '보내는 중';
    const done = () => {
      if (!busy.parentNode) return; // put back already: a late second call must not touch the next try
      if (mark) busy.replaceWith(mark);
      else busy.remove();
      b.dataset.state = 'default';
      b.removeAttribute('aria-busy');
      others.forEach((x) => (x.disabled = false));
      if (status) status.textContent = '';
    };
    try {
      onAnswer?.(b.dataset.value!, done);
    } catch (error) {
      done();
      throw error;
    }
  });
}
