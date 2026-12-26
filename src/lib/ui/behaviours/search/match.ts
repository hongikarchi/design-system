/* match.ts: the text with every place the query matches wrapped in the match highlight, as markup */
import { esc } from '../../dom';

export function markMatches(text: string, q: string, type = 'mark'): string {
  q = q.trim().toLowerCase();
  if (!q) return esc(text);
  const low = text.toLowerCase();
  let out = '',
    at = 0,
    i;
  while ((i = low.indexOf(q, at)) >= 0) {
    out +=
      esc(text.slice(at, i)) +
      `<mark class="ui-match-highlight" data-type="${type}">${esc(text.slice(i, i + q.length))}</mark>`;
    at = i + q.length;
  }
  return out + esc(text.slice(at));
}
