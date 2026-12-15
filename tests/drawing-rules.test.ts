import { describe, expect, test } from 'vitest';
import { building, type Note } from '../src/lib/drawing/building';
import '../src/lib/drawing/topics';
import { UI } from '../src/lib/ui/ui';
import { keyMap, type Field, type Seen } from '../src/lib/drawing/keymap';
import { KEY_PLAN, onSheet, PAGES, samples } from '../src/lib/drawing/samples';
import {
  chain,
  checkChain,
  checkLeaders,
  checkShape,
  clear,
  level,
  levelAt,
  place,
  slant,
  stepAt,
  type Leader,
  type Point,
  type Thing,
} from '../src/lib/drawing/rules';

const one = (points: Point[], more: Partial<Leader> = {}): Leader => ({
  name: 'a',
  side: 'start',
  points,
  ...more,
});

describe('the shape of a leader', () => {
  test('45 degrees and a short shelf, or one level line; both ways', () => {
    expect(slant([0, 10], -6)).toEqual([
      [0, 10],
      [6, 4],
      [9, 4],
    ]);
    expect(slant([0, 10], 6, 'end')).toEqual([
      [0, 10],
      [-6, 16],
      [-9, 16],
    ]);
    expect(checkShape(slant([0, 10], -6), { side: 'start' })).toEqual([]);
    expect(checkShape(level([0, 10], 28), { side: 'start' })).toEqual([]);
    expect(() => slant([0, 10], 0)).toThrow('level');
  });
  test.each<[string, Point[], string]>([
    [
      'upright, 45, level',
      [
        [0, 30],
        [0, 7],
        [7, 0],
        [10, 0],
      ],
      'bends 2 times, once at most',
    ],
    [
      'a cut corner',
      [
        [0, 0],
        [10, 0],
        [12, 2],
        [12, 8],
        [15, 8],
      ],
      'bends 3 times, once at most',
    ],
    [
      'another angle',
      [
        [0, 10],
        [12, 4],
        [15, 4],
      ],
      '26.6 degrees, not 45',
    ],
    [
      'no shelf',
      [
        [0, 10],
        [6, 4],
      ],
      'no level shelf beside its words',
    ],
    [
      'an overlong shelf',
      [
        [0, 10],
        [6, 4],
        [20, 4],
      ],
      'a shelf of 14.0 mm, not about 3',
    ],
    [
      'a stub of a shelf',
      [
        [0, 10],
        [6, 4],
        [7, 4],
      ],
      'a shelf of 1.0 mm, not about 3',
    ],
    [
      'a shelf folded back',
      [
        [0, 10],
        [6, 4],
        [3, 4],
      ],
      'its shelf folds back',
    ],
    [
      'a right angle',
      [
        [0, 10],
        [0, 4],
        [3, 4],
      ],
      'a right angle; move the words so that 45 degrees reach them',
    ],
  ])('%s fails', (_, points, fault) => {
    expect(checkShape(points)).toEqual([fault]);
  });
  test('a right angle said on purpose passes; a place on a straight line is no bend', () => {
    expect(
      checkShape(
        [
          [0, 10],
          [0, 4],
          [3, 4],
        ],
        { square: true },
      ),
    ).toEqual([]);
    expect(
      checkShape([
        [0, 10],
        [3, 7],
        [6, 4],
        [9, 4],
      ]),
    ).toEqual([]);
  });
});

describe('the leaders of one drawing', () => {
  const room = (x: number): Point[] => [
    [x, 0],
    [x + 10, 0],
    [x + 10, 10],
    [x, 10],
  ];
  test('words that stand in no column and at uneven steps are no fault', () => {
    const l = [slant([0, 10], -6), slant([4, 14], -5), slant([1, 30], -8)].map((p) => one(p));
    expect(checkLeaders(l)).toEqual([]);
  });
  test('two that cross fail', () => {
    const l = [one(slant([0, 0], 8)), one(slant([0, 8], -8), { name: 'b' })];
    expect(checkLeaders(l)).toEqual(['b crosses a']);
  });
  test('one that runs through another room fails; out of its own room it may go', () => {
    expect(checkLeaders([one(level([5, 5], 20))], [room(0), room(11)])).toEqual([
      'a runs through another room (2)',
    ]);
    expect(checkLeaders([one(level([5, 5], 20))], [room(0)])).toEqual([]);
  });
  test('one that runs through words fails, and so do words on words', () => {
    const b = one(level([0, 20], 5), { name: 'b', words: [6, 19, 8, 2] });
    expect(checkLeaders([b, one(level([4, 20.5], 20))])).toContain('a runs through the words of b');
    const c = one(level([0, 21.5], 5), { words: [6, 20.5, 8, 2] });
    expect(checkLeaders([b, c])).toEqual(['the words of a lie on those of b']);
  });
});

describe('words find their place', () => {
  const thing = (name: string, at: Point, more: Partial<Thing> = {}): Thing => ({
    name,
    at,
    size: [8, 2],
    ...more,
  });
  test('the drawer gives the leader, as the office drawing set does: no search, no longest, any shelf', () => {
    const [down, flat] = place(
      [
        thing('a', [0, 0], { rise: 16, shelf: 4, side: 'start' }),
        thing('b', [0, -30], { rise: 0, side: 'start' }),
      ],
      { words: [] },
    );
    expect(down!.points).toEqual(slant([0, 0], 16, 'start', 4));
    expect(flat!.points).toEqual(level([0, -30], 6, 'start'));
    expect(checkLeaders([down!, flat!])).toEqual([]);
  });
  test('on the nearer side, at 45 degrees, clear of each other', () => {
    const l = place([thing('a', [0, 20]), thing('b', [0, 22])], {
      words: [
        [12, 0, 20, 40],
        [-20, 0, 18, 40],
      ],
    });
    expect(l.map((x) => x.side)).toEqual(['end', 'end']);
    expect(l.every((x) => x.points.length === 3)).toBe(true);
    expect(checkLeaders(l)).toEqual([]);
  });
  test('it goes round other materials where a side without them exists', () => {
    const [l] = place([thing('a', [0, 20])], {
      words: [
        [6, 0, 20, 40],
        [-28, 0, 20, 40],
      ],
      over: [
        [
          [1, 0],
          [6, 0],
          [6, 40],
          [1, 40],
        ],
      ],
    });
    expect(l!.side).toBe('end');
  });
  test('a level line where it is asked for, and where 45 degrees do not fit', () => {
    const free = { words: [[4, 0, 20, 40]] as [number, number, number, number][] };
    expect(place([thing('a', [0, 20], { level: true })], free)[0]!.points).toHaveLength(2);
    expect(place([thing('a', [0, 20])], { words: [[4, 18.9, 20, 2.2]] })[0]!.points).toHaveLength(
      2,
    );
  });
  test('a right angle only where it is allowed and nothing else reaches', () => {
    const above = { words: [[3, 0, 9.5, 12]] as [number, number, number, number][] };
    const [l] = place([thing('a', [0, 20], { square: true })], above);
    expect(l!.square).toBe(true);
    expect(checkLeaders([l!])).toEqual([]);
    expect(() => place([thing('a', [0, 20])], above)).toThrow('a: no leader reaches a free place');
    const roomy = { words: [[3, 0, 30, 40]] as [number, number, number, number][] };
    expect(place([thing('a', [0, 20], { square: true })], roomy)[0]!.square).toBeFalsy();
  });
  test('notes without room are refused, not drawn badly', () => {
    const note = (y: number): Note => ({ at: [0, y], text: 'n' + y, end: 'dot' });
    expect(building.leaders([note(4), note(12)], { words: [[4, 0, 30, 30]] })).toContain(
      'draw-note',
    );
    expect(() => building.leaders([note(4)], { words: [[60, 0, 30, 30]] })).toThrow(
      'n4: no leader',
    );
  });
});

test('a board cannot draw a leader of another shape', () => {
  expect(UI.draw.leader({ medium: 'deck' }, level([0, 0], 28))).toContain('draw-leader-label');
  const twice = [
    [0, 30],
    [0, 7],
    [7, 0],
    [10, 0],
  ];
  expect(() => UI.draw.leader({ medium: 'deck' }, twice)).toThrow('bends 2 times');
});

test('both leader items draw in every variant', () => {
  const items = UI.topics.flatMap((t) => t.items);
  for (const id of ['leader-label', 'note-leader']) {
    const it = items.find((i) => i.id === id)!;
    for (const side of it.props!.side!)
      for (const end of it.props!.end ?? ['dot'])
        for (const medium of it.props!.medium ?? ['firm'])
          expect(it.render!({ ...UI.defaults(it), side, end, medium })).toContain('<svg');
  }
});

describe('clear widths and levels', () => {
  test('a clear width is rounded down, on a detail to the whole mm', () => {
    expect([899.6, 900, 1199.9999999, 905].map((w) => clear(w))).toEqual([890, 900, 1200, 900]);
    expect(clear(899.6, stepAt(20))).toBe(899);
  });
  test('in a chain the wall beside it takes up the difference', () => {
    const points = [0, 204, 1099, 1300];
    expect(chain(points).values).toEqual([200, 900, 200]); // 895 wide: printed wider than it is
    const c = chain(points, 10, [1]);
    expect(c).toMatchObject({ values: [200, 890, 210], total: 1300 });
    expect(checkChain({ ...c, scale: 100 })).toEqual([]);
  });
  test('at the end of a chain, alone, beside another, and drawn from right to left', () => {
    expect(chain([0, 204, 1099], 10, [1])).toMatchObject({ values: [210, 890], total: 1100 });
    expect(chain([4, 899], 10, [0])).toMatchObject({ values: [890], total: 890 });
    expect(chain([0, 895, 1790, 2000], 10, [1, 0]).values).toEqual([890, 890, 220]);
    expect(chain([1300, 1099, 204, 0], 10, [1]).values).toEqual([-200, -890, -210]);
    expect(() => chain([0, 200, 1095, 1990], 10, [1, 2])).toThrow('no wall between');
    expect(() => chain([0, 200], 10, [1])).toThrow('no figure 1');
  });
  test('one printed wider than it is fails', () => {
    expect(checkChain({ values: [900], scale: 100, clear: [{ figure: 0, mm: 895 }] })).toEqual([
      'a clear width of 895 is printed as 900',
    ]);
  });
  test('levels go in steps of 10 mm and agree with the storey heights; a detail prints the true mm', () => {
    const floors = [0, 3296, 6604];
    expect(floors.map((z) => levelAt(z))).toEqual([0, 3300, 6600]);
    expect(chain(floors).values).toEqual([3300, 3300]);
    const { level: mark, planLevel } = UI.draw.cad;
    expect(mark(0, 0, '2F', 3296)).toContain('+3300');
    expect(mark(0, 0, '2F', 3296, 20)).toContain('+3296');
    expect(planLevel(0, 0, -4, -62)).toMatch(/FL ±0.*SL -60/);
  });
});

describe('dimensions', () => {
  test('rounded figures still add up', () => {
    const c = chain([0, 1234, 2468, 3702]);
    expect(c).toMatchObject({ values: [1230, 1240, 1230], total: 3700 });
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
  // a chain or a note that breaks a rule throws while it is drawn
  for (const draw of Object.values(samples)) expect(draw().svg).toContain('draw-view-title');
  const looks = Object.values(building.LINES).map((t) => `${t.weight} ${t.dash ?? ''}`);
  expect(new Set(looks).size).toBe(looks.length);
});

describe('the key map', () => {
  const field: Field = UI.draw.a3.field;
  const look = PAGES.elevation!.look;
  test('on A3 it stands 5 mm inside the upper right corner of the field, 52 x 41', () => {
    expect(field).toEqual({ x0: 20, y0: 10, x1: 365, y1: 287 });
    expect(keyMap.place(field)).toEqual([308, 15, 52, 41]);
  });
  test('a drawing that leaves no room is refused by name; the map is not made smaller', () => {
    const taken = [
      { name: 'the level RF', box: [300, 40, 12, 5] as [number, number, number, number] },
    ];
    expect(() => keyMap.draw(KEY_PLAN, look, { field, taken })).toThrow(
      'no room for the key map: the level RF reaches 4.0 mm',
    );
    taken[0]!.box = [296, 40, 12, 5];
    expect(keyMap.draw(KEY_PLAN, look, { field, taken })).toContain('width="52" height="41"');
    taken[0]!.box = [330, 58, 5, 5]; // under the map, on its words
    expect(() => keyMap.draw(KEY_PLAN, look, { field, taken })).toThrow('no room');
  });
  test('a sheet with something in its place, another place or another size fails', () => {
    const at = (name: string, more: Partial<Seen> = {}): Seen => ({
      name,
      map: [308, 15, 52, 41],
      inside: [],
      ...more,
    });
    expect(keyMap.check([at('a'), at('b')], field)).toEqual([]);
    expect(keyMap.check([at('a', { inside: ['+6600'] })], field)).toEqual([
      'a: "+6600" lies in the place of the key map',
    ]);
    expect(keyMap.check([at('a'), at('b', { map: [308, 15, 26, 20.5] })], field)).toEqual([
      'b: the key map is at 308 15 26 20.5, not 308 15 52 41',
      'b: the key map is not where, or not as large as, on a',
    ]);
    expect(keyMap.check([at('a', { map: null })], field)).toEqual(['a: no key map']);
  });
  test('each sheet has its own mark, the section the one of the plan; north is on all', () => {
    const svg = Object.fromEntries(Object.keys(PAGES).map((v) => [v, onSheet(v)]));
    for (const s of Object.values(svg)) expect(s).toMatch(/draw-key-map.*draw-north-arrow/s);
    expect(svg.elevation!.split('draw-key-map__head')).toHaveLength(2);
    expect(svg.section!.split('draw-section-mark__end')).toHaveLength(3);
    expect(samples.plan!().svg).toContain('draw-section-mark__end');
    expect(svg.detail).toContain('draw-key-map__ring');
  });
  test('it turns with the plan, and a plan of another size still fits or is refused', () => {
    const o = { field, taken: [] };
    expect(keyMap.draw({ ...KEY_PLAN, turn: 30 }, look, o)).toContain('rotate(45)');
    const far = KEY_PLAN.building.map((r) => r.map(([x, y]): Point => [x * 9, y * 9]));
    expect(keyMap.draw({ building: far, north: 0 }, look, o)).toContain('KEY MAP');
    expect(() => keyMap.draw({ ...KEY_PLAN, scale: 100 }, look, o)).toThrow('does not fit');
  });
});

describe('what a building drawing says on the plan', () => {
  test('what is taken down is on from the start, and goes only when it is switched off', () => {
    expect(building.LAYERS.removed!.on).toBe(true);
    const it = UI.items.get('building-view')!;
    expect(UI.defaults(it).removed).toBe('shown');
    expect(samples.plan!().svg).toContain('<g data-layer="removed" data-print="screen">');
    expect(it.render!({ ...UI.defaults(it), removed: 'hidden' })).toContain(
      'data-layer="removed" data-print="screen" data-off',
    );
  });
  test('a drawing with triangles beside its equipment says in its key what they mean', () => {
    const drawn = Object.values(samples).map((d) => d().svg);
    expect(drawn.filter((s) => s.includes('draw-use-side__tri'))).toHaveLength(1);
    for (const s of drawn.filter((s) => s.includes('draw-use-side__tri')))
      expect(s).toContain(UI.draw.keyRows.use.name);
  });
});
