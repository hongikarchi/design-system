/* nps-scale.ts: after a pick, the words of the two ends give way to the score's group. The element to wire is the row of
   numbers (.ui-nps-scale__row); the numbers themselves are radio buttons, wired on their own (wireRadios, on the same
   element) */
import { on, type El } from '../../dom';

export function wireNpsScale(el: El): void {
  on(el, 'ui-pick', (e) => {
    const n = Number(e.detail.textContent),
      ends = el.parentElement!.querySelector('.ui-nps-scale__ends') as El;
    ends.dataset.picked = n >= 9 ? '권하는 쪽' : n >= 7 ? '중간' : '권하지 않는 쪽';
  });
}
