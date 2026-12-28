/* emoji-reactions.ts: a press adds or takes back yours; the plus opens a few more faces, also with the down and up
   arrows, as every menu's button does (menu.ts). The faces lie in a row, so left and right move among them too */
import { countMoved, countWords } from '../../count-words';
import { $, esc, on, type El } from '../../dom';
import { float, rove } from '../../float';
import { icon } from '../../icons';
import { menuStart } from '../../menu-start';

/** One reaction's chip: its sign, its word, its count, and whether one of them is yours. Its name is the hidden word and
    the count's words (좋아요 4개); an aria-label would hide the count's words. */
export const reaction = (g: string, t: string, n: number, mine: boolean) =>
  `<button type="button" class="ui-emoji-reactions__chip" aria-pressed="${mine}" data-g="${esc(g)}" data-t="${esc(t)}">${icon(g)}<span class="ui-vh">${esc(t)}</span><span class="ui-emoji-reactions__count">${countWords(n)}</span></button>`;

export function wireEmojiReactions(el: El): void {
  const add = $('[data-add]', el),
    pick = $('.ui-emoji-reactions__pick', el);
  let last = false; // opened by the Up arrow
  const f = float(add, pick, { onOpen: () => menuStart(pick, last)?.focus() });
  // a chip that reaches zero leaves; keyboard focus goes on to the next chip, or to the plus
  const drop = (chip: El) => {
    if (chip.contains(document.activeElement))
      ((chip.nextElementSibling?.matches('button') && chip.nextElementSibling) || add).focus();
    chip.remove();
  };
  const flip = (chip: El) => {
    const mine = chip.getAttribute('aria-pressed') !== 'true',
      c = $('.ui-emoji-reactions__count', chip);
    chip.setAttribute('aria-pressed', String(mine));
    if (c) {
      const next = countMoved(c, mine ? 1 : -1);
      c.innerHTML = countWords(next);
      if (next === '0') drop(chip);
      return;
    }
    // a chip drawn before the hidden words: a plain count, named by its aria-label
    const n = $('span', chip);
    n.textContent = countMoved(n, mine ? 1 : -1);
    chip.setAttribute('aria-label', `${chip.dataset.t} ${n.textContent}개`);
    if (n.textContent === '0') drop(chip);
  };
  on(add, 'click', f.toggle);
  on(add, 'keydown', (e) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    last = e.key === 'ArrowUp';
    f.open();
    last = false;
  });
  on(pick, 'keydown', (e) => rove(pick, '[role=menuitem]', e, true));
  on(el, 'click', (e) => {
    const chip = e.target.closest('.ui-emoji-reactions__chip:not([data-add])');
    if (chip) return flip(chip);
    const it = e.target.closest('[role=menuitem]');
    if (!it) return;
    f.close(true);
    const have = $(`.ui-emoji-reactions__chip[data-g="${it.dataset.g}"]`, el);
    if (have) {
      if (have.getAttribute('aria-pressed') !== 'true') flip(have);
      return;
    }
    add.parentElement!.insertAdjacentHTML(
      'beforebegin',
      reaction(it.dataset.g, it.dataset.t, 1, true),
    );
  });
}
