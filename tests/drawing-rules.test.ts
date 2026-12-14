import { describe, expect, test } from 'vitest';
import { building, type Note } from '../src/lib/drawing/building';
import '../src/lib/drawing/topics';
import { samples } from '../src/lib/drawing/samples';
import { bend, chain, checkChain, checkLeaders, type Leader } from '../src/lib/drawing/rules';

const good = (): Leader[] => [
  { name: 'a', side: 'start', points: bend([0, 10], [20, 4]) },
  { name: 'b', side: 'start', points: bend([2, 12], [20, 10]) },
  { name: 'c', side: 'start', points: bend([1, 16], [20, 16]) },
];

describe('leaders', () => {
  test('a drawn leader is 45 degrees, then level', () => {
    expect(bend([0, 10], [20, 4])).toEqual([
      [0, 10],
      [6, 4],
      [20, 4],
    ]);
    expect(checkLeaders(good())).toEqual([]);
  });
  test('words far above start with an upright piece; the left side mirrors', () => {
    expect(bend([0, 30], [-10, 0], 'end')).toEqual([
      [0, 30],
      [0, 7],
      [-7, 0],
      [-10, 0],
    ]);
  });
  test('a leader at another angle fails', () => {
    const l = good();
    l[0]!.points = [
      [0, 10],
      [12, 4],
      [20, 4],
    ];
    expect(checkLeaders(l)).toEqual(['a: 26.6 degrees, not 45']);
  });
  test('two leaders that cross fail', () => {
    const l: Leader[] = [
      { name: 'a', side: 'start', points: bend([0, 0], [20, 8]) },
      { name: 'b', side: 'start', points: bend([0, 8], [20, 0]) },
    ];
    expect(checkLeaders(l)).toEqual(['b crosses a']);
  });
  test('words off the column or unevenly spaced fail', () => {
    const off = good();
    off[2]!.points = bend([1, 16], [21, 16]);
    expect(checkLeaders(off)).toEqual(['the words on the side "start" do not stand in one column']);
    const uneven = good();
    uneven[2]!.points = bend([1, 18], [20, 18]);
    expect(checkLeaders(uneven)).toEqual(['the words on the side "start" are not evenly spaced']);
  });
});

test('a column of notes that breaks the rules is not drawn', () => {
  const note = (x: number, y0: number, y: number): Note => ({
    at: [x, y0],
    y,
    text: 'n' + y,
    end: 'dot',
  });
  expect(building.leaders('start', 30, [note(0, 0, 4), note(0, 12, 12)])).toContain('draw-note');
  expect(() => building.leaders('start', 30, [note(0, 0, 8), note(0, 8, 0)])).toThrow('crosses');
});

describe('dimensions', () => {
  test('rounded figures still add up', () => {
    const c = chain([0, 1234, 2468, 3702]);
    expect(c).toEqual({ values: [1230, 1240, 1230], total: 3700 });
    expect(checkChain({ ...c, scale: 100 })).toEqual([]);
  });
  test('a chain that does not add up fails', () => {
    expect(checkChain({ values: [1230, 1230], total: 2470, scale: 100 })).toEqual([
      'the figures add up to 2460, the total says 2470',
    ]);
  });
  test('true mm pass on a detail only; a legal minimum is printed as it is', () => {
    const c = { values: [125, 12], total: 137 };
    expect(checkChain({ ...c, scale: 20 })).toEqual([]);
    expect(checkChain({ ...c, scale: 100 })).toHaveLength(3);
    expect(
      checkChain({ values: [1205, 1795], total: 3000, scale: 100, exact: [1205, 1795] }),
    ).toEqual([]);
  });
});

test('every sample drawing keeps the rules, and no line type is told from another by colour alone', () => {
  // a chain or a column of notes that breaks a rule throws while it is drawn
  for (const draw of Object.values(samples)) expect(draw().svg).toContain('draw-view-title');
  const looks = Object.values(building.LINES).map((t) => `${t.weight} ${t.dash ?? ''}`);
  expect(new Set(looks).size).toBe(looks.length);
});
