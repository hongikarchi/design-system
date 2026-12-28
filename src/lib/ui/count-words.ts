/* count-words.ts: a count shown as digits and read with its words (" 3개"): the hidden words first, then the digits, which
   a screen reader passes over. A pressed count goes
   on by one with `countMoved`. In React the same markup is `countWords` of react.ts. */
import { esc } from './dom';

export const countWords = (n: number | string, words = `${n}개`): string =>
  `<span class="ui-vh"> ${esc(words)}</span><span aria-hidden="true">${n}</span>`;

/** What such a count shows once it has moved by `by`; a plain number too, as markup drawn before the hidden words has
    it. Written as it was: 1,234 goes on to 1,235, and 1234 to 1235. */
export const countMoved = (el: Element, by: number): string => {
  const was = (el.querySelector('[aria-hidden]') ?? el).textContent!,
    n = Number(was.replaceAll(',', '')) + by;
  return /\d{4}/.test(was) ? String(n) : n.toLocaleString('en');
};
