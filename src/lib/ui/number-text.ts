/* number-text.ts: the text of a whole-number field (`number-field`), shared by its registry behaviour
   (topics/form.ts) and its React component (src/components/number-field/). No DOM.
   - Digits are grouped by threes; full-width digits count as digits; leading zeros go.
   - A leading minus is taken only when the field's minimum is below zero.
   - An entry that is not a whole number (a letter, a decimal point, a minus the field does not take) is refused:
     the text stays as it was and the reason is given.
   - After regrouping the caret stays after the same digit. */

/** `12480` as `12,480`; a leading minus is kept. */
export const groupDigits = (s: string): string => s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');

const ascii = (s: string) =>
  s.replace(/[０-９]/g, (d) => String.fromCharCode(d.charCodeAt(0) - 0xfee0)).replace(/－/g, '-');
const digitsOf = (s: string) => s.replace(/\D/g, '');

/** Why an entry is refused, or '' when it is a whole number (digits, commas, spaces, and a leading minus if taken). */
export function refusal(raw: string, min: number): string {
  const text = ascii(raw);
  const rest = (min < 0 ? text.replace(/^\s*-/, '') : text).replace(/[\d,\s]/g, '');
  if (!rest) return '';
  if (rest.includes('.')) return '정수만 쓸 수 있습니다';
  if (min >= 0 && /^-+$/.test(rest)) return `${groupDigits(String(min))}보다 작을 수 없습니다`;
  return '숫자만 쓸 수 있습니다';
}

export interface Tidied {
  /** The text to show. */
  text: string;
  /** Where the caret goes. */
  caret: number;
  /** Why the entry was refused ('' when it was taken); when refused, `text` is the one before. */
  refused: string;
}

/** The field's text after an edit: `raw` as the input holds it, `at` its caret, `before` the text before the edit. */
export function tidyNumber(raw: string, at: number, min: number, before: string): Tidied {
  const text = ascii(raw);
  const why = refusal(text, min);
  if (why) {
    return { text: before, caret: Math.max(0, at - (text.length - before.length)), refused: why };
  }
  const minus = min < 0 && /^\s*-/.test(text) ? '-' : '';
  const all = digitsOf(text),
    kept = all.replace(/^0+(?=\d)/, ''),
    value = minus + groupDigits(kept),
    left = digitsOf(text.slice(0, at)).length,
    keep = left - Math.min(all.length - kept.length, left);
  let caret = minus ? 1 : 0;
  for (let seen = 0; seen < keep && caret < value.length; caret++)
    if (/\d/.test(value[caret]!)) seen++;
  return { text: value, caret, refused: '' };
}

/** The number a text shows, or null when it shows none. */
export function plainNumber(text: string): number | null {
  return /\d/.test(text) ? Number(text.replace(/[^\d-]/g, '')) : null;
}

/** The number as the field shows it. */
export const showNumber = (n: number | null | undefined): string =>
  n === null || n === undefined || !Number.isFinite(n)
    ? ''
    : groupDigits(Math.trunc(n).toLocaleString('en-US', { useGrouping: false }));

/** What is wrong with the text against the limits, or ''. */
export function rangeError(text: string, min: number, max: number): string {
  const n = plainNumber(text);
  if (n === null) return '';
  if (n > max) return `${groupDigits(String(max))}보다 클 수 없습니다`;
  if (n < min) return `${groupDigits(String(min))}보다 작을 수 없습니다`;
  return '';
}

/** Backspace or Delete beside a comma: the caret to move to first, so the key removes the digit beyond the comma
    (grouping would only put a removed comma back); null when the key needs no help. */
export function pastComma(text: string, at: number, key: string): number | null {
  if (key === 'Backspace' && text[at - 1] === ',') return at - 1;
  if (key === 'Delete' && text[at] === ',') return at + 1;
  return null;
}
