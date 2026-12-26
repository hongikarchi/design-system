/* value-row.ts: one value of the design system as a row to edit; catalog.ts fills it and listens to it. */
import { UI, type TokenGroup } from '../ui/ui';

const { esc } = UI;
export type Token = TokenGroup['items'][number];

/* a value as one row: its name, a slider to drag, the number to type (the model: a property
   panel where every row is label | track | value). Colours get a swatch and a code. */
const RANGES: [RegExp, number, number, number][] = [
  [/^draw\/weight/, 0, 1, 0.01],
  [/^draw\/text/, 0.5, 8, 0.1],
  [/^draw\/size-(leader-max|bar-m)/, 5, 40, 0.1],
  [/^draw\/size-deck-k/, 1, 2, 0.05],
  [/^draw\//, 0, 15, 0.01],
  [/^type\/tracking/, -1, 1, 0.1],
  [/^type\//, 9, 32, 1],
  [/^space\//, 0, 64, 1],
  [/^size\/icon/, 12, 28, 1],
  [/^size\/hit/, 24, 56, 1],
  [/^size\/logo/, 24, 96, 1],
  [/^size\//, 20, 48, 1],
  [/^radius\/pill/, 0, 40, 1],
  [/^radius\//, 0, 24, 1],
  [/^line\/hair/, 0.5, 2, 0.5],
  [/^line\//, 0.5, 4, 0.5],
  [/^motion\//, 0, 600, 10],
  [/^screen\/rail/, 40, 72, 1],
  [/^screen\/status/, 20, 40, 1],
  [/^screen\/phone/, 320, 480, 1],
  [/^screen\/pc-from/, 600, 1440, 1],
  [/^screen\/pc/, 1024, 1920, 1],
  [/^screen\//, 200, 480, 2],
  [/^layout\/type/, 8, 100, 0.1],
  [/^layout\/page/, 800, 2400, 1],
  [/^layout\/lead-w/, 400, 1800, 1],
  [/^layout\/motion/, 0, 2, 0.05],
  [/^layout\//, 0, 400, 0.1],
];
export const rangeOf = (path: string) =>
  (RANGES.find((r) => r[0].test(path)) || [0, 0, 100, 1]).slice(1) as number[];
export const valueRow = (t: Token) => {
  const off = t.edit === false ? ' disabled' : '',
    name = `<span class="trow__n" title="${esc(t.path)}">${esc(t.ko)}</span>`;
  if (t.type === 'color')
    return `<div class="trow" data-path="${t.path}" data-type="color">${name}<input type="color" aria-label="${esc(t.ko)} 색"${off}><input class="trow__v" data-kind="hex" spellcheck="false" aria-label="${esc(t.ko)} 값"${off}></div>`;
  if (t.type === 'size' || t.type === 'time')
    return `<div class="trow scrub" data-part="slider" data-path="${t.path}" data-type="${t.type}">${name}<input type="range" aria-label="${esc(t.ko)}"${off}><input class="trow__v" data-kind="num" inputmode="decimal" spellcheck="false" aria-label="${esc(t.ko)} 숫자"${off}><i></i></div>`;
  return `<div class="trow" data-path="${t.path}" data-type="text">${name}<input class="trow__v" data-kind="text" spellcheck="false" aria-label="${esc(t.ko)}"${off}></div>`;
};
