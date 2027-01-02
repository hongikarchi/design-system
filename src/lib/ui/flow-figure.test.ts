import { expect, test } from 'vitest';
import { flowFigure, flowTable, type FlowStep } from './flow-figure';

const of = (...values: (number | null | [number])[]): FlowStep[] =>
  values.map((v, i) => ({
    name: `s${i}`,
    ...(Array.isArray(v) ? { value: v[0], atLeast: true } : { value: v }),
  }));
const draw = (steps: FlowStep[], more = {}) => flowFigure({ steps, unit: '명', ...more });
const thick = (steps: FlowStep[]) => draw(steps).steps.map((s) => s.thick);
const shares = (steps: FlowStep[]) => draw(steps).pieces.map((p) => p.share);
const marked = (steps: FlowStep[]) =>
  draw(steps, { markWeakest: true }).pieces.findIndex((p) => p.lowest);

test('the thickness is the count, on one scale', () => {
  expect(thick(of(320, 160, 80))).toEqual([100, 50, 25]);
  expect(thick(of(100, 200, 50))).toEqual([50, 100, 25]);
  expect(thick(of(0, 0))).toEqual([null, null]);
});

test('only a first step over ten times all later ones is broken, and the rest keep one scale', () => {
  const g = draw(of(42000, 1150, 115));
  expect(g.broken).toBe(true);
  expect(g.steps.map((s) => s.thick)).toEqual([100, 60, 6]);
  expect(g.steps.map((s) => s.unmeasured)).toEqual([true, false, false]);
  expect(g.pieces.map((p) => !!p.tear)).toEqual([true, false]);
  expect(draw(of(1000, 100, 1)).broken).toBe(false);
  expect(draw(of(1001, 100, 1)).broken).toBe(true);
  expect(draw(of(1000, 900, 10)).broken).toBe(false);
  expect(draw(of(1000, 0, 0)).broken).toBe(false);
  expect(draw(of(null, 100, 1)).broken).toBe(false);
});

test('a hairline keeps what can be seen, and zero does not', () => {
  expect(thick(of(1000, 500, 1, 0))).toEqual([100, 50, 2, null]);
  expect(draw(of(1000, 500, 1, 0)).pieces[2]!.shape).toContain('100 50V50');
});

test('the share that went on', () => {
  expect(shares(of(1150, 44, 43.9, 0, 0))).toEqual(['3.8%', '99.8%', '0%', '']);
  expect(shares(of(320, 262, 262, 300))).toEqual(['82%', '100%', '늘어남']);
  expect(shares(of(100000, 99999, 9))).toEqual(['99.9%', '0.1% 미만']);
});

test('every share to one decimal when asked, in the picture, the words and the table', () => {
  const given = { steps: of(320, 118, 117.99, 117.99, 0), unit: '명', digits: 1 as const };
  const g = flowFigure(given);
  expect(g.pieces.map((p) => p.share)).toEqual(['36.9%', '99.9%', '100%', '0%']);
  expect(g.steps[1]!.words).toContain('앞 단계의 36.9%');
  expect(flowTable(given).rows[1]!.cells[1]!.words).toBe('36.9%');
  expect(draw(of(200, 100), { digits: 1 }).pieces[0]!.share).toBe('50.0%');
});

test('a lower bound turns round in the share out of it', () => {
  expect(shares(of([42000], 1150))).toEqual(['2.7% 이하']);
  expect(shares(of(200, [100]))).toEqual(['50% 이상']);
  expect(shares(of([200], [100]))).toEqual(['']);
  expect(shares(of([100], 120))).toEqual(['']); // more than the bound is not more than the count
  const g = draw(of([42000], 1150, 44));
  expect(g.steps[0]!.count).toBe('42,000명 이상');
  expect(g.steps[1]!.tip).toBe('s1 1,150명\n앞 단계의 2.7% 이하\n40,850명 이상 줄어듦');
  expect(g.steps[2]!.tip).toBe('s2 44명\n앞 단계의 3.8%\n1,106명 줄어듦\n처음의 0.1% 이하');
});

test('more than before', () => {
  const g = draw(of(210, 230, 250));
  expect(g.steps[1]!.words).toBe('s1 230명, 20명 늘어남');
  expect(g.steps[2]!.words).toBe('s2 250명, 20명 늘어남, 처음보다 많음');
});

test('not known: dashed from the known one before to the one after, and no share beside it', () => {
  const g = draw([...of(320), { name: '배정', value: null, reason: '세지 않음' }, ...of(160)]);
  expect(g.pieces.map((p) => [p.unknown, p.share])).toEqual([
    [true, ''],
    [true, ''],
  ]);
  expect(g.pieces[0]!.edges).toBe('M0 0C50 0 50 12.5 100 12.5M0 100C50 100 50 87.5 100 87.5');
  expect(g.steps[1]).toMatchObject({
    count: '세지 않음',
    thick: null,
    words: '배정 모름: 세지 않음',
  });
  /* what stands before a break is no measure for it */
  expect(draw(of(1000, null, 10)).pieces[1]!.edges).toBe(
    'M0 20C50 20 50 20 100 20M0 80C50 80 50 80 100 80',
  );
  expect(draw(of(null, null)).pieces).toHaveLength(1);
});

test('the weakest is marked only where it is plain and certain', () => {
  expect(marked(of(320, 262, 118, 97))).toBe(1);
  expect(draw(of(320, 262, 118, 97), { markWeakest: true }).steps[2]!.words).toContain(
    '가장 많이 잃은 곳',
  );
  expect(draw(of(320, 262, 118, 97)).pieces.some((p) => p.lowest)).toBe(false);
  expect(marked(of(1000, 500, 245))).toBe(-1); // 50 and 49
  expect(marked(of(320, null, 118, 20))).toBe(-1);
  expect(marked(of(320, 100))).toBe(-1);
  expect(marked(of([320], 100, 90))).toBe(0); // at most 31, against 90
  expect(marked(of([320], 300, 90))).toBe(-1); // the other may be lower still
});

test('as a table', () => {
  const t = flowTable({ steps: of([42000], 1150, null, 44), unit: '명' });
  expect(t.heads).toHaveLength(4);
  expect(t.rows.map((r) => r.cells.map((c) => c.words))).toEqual([
    ['42,000명 이상', '', ''],
    ['1,150명', '2.7% 이하', '2.7% 이하'],
    ['모름', '', ''],
    ['44명', '', '0.1% 이하'],
  ]);
});

test('a step that does not follow from the one before: no share and no body between, and its own start', () => {
  const steps = of(320, 160, 200, 150, 60).map((s, i) => ({ ...s, apart: i === 2 || undefined }));
  const g = draw(steps, { markWeakest: true });
  expect(g.pieces.map((p) => [p.apart, p.share])).toEqual([
    [false, '50%'],
    [true, '따로 셈'],
    [false, '75%'],
    [false, '40%'],
  ]);
  expect(g.pieces.findIndex((p) => p.lowest)).toBe(3);
  expect(g.steps.map((s) => s.thick)).toEqual([100, 50, 62.5, 46.88, 18.75]);
  expect(g.steps[2]!.words).toBe('s2 200명, 앞 단계와 따로 셈');
  expect(g.steps[4]!.words).toContain('s2의 30%');
  const cells = flowTable({ steps, unit: '명' }).rows.map((r) =>
    r.cells.slice(1).map((c) => c.words),
  );
  expect(cells.slice(2)).toEqual([
    ['따로 셈', ''],
    ['75%', 's2 대비 75%'],
    ['40%', 's2 대비 30%'],
  ]);
  /* a first step is torn only where the next one comes out of it */
  expect(draw(of(5000, 100).map((s, i) => ({ ...s, apart: !!i }))).broken).toBe(false);
  /* the dashed edges of a step that is not known do not reach into another run */
  const open = of(100, null, 40).map((s, i) => ({ ...s, apart: i === 2 }));
  expect(draw(open).pieces[0]!.edges).toContain('100 0');
});

test("the page's own words stand for a share, which is still said", () => {
  const steps = of(320, 100, 90).map((s, i) => (i === 1 ? { ...s, words: '평균 3일' } : s));
  const g = draw(steps, { markWeakest: true });
  expect(g.pieces.map((p) => [p.share, p.own, p.lowest])).toEqual([
    ['평균 3일', true, undefined],
    ['90%', false, undefined],
  ]);
  expect(g.steps[1]!.tip).toContain('평균 3일\n앞 단계의 31%');
  expect(flowTable({ steps }).rows[1]!.cells[1]!.words).toBe('31% (평균 3일)');
});

test('a category is for the bar of its step', () => {
  const steps = of(3, 2).map((s, i) => (i ? { ...s, category: 2 as const } : s));
  expect(draw(steps).steps.map((s) => s.category)).toEqual([undefined, 2]);
});

test('a step has a unit of its own, and no difference is said between two units', () => {
  const steps = of(320, 262, 118).map((s, i) => (i ? s : { ...s, unit: '건' }));
  const g = draw(steps);
  expect(g.steps.map((s) => s.count)).toEqual(['320건', '262명', '118명']);
  expect(g.steps[1]!.tip).toBe('s1 262명\n앞 단계의 82%');
  expect(g.steps[2]!.tip).toContain('144명 줄어듦');
  expect(flowTable({ steps, unit: '명' }).rows[0]!.cells[0]!.words).toBe('320건');
});
