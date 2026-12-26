/* count-words.ts: a count shown as digits and read with its words (" 3개"): the hidden words first, then the digits, which
   a screen reader passes over. No DOM. In React the same markup is `countWords` of react.ts. */
import { esc } from './dom';

export const countWords = (n: number, words = `${n}개`): string =>
  `<span class="ui-vh"> ${esc(words)}</span><span aria-hidden="true">${n}</span>`;

/** The number such a count shows; a plain number too, as markup drawn before the hidden words has it. */
export const countShown = (el: Element): number =>
  Number((el.querySelector('[aria-hidden]') ?? el).textContent);
