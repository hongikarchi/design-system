/* meter-figure.ts: what a `linear-meter` says and where its marks stand. The registry and the React component draw from
   the same answers. No DOM. */
import { fullAmount } from './figures';
import { groupNumber } from './number-text';

export interface MeterGiven {
  layout?: 'stacked' | 'inline';
  bound?: 'limit' | 'target' | 'none';
  state?: 'under' | 'over';
  value: number;
  max?: number;
  scale?: number;
  unit?: string;
  /** What the value is under and over zero (모자람, 남음): the track then has zero in its middle and runs to `scale` on
      both sides. A limit counts on both sides, a target on its own. */
  sides?: [string, string];
  /** Words under the track, at the mark of the limit or target (법으로 정한 한도 60%), in place of the note, which comes
      back past a limit and at a target. Stacked, and without `sides`. */
  maxWords?: string;
  /** Words under the end of the track: what is there (전체 120명). Stacked, and without `sides`. */
  endWords?: string;
}

/** `note`: the caller's own words in place of the bound's, `own` whether there is a note of the caller's at all. */
export function meterFigure(given: MeterGiven, own = false, note?: string) {
  const { layout, bound = 'limit', value, max = 0, scale = 100, unit = '', sides } = given;
  const free = bound === 'none';
  const passed =
    bound === 'target' ? value >= max : (sides && !free ? Math.abs(value) : value) > max;
  const state = given.state ?? (!free && passed ? 'over' : 'under');
  const over = !free && state === 'over';
  const stacked = layout !== 'inline';
  const atMax = (stacked && !sides && !free && given.maxWords) || undefined;
  const atEnd = (stacked && !sides && given.endWords) || undefined;
  const noted = own || (!free && (over || !atMax));
  const words = `${bound === 'target' ? '목표' : '한도'} ${sides && bound === 'limit' ? '±' : ''}${sides ? fullAmount(max, unit) : groupNumber(max) + unit}${over ? (bound === 'target' ? ' 도달' : ' 초과') : ''}`;
  const amount = sides
    ? (value > 0 ? '+' : '') + fullAmount(value, unit)
    : groupNumber(value) + unit;
  const side = sides && value ? ` ${sides[value < 0 ? 0 : 1]}` : '';
  const part = (v: number) => (v / scale) * (sides ? 50 : 100);
  return {
    state,
    over,
    /** The note's own words; none where the words at the mark say it. */
    words: !free && noted ? words : undefined,
    amount,
    said: [amount + side, free && !note ? undefined : noted && (note ?? words), atMax, atEnd]
      .filter(Boolean)
      .join(', '),
    falls: !!sides && value < 0,
    /** The marks: one, or with a limit on both sides one on each. */
    marks: free ? [] : sides && bound === 'limit' ? ['low', undefined] : [undefined],
    atMax,
    /** On which side of the mark there is more room for its words. */
    maxSide: part(max) < 50 ? 'end' : 'start',
    /** What stands at the two ends. */
    ends: sides && stacked ? sides : undefined,
    atEnd,
    from: sides ? -scale : 0,
    at: `${Math.min(sides ? 50 : 100, sides ? Math.abs(part(value)) : part(value))}%`,
    max: `${part(max)}%`,
  };
}
