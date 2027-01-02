import { expect, test } from 'vitest';
import { beforeAfterFigure, beforeAfterTable } from './before-after-figure';
import { apart, average, leftOut, median, tens } from './dot-figure';
import { mapFigure, mapTable, type MapDot } from './map-figure';
import { freeNames, stacked } from './name-place';
import { slopeFigure, slopeTable } from './slope-figure';

const x = { name: '팔린 수', unit: '개' };
const y = { name: '남는 돈', unit: '원' };
const dot = (name: string, a: number | null, b: number | null, more = {}): MapDot => ({
  name,
  x: a,
  y: b,
  ...more,
});
const quarters = { topLeft: '왼위', topRight: '오위', bottomLeft: '왼밑', bottomRight: '오밑' };
const many = (n: number) =>
  Array.from({ length: n }, (_, i) => dot(`ㄱ${i}`, (i * 37) % 71, (i * 53) % 97));

test('the middle value and the average, written with no more digits than they have', () => {
  expect([median([3, 1, 2]), median([4, 1, 2, 3]), median([])]).toEqual([2, 2.5, 0]);
  expect([average([1, 2, 2]), average([100, 101, 103])]).toEqual([1.7, 101]);
});

test('tens hold every thing once, and only one group is not full', () => {
  const groups = tens(many(143), (d) => [d.x!, d.y!]);
  expect(groups.flat()).toHaveLength(143);
  expect(new Set(groups.flat()).size).toBe(143);
  expect(groups.filter((g) => g.length !== 10).map((g) => g.length)).toEqual([3]);
});

test('dots at one place stand beside each other, one alone stays', () => {
  const at = [
    { x: 10, y: 10 },
    { x: 50, y: 50 },
    { x: 10.5, y: 10 },
  ];
  expect(apart(at)).toEqual([
    { dx: -0.5, dy: 0 },
    { dx: 0, dy: 0 },
    { dx: 0.5, dy: 0 },
  ]);
  const four = apart(Array(4).fill({ x: 1, y: 1 }));
  expect(new Set(four.map((m) => `${m.dx} ${m.dy}`)).size).toBe(4);
});

test('what is not known is said in words, five by name', () => {
  expect(leftOut([], '개')).toBeUndefined();
  expect(leftOut([{ name: '가', reason: '안 셈' }, { name: '나' }], '곳')).toBe(
    '값을 몰라 그리지 않은 2곳: 가 (안 셈), 나',
  );
  expect(leftOut(Array(7).fill({ name: '가' }), '개')).toMatch(/그 밖 2개$/);
});

test('the quarters are parted at the middle value, or where the caller says', () => {
  const dots = [dot('가', 1, 1), dot('나', 2, 9), dot('다', 9, 5), dot('라', null, 4)];
  const f = mapFigure({ dots, x, y, quarters });
  expect(f.xName.line).toBe('가운데값 2개에서 나눔');
  expect(f.dots.map((d) => d.tip.split('\n').at(-1))).toEqual(['왼밑', '오위', '오위']);
  expect(f.missing).toBe('값을 몰라 그리지 않은 1개: 라');
  const given = mapFigure({ dots, x, y, quarters, split: { x: 5, y: 6 } });
  expect(given.xName.line).toBe('5개에서 나눔');
  expect(given.dots.map((d) => d.tip.split('\n').at(-1))).toEqual(['왼밑', '왼위', '오밑']);
});

test('expected and actual take one scale, and say how far apart they are', () => {
  const f = mapFigure({ dots: [dot('가', 10, 40), dot('나', 30, 30)], x, y: x, equal: true });
  expect(f.xTicks.map((t) => t.words)).toEqual(f.yTicks.map((t) => t.words));
  expect(f.lines).toBeUndefined();
  expect(f.dots[0]!.words).toContain('생각보다 많음 30개');
  expect(f.dots[1]!.words).toMatch(/같음$/);
});

test('a third amount is the area of a dot, and the smaller stand over the larger', () => {
  const dots = [
    dot('가', 1, 1, { size: 400 }),
    dot('나', 2, 9, { size: 100 }),
    dot('다', 9, 5, { size: null, reason: '안 셈' }),
  ];
  const f = mapFigure({ dots, x, y, size: { name: '자리', unit: '곳' } });
  expect(f.dots.map((d) => d.place['--_d'])).toEqual(['2.25rem', '1.13rem']);
  expect(f.dots.map((d) => d.place['--_z'])).toEqual([1, 2]);
  expect(f.dots[0]!.tip).toContain('자리 400곳');
  expect(f.sizes.map((s) => s.words)).toEqual(['점의 넓이: 자리', '200곳', '40곳']);
  expect(f.missing).toBe('값을 몰라 그리지 않은 1개: 다 (안 셈)');
  const crowd = many(80).map((d) => ({ ...d, size: 1 }));
  expect(mapFigure({ dots: crowd, x, y, size: x }).dots).toHaveLength(80);
});

test('a dot that is not to be relied on says so, and stays a dot of its own among tens', () => {
  const unsure = dot('표', 5, 5, { unsure: true, reason: '세 건뿐' });
  const f = mapFigure({ dots: [unsure, dot('가', 1, 1)], x, y });
  expect(f.dots.find((d) => d.unsure)!.words).toMatch(/확실하지 않음, 세 건뿐$/);
  expect(f.sizes).toEqual([{ size: 'unsure', words: '확실하지 않음' }]);
  const tens = mapFigure({ dots: [...many(70), unsure], x, y });
  expect(tens.dots.filter((d) => d.unsure)).toHaveLength(1);
  expect(tens.sizes.at(-1)!.words).toBe('확실하지 않은 1개');
  expect(mapTable({ dots: [unsure], x, y }).rows[0]!.name).toBe('표 (확실하지 않음, 세 건뿐)');
});

test('eight have their names, of more only the marked', () => {
  const named = (dots: MapDot[]) => mapFigure({ dots, x, y }).dots.filter((d) => d.named).length;
  expect(named(many(8))).toBe(8);
  expect(named(many(9))).toBe(0);
  expect(named([...many(9), dot('표', 5, 5, { mark: true })])).toBe(1);
});

test('above sixty a dot stands for ten, never over a line, and the marked one stays alone', () => {
  expect(mapFigure({ dots: many(60), x, y }).sizes).toEqual([]);
  const f = mapFigure({ dots: [...many(140), dot('표', 5, 5, { mark: true })], x, y, quarters });
  expect(f.sizes.map((s) => s.words)).toEqual([
    '점 하나가 10개',
    '10개보다 적음',
    '이름 붙은 점은 1개',
  ]);
  const count = (name: string) => (name === '표' ? 1 : parseInt(name));
  expect(f.dots.reduce((sum, d) => sum + count(d.name), 0)).toBe(141);
  for (const d of f.dots) {
    const side = (d.y <= f.lines!.y ? '오위왼위' : '오밑왼밑').includes(d.tip.split('\n').at(-1)!);
    expect(side).toBe(true);
  }
});

const times = (values: (number | null)[]) =>
  values.map((value, i) => ({ name: `${i + 1}일`, value }));
test('each side has its average, and one of few says on how many it stands', () => {
  const given = {
    before: { name: '앞', times: times([10, 20, 30, 40, 50]) },
    after: { name: '뒤', times: times([40, null, 50, 60]) },
    unit: '명',
    even: { value: 90, words: '본전' },
  };
  const f = beforeAfterFigure(given);
  expect(f.sides.map((s) => [s.average!.words, s.average!.amount])).toEqual([
    ['평균', '30명'],
    ['3번의 평균', '50명'],
  ]);
  expect(f.even!.words).toBe('본전 90명');
  expect(f.even!.v).toBeLessThanOrEqual(100);
  /* the time that is not known keeps its place empty */
  expect(f.sides[1]!.dots.map((d) => d.t)).toEqual([12.5, 62.5, 87.5]);
  expect(f.sides.flatMap((s) => s.dots).filter((d) => d.stop)).toHaveLength(1);
  expect(beforeAfterTable(given).rows.at(-1)!.name).toBe('뒤 3번의 평균');
});

test('a side without a known time has no average, and the first dot there is takes the Tab key', () => {
  const f = beforeAfterFigure({
    before: { name: '앞', times: times([null]) },
    after: { name: '뒤', times: times([4]) },
  });
  expect(f.sides[0]!.average).toBeUndefined();
  expect(f.sides[1]!.dots[0]!.stop).toBe(true);
});

test('both sides are in tens where one has many', () => {
  const f = beforeAfterFigure({
    before: { name: '앞', times: times(many(61).map((d) => d.x)) },
    after: { name: '뒤', times: times([1, 2, 3]) },
  });
  expect(f.sides[1]!.dots.map((d) => d.size)).toEqual(['few']);
  expect(f.sides[1]!.dots[0]!.tip).toBe('3번\n1~3');
});

test('a slope says both amounts and the change, and what is half known is left out', () => {
  const given = {
    things: [
      { name: '가', before: 10, after: 30, mark: true },
      { name: '나', before: 30, after: 10 },
      { name: '다', before: 5, after: null, reason: '안 셈' },
    ],
    times: ['4월', '5월'] as [string, string],
    unit: '원',
  };
  const f = slopeFigure(given);
  expect(f.lines.map((l) => [l.key, l.from, l.to, l.faded, l.stop])).toEqual([
    ['가', 100, 0, false, true],
    ['나', 0, 100, true, false],
  ]);
  expect(f.lines[0]!.words).toBe('가, 4월 10원, 5월 30원, 20원 늘어남');
  expect(f.missing).toContain('다 (안 셈)');
  expect(slopeTable(given).rows.map((r) => r.cells[2]!.words)).toEqual([
    '20원 늘어남',
    '20원 줄어듦',
    '–',
  ]);
});

test('words of any height stand apart, in order and inside', () => {
  const heights = [16, 32, 16];
  const tops = stacked([50, 52, 100], heights, 100);
  expect(tops[1]! - tops[0]!).toBeGreaterThanOrEqual(16);
  expect(tops[2]!).toBe(84);
  expect(stacked([0, 0, 0], heights, 100)).toEqual([0, 16, 48]);
});

test('names keep clear of dots, of one another and of the edge; with no place there is none', () => {
  const box = (left: number, top: number, w: number, h = w) => ({
    left,
    top,
    right: left + w,
    bottom: top + h,
  });
  const dots = [box(0, 50, 10), box(30, 50, 10), box(90, 50, 10)];
  const size = { width: 40, height: 16 };
  const within = box(0, 0, 100);
  const spots = freeNames(
    dots.map((d) => ({ dot: d, size })),
    dots,
    within,
  );
  const words = spots.map((s, i) => box(dots[i]!.left + 5 + s!.x, 55 + s!.y, 40, 16));
  const meet = (a: (typeof words)[0], b: (typeof words)[0]) =>
    a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
  words.forEach((w, i) => {
    expect(w.left >= 0 && w.right <= 100).toBe(true);
    expect(dots.some((d) => meet(w, d))).toBe(false);
    expect(words.some((o, k) => k !== i && meet(w, o))).toBe(false);
  });
  expect(freeNames([{ dot: dots[0]!, size }], dots, box(0, 40, 30))).toEqual([undefined]);
});

test('with a date on every time a dot stands at its day, and the side after begins at its first', () => {
  const on = (date: string, value: number) => ({ name: date, date, value });
  const before = { name: '전', times: [on('2026-04-01', 10), on('2026-04-04', 20)] };
  const after = { name: '뒤', times: [on('2026-04-11', 30), on('2026-04-20', 40)] };
  const f = beforeAfterFigure({ before, after });
  expect(f.days!.columns).toEqual({ '--_before': '10fr', '--_after': '10fr' });
  expect(f.days!.ticks.map((t) => t.words)).toEqual(['4.1', '4.11', '4.20']);
  expect(f.sides.map((s) => s.dots.map((d) => d.t))).toEqual([
    [5, 35],
    [5, 95],
  ]);
  const late = { name: '뒤', times: [on('2027-01-02', 30)] };
  const ticks = beforeAfterFigure({ before, after: late }).days!.ticks;
  expect(ticks.map((t) => t.words)).toEqual(['26.4.1', '27.1.2']);
  const one = { name: '뒤', times: [{ name: '나중', value: 3 }] };
  expect(beforeAfterFigure({ before, after: one }).days).toBeUndefined();
});

test('what lies under or over a limit is shaded and said, and the shade is always there', () => {
  const side = (...values: number[]) => ({
    name: '쪽',
    times: values.map((value, i) => ({ name: `${i}`, value })),
  });
  const given = { before: side(80, 95), after: side(100, 120), unit: '명' };
  const f = beforeAfterFigure({ ...given, zone: { under: 90, words: '한산함' } });
  expect(f.sides[0]!.dots.map((d) => d.tip)).toEqual(['0\n80명\n한산함', '1\n95명']);
  expect(f.sizes).toEqual([{ size: 'zone', words: '90명 아래: 한산함' }]);
  const over = beforeAfterFigure({ ...given, zone: { over: 120, words: '넘침' } });
  expect(over.zone!.from).toBeLessThan(100);
  const rows = beforeAfterTable({ ...given, zone: { over: 110, words: '넘침' } }).rows;
  expect(rows[3]!.cells[1]!.words).toBe('120명 (넘침)');
});

test('a dot of a map takes its category, and ten are of one category', () => {
  const dots = Array.from({ length: 80 }, (_, i) => ({
    name: `${i}`,
    x: 10 + (i % 5),
    y: 20 + (i % 4),
    category: i % 2 ? (2 as const) : (5 as const),
  }));
  const given = { x: { name: '가' }, y: { name: '나' } };
  expect(new Set(mapFigure({ ...given, dots }).dots.map((d) => d.category))).toEqual(
    new Set(['2', '5']),
  );
  expect(mapFigure({ ...given, dots: dots.slice(0, 2) }).dots.map((d) => d.category)).toEqual([
    '5',
    '2',
  ]);
});
