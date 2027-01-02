import { expect, test } from 'vitest';
import { meterFigure } from './meter-figure';

const sides: [string, string] = ['모자람', '남음'];

test('with sides it grows from the middle, and a limit counts on both', () => {
  const f = meterFigure({ value: -120, max: 300, scale: 400, unit: '만원', sides });
  expect([f.at, f.max, f.falls, f.from]).toEqual(['15%', '37.5%', true, -400]);
  expect(f.said).toBe('−120만원 모자람, 한도 ±300만원');
  expect(f.marks).toHaveLength(2);
  expect(meterFigure({ value: -301, max: 300, scale: 400, sides }).state).toBe('over');
  expect(meterFigure({ value: -900, max: 300, scale: 400, sides }).at).toBe('50%');
  expect(meterFigure({ value: 5, max: 3, bound: 'target', sides }).marks).toHaveLength(1);
  expect(meterFigure({ value: 0, bound: 'none', sides }).said).toBe('0');
});

test('words at the mark take the place of the note, until the limit is passed', () => {
  const given = { max: 60, unit: '%', maxWords: '법정 한도 60%', endWords: '대지 전체' };
  const under = meterFigure({ ...given, value: 54 });
  expect([under.words, under.said]).toEqual([undefined, '54%, 법정 한도 60%, 대지 전체']);
  expect(meterFigure({ ...given, value: 64 }).words).toBe('한도 60% 초과');
  expect(meterFigure({ ...given, value: 54, max: 30 }).maxSide).toBe('end');
  const inline = meterFigure({ ...given, value: 54, layout: 'inline' });
  expect([inline.atMax, inline.atEnd, inline.words]).toEqual([undefined, undefined, '한도 60%']);
});
