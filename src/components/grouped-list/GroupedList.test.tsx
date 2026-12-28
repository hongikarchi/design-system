import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  matchRegistry,
  normalizeMarkup,
  propName,
  registryVariants,
  rootOf,
} from '../../lib/catalog/markup';
import { UI } from '../../lib/ui/ui';
import '../../lib/ui/icons';
import { uiIcon } from '../../lib/ui/react';
import { Button } from '../button/Button';
import { Tag } from '../tag/Tag';
import {
  GroupedList,
  groupedListCheck,
  type GroupedListGroup,
  type GroupedListProps,
  type GroupedListRow,
} from './GroupedList';

// the registry's own stage, for the combinations its single-prop variants do not hold; behaviours are not wired here
UI.part ??= () => {};
await import('../../lib/ui/topics/basics');
const { listViews } = await import('../../lib/ui/topics/list-views');

const groups: GroupedListGroup[] = [
  {
    id: 'today',
    title: '오늘',
    rows: [
      { id: 'a101', title: '1층 평면도', meta: '14:20' },
      { id: 'a001', title: '배치도', meta: '11:05' },
    ],
  },
  {
    id: 'yesterday',
    title: '어제',
    rows: [
      { id: 's1', title: '종단면도', meta: '17:40' },
      { id: 'e1', title: '정면도', meta: '09:12' },
    ],
  },
  {
    id: 'week',
    title: '지난주',
    rows: [
      { id: 'p1', title: '현장 사진', meta: '12.03' },
      { id: 'p2', title: '모형 사진', meta: '12.02' },
    ],
  },
];
/** The registry's plain rows end with an icon-only ghost button named after the row. */
const more = (t: string) => (
  <Button
    variant="ghost"
    size="s"
    icon="only"
    iconContent={uiIcon('more-vertical')}
    aria-label={`${t} 더 보기`}
  />
);
/** The registry's notes (has-note=true) and the longer meta of its two-line rows. */
const notes: Record<string, string> = {
  today: '12월 14일에 연 것',
  yesterday: '12월 13일에 연 것',
  week: '12월 1일부터 7일까지',
};
const who = ['구조팀이 고침', '설계팀이 고침'];
/** The registry's values at the rows' ends (has-value=true): the files' sizes. */
const values: Record<string, string> = {
  a101: '18.2 MB',
  a001: '4.6 MB',
  s1: '12.9 MB',
  e1: '7.3 MB',
  p1: '126.4 MB',
  p2: '88.0 MB',
};
/** The registry's mark at a row's end (has-trailing=true) and the line of a group with no rows (has-empty=true). */
const attached = (
  <>
    <span className="ui-vh"> 붙임 있음</span>
    {uiIcon('paperclip')}
  </>
);
const nothing = '이날 연 도면이 없습니다';
/** The registry's dates (has-date=true) and what its opened row holds (has-card=true). */
const dates: Record<string, string> = {
  a101: '12.18',
  a001: '12.18',
  s1: '12.20',
  e1: '12.22',
  p1: '12.28',
  p2: '12.28',
};
const long = '배치도: 주차장 입구를 북쪽 길로 옮기고 나무 심는 자리를 넓힌 검토용 도면';
const card = <p>계단 폭을 1.2m로 넓혔습니다. 기둥 위치는 그대로입니다.</p>;
/** ground=recessed is drawn with its first row chosen: the small sheet on the grey. */
const sample = ({
  'has-check': check,
  'has-date': date,
  'has-card': opened,
  'has-action': beside,
  'has-new-window': away,
  'has-plain': still,
  'has-drop': drop,
  'has-untitled': untitled,
  ...p
}: Record<string, any>) => (
  <GroupedList
    groups={(untitled === 'true'
      ? [{ id: 'all', rows: groups.flatMap((g) => g.rows) }]
      : groups
    ).map((g) => ({
      ...g,
      ...(p['has-note'] === 'true' ? { note: notes[g.id] } : {}),
      empty: nothing,
      rows: (p['has-empty'] === 'true' && g.id === 'yesterday' ? [] : g.rows).map((r, k) => ({
        ...r,
        ...(p.lines === 'two' ? { meta: `${r.meta} · ${who[k % 2]}` } : {}),
        ...(p.row === 'plain' || beside === 'true' ? { action: more(String(r.title)) } : {}),
        ...(p['title-lines'] === 'two' && r.id === 'a001' ? { title: long } : {}),
        ...(away === 'true' && r.id === 'a001' ? { href: '#', newWindow: true } : {}),
        ...(still === 'true' && r.id === 'a001' ? { plain: true } : {}),
        ...(drop === 'true' ? { drop: true } : {}),
        ...(p['has-value'] === 'true' ? { value: values[r.id] } : {}),
        ...(p['has-trailing'] === 'true' && r.id === 'a001' ? { trailing: attached } : {}),
        ...(check === 'true' ? { check: { label: `${r.title} 완료`, done: r.id === 'a001' } } : {}),
        ...(date === 'true' ? { date: dates[r.id] } : {}),
        ...(opened === 'true' && r.id === 'a101' ? { card } : {}),
      })),
    }))}
    onFiles={() => {}}
    aria-label="최근 연 도면"
    selected={p.ground === 'recessed' ? 'a101' : undefined}
    {...Object.fromEntries(Object.entries(p).map(([k, x]) => [propName(k), x]))}
  />
);
/** the id of a note or a card, which the registry and React each make their own way, written as ID */
const idless = (html: string) =>
  html.replace(/(id|aria-describedby|aria-controls)="[^"]+"/g, '$1="ID"');
/** The registry's grouped list inside its demo frame, from its own root on. */
const own = (html: string) => html.slice(html.indexOf('<div class="ui-grouped-list"'));

test('the root matches the registry for the defaults and every single-prop variant', () => {
  // The registry draws the list inside a demo frame (div.demo-list-views-frame, which gives it a height), so its
  // root is that frame; every variant is compared from the list's own root in the next test.
  const all = registryVariants('grouped-list').map(
    (v) =>
      Object.entries(v.changed)
        .map(([k, x]) => `${k}=${x}`)
        .join(',') || 'defaults',
  );
  expect(matchRegistry('grouped-list', sample, { skip: all })).toEqual([]);
});

test('every variant matches the registry list inside its demo frame, root and inner markup', () => {
  for (const v of registryVariants('grouped-list')) {
    // data-ui ("grouped-list pick") and data-current are the hooks of UI.init; here opening a group and the current
    // row are React state (ADR-005, "Behaviour"). The registry marks its rows data-pick for the same hook.
    const want = own(v.html)
      .replace(/ data-ui="grouped-list( pick)?"( data-current="true")?/, '')
      .replace(/ data-pick/g, '')
      // the picture of files over a row: on a screen the list writes it while they are dragged
      .replace('data-drop="over"', 'data-drop="true"')
      .replace(/<\/div>$/, '');
    const got = idless(renderToStaticMarkup(sample(v.changed)));
    expect(rootOf(got)).toEqual(rootOf(want));
    expect(got).toBe(idless(want));
  }
});

test('a closed group hides its rows; the current row is marked', () => {
  const html = renderToStaticMarkup(
    <GroupedList groups={[{ ...groups[0]!, expanded: false }, groups[1]!]} defaultSelected="s1" />,
  );
  expect(html).toMatch(
    /aria-expanded="false">오늘<span class="ui-grouped-list__count"><span class="ui-vh"> 2개<\/span><span aria-hidden="true">2<\/span><\/span><\/button><\/h3><div class="ui-grouped-list__rows" hidden="">/,
  );
  expect(html).toMatch(/aria-current="true"><span class="ui-grouped-list__title">종단면도<\/span>/);
});

test('a row may be a link with its own data attributes; a plain row ends with its button and nests none', () => {
  const linked = renderToStaticMarkup(
    <GroupedList
      groups={[
        {
          id: 'g',
          title: '오늘',
          rows: [{ id: 'a', title: '배치도', href: '#a', 'data-kind': 'plan' }],
        },
      ]}
    />,
  );
  expect(linked).toContain(
    '<a class="ui-grouped-list__row" href="#a" data-kind="plan"><span class="ui-grouped-list__title">배치도</span></a>',
  );
  const plain = renderToStaticMarkup(
    <GroupedList
      row="plain"
      groups={[
        {
          id: 'g',
          title: '오늘',
          rows: [{ id: 'a', title: '배치도', meta: '11:05', href: '#a', action: more('배치도') }],
        },
      ]}
    />,
  );
  expect(plain).toContain(
    '<div class="ui-grouped-list__row"><a class="ui-grouped-list__title" href="#a">배치도</a><span class="ui-grouped-list__meta">11:05</span><span class="ui-grouped-list__action"><button',
  );
  // the group head is one button, the row's action the other; neither holds a button
  expect(plain.match(/<button/g)).toHaveLength(2);
  expect(plain).not.toMatch(/<button[^>]*>(?:(?!<\/button>).)*<button/);
});

test('a head that does not fold is a plain heading, may hold a tag, and its group has a note and data-*', () => {
  const html = idless(
    renderToStaticMarkup(
      <GroupedList
        fold="false"
        groups={[
          {
            id: 'g',
            title: (
              <>
                평면도<span className="ui-tag">승인</span>
              </>
            ),
            note: '구조 검토를 마친 버전',
            'data-stage': 'done',
            expanded: false,
            rows: [{ id: 'a', title: '1층 평면도', meta: 'A-101' }],
          },
        ]}
      />,
    ),
  );
  expect(html).toContain('data-fold="false"');
  expect(html).toContain('data-has-note="true"');
  expect(html).toContain(
    '<section class="ui-grouped-list__group" data-stage="done"><h3><span class="ui-grouped-list__head">평면도<span class="ui-tag">승인</span><span class="ui-grouped-list__count"><span class="ui-vh"> 1개</span><span aria-hidden="true">1</span></span></span></h3><p class="ui-grouped-list__note" id="ID">구조 검토를 마친 버전</p><div class="ui-grouped-list__rows">',
  );
  // nothing folds it, so it is open even when asked to start closed
  expect(html).not.toContain(' hidden=');
  expect(html).not.toContain('aria-expanded');
});

test('the catalogue cell is what React draws: a static head with a tag and a note, two-line rows, a value and a text button', () => {
  const stage = listViews.items.find((it) => it.id === 'grouped-list')!.stage!({});
  const open = (t: string) => (
    <Button variant="ghost" size="s" aria-label={`${t} 열기`} data-toast="도면을 엽니다">
      열기
    </Button>
  );
  const got = renderToStaticMarkup(
    <GroupedList
      row="plain"
      fold="false"
      lines="two"
      aria-label="최근 연 도면"
      groups={[
        {
          id: 'plans',
          title: (
            <>
              평면도<Tag tone="ok">승인</Tag>
            </>
          ),
          note: '구조 검토를 마친 버전',
          rows: [
            {
              id: 'a101',
              title: '1층 평면도',
              meta: 'A-101 · 구조팀이 3일 전 고침, 기둥 위치를 옮기고 계단 폭을 넓힘',
              value: '24.6 MB',
              action: open('1층 평면도'),
            },
            {
              id: 'a102',
              title: '2층 평면도',
              meta: 'A-102 · 설계팀이 오늘 고침',
              value: '8.1 MB',
              action: open('2층 평면도'),
            },
          ],
        },
      ]}
    />,
  );
  const want = own(stage)
    .replace(/ data-ui="grouped-list"/, '')
    .replace(/<\/div>$/, '');
  expect(normalizeMarkup(idless(got))).toBe(normalizeMarkup(idless(want)));
});

test('a count is shown as digits and read with its words, which the caller may change', () => {
  const count = (words: string, digits: number) =>
    `<span class="ui-grouped-list__count"><span class="ui-vh"> ${words}</span><span aria-hidden="true">${digits}</span></span>`;
  const label = (n: number) => `도면 ${n}장`;
  for (const fold of ['true', 'false'] as const)
    expect(
      renderToStaticMarkup(<GroupedList groups={[groups[0]!]} fold={fold} countLabel={label} />),
    ).toContain(count('도면 2장', 2));
});

test('a group with no title is its rows alone, open whatever it is asked; the others keep their headings', () => {
  const html = renderToStaticMarkup(
    <GroupedList groups={[{ ...groups[0]!, title: '', expanded: false }, groups[1]!]} />,
  );
  expect(html).toContain('data-has-untitled="true"');
  expect(html).toContain(
    '<section class="ui-grouped-list__group"><div class="ui-grouped-list__rows"><button',
  );
  expect(html.match(/<h3/g)).toHaveLength(1);
  expect(renderToStaticMarkup(<GroupedList groups={groups} />)).not.toContain('untitled');
});

test('count="false" leaves a heading its title alone, folding or not', () => {
  const head = (fold: 'true' | 'false') =>
    renderToStaticMarkup(
      <GroupedList groups={[{ ...groups[0]!, count: 20 }]} fold={fold} count="false" />,
    );
  expect(head('true')).toMatch(/<button[^>]*class="ui-grouped-list__head"[^>]*>오늘<\/button>/);
  expect(head('false')).toContain('<span class="ui-grouped-list__head">오늘</span>');
});

test("a row's value sits at its end, after the meta and before the action, in tabular figures", () => {
  const html = renderToStaticMarkup(
    <GroupedList
      row="plain"
      groups={[
        {
          id: 'g',
          title: '결제',
          rows: [
            {
              id: 'a',
              title: '설계비',
              meta: '12.01',
              value: '1,200,000원',
              action: more('설계비'),
            },
            { id: 'b', title: '감리비', meta: '12.02' },
          ],
        },
      ]}
    />,
  );
  expect(html).toContain('data-has-value="true"');
  expect(html).toMatch(
    /__meta">12\.01<\/span><span class="ui-grouped-list__value ui-tabular">1,200,000원<\/span><span class="ui-grouped-list__action">/,
  );
  // a row without a value draws no empty slot
  expect(html.match(/ui-grouped-list__value/g)).toHaveLength(1);
  const none = renderToStaticMarkup(
    <GroupedList groups={[{ id: 'g', title: '결제', rows: [] }]} />,
  );
  expect(none).toContain('data-has-value="false"');
});

test('a link row ends with its value too, and an empty value draws nothing', () => {
  const html = renderToStaticMarkup(
    <GroupedList
      groups={[
        {
          id: 'g',
          title: '결제',
          rows: [
            { id: 'a', title: '설계비', href: '#a', value: '1,200,000원' },
            { id: 'b', title: '감리비', value: '' },
          ],
        },
      ]}
    />,
  );
  expect(html).toMatch(
    /<a class="ui-grouped-list__row" href="#a"><span class="ui-grouped-list__title">설계비<\/span><span class="ui-grouped-list__value ui-tabular">1,200,000원<\/span><\/a>/,
  );
  expect(html.match(/ui-grouped-list__value/g)).toHaveLength(1);
  const empty = renderToStaticMarkup(
    <GroupedList
      groups={[{ id: 'g', title: '결제', rows: [{ id: 'b', title: '감리비', value: '' }] }]}
    />,
  );
  expect(empty).toContain('data-has-value="false"');
});

test('values and marks with two-line rows, button and plain, are what the registry draws', () => {
  const entry = listViews.items.find((it) => it.id === 'grouped-list')!;
  for (const row of ['button', 'plain']) {
    const p: Record<string, string> = {
      ...UI.defaults(entry),
      row,
      lines: 'two',
      'has-value': 'true',
      'has-trailing': 'true',
    };
    const want = own(entry.render!(p))
      .replace(/ data-ui="grouped-list( pick)?"( data-current="true")?/, '')
      .replace(/ data-pick/g, '')
      .replace(/<\/div>$/, '');
    expect(idless(renderToStaticMarkup(sample(p)))).toBe(idless(want));
  }
});

test('a row may lead with an icon, and a group may end with what brings the rest', () => {
  const html = renderToStaticMarkup(
    <GroupedList
      groups={[
        {
          id: 'a',
          title: '오늘',
          count: 20,
          rows: [{ id: '1', title: '배치도', icon: <i>표</i> }],
          more: <button>더 보기</button>,
        },
      ]}
    />,
  );
  expect(html).toContain('<span aria-hidden="true">20</span>');
  expect(html).toContain('<i>표</i><span class="ui-grouped-list__title">배치도</span>');
  expect(html).toContain('<div class="ui-grouped-list__more"><button>더 보기</button></div>');
});

test('a row ends with its mark, after its value or its action; no mark draws nothing', () => {
  const html = (row: 'button' | 'plain', href?: string) =>
    renderToStaticMarkup(
      <GroupedList
        row={row}
        groups={[
          {
            id: 'g',
            title: '오늘',
            rows: [
              { id: 'a', title: '배치도', value: '4.6 MB', action: <i />, trailing: <b />, href },
              { id: 'b', title: '정면도', trailing: '' },
            ],
          },
        ]}
      />,
    );
  const mark = '<span class="ui-grouped-list__trailing"><b></b></span>';
  expect(html('button')).toContain(`4.6 MB</span>${mark}</button>`);
  expect(html('button', '#a')).toContain(`4.6 MB</span>${mark}</a>`);
  expect(html('plain')).toContain(`<i></i></span>${mark}</div>`);
  expect(html('plain')).toContain('data-has-trailing="true"');
  expect(html('plain').match(/__trailing/g)).toHaveLength(1);
});

test('a group with no rows shows its line, which folds away with it; without one it is its heading alone', () => {
  const html = (group: Partial<GroupedListGroup>) =>
    renderToStaticMarkup(<GroupedList groups={[{ id: 'g', title: '오늘', rows: [], ...group }]} />);
  expect(html({ empty: nothing })).toContain(
    `<div class="ui-grouped-list__rows"><p class="ui-grouped-list__empty">${nothing}</p></div>`,
  );
  expect(html({ empty: nothing, expanded: false })).toContain(
    '<div class="ui-grouped-list__rows" hidden=""><p class="ui-grouped-list__empty">',
  );
  expect(html({})).toContain('<div class="ui-grouped-list__rows"></div>');
  expect(html({ empty: nothing, rows: groups[0]!.rows })).not.toContain(nothing);
});

test('the list is a stop for Tab while it is what scrolls, and none where the page scrolls', () => {
  const html = (scroll?: 'own' | 'page') =>
    renderToStaticMarkup(<GroupedList groups={groups} scroll={scroll} aria-label="도면" />);
  expect(html()).toMatch(/^<div [^>]*tabindex="0"/);
  expect(html('page')).not.toContain('tabindex');
});

/** One group of rows, as the tests of what a row leads with and holds draw it. */
const one = (rows: GroupedListRow[], p: Partial<GroupedListProps> = {}) =>
  renderToStaticMarkup(<GroupedList groups={[{ id: 'g', title: '오늘', rows }]} {...p} />);

test('a check is a button of its own beside the row, with a name, a done state and a waiting state', () => {
  const html = one([
    { id: 'a', title: '1층 평면도', check: { label: '1층 평면도 완료' } },
    { id: 'b', title: '배치도', check: { label: '배치도 완료', done: true } },
    { id: 'c', title: '정면도', check: { label: '정면도 완료', waiting: true } },
    { id: 'd', title: '종단면도' },
  ]);
  expect(html).toContain('data-has-check="true"');
  const check = (more: string) =>
    new RegExp(
      `<div class="ui-grouped-list__item"><button type="button" class="ui-grouped-list__check" ${more}><svg.*?</svg></button><button type="button" class="ui-grouped-list__row">`,
    );
  expect(html).toMatch(check('aria-pressed="false" aria-label="1층 평면도 완료"'));
  expect(html).toMatch(check('aria-pressed="true" aria-label="배치도 완료"'));
  expect(html).toMatch(
    check('aria-pressed="false" aria-label="정면도 완료" aria-busy="true" aria-disabled="true"'),
  );
  // no button in another, and a row without a check stands alone
  expect(html).not.toMatch(/<button[^>]*>(?:(?!<\/button>).)*<button/);
  expect(html.match(/__item"/g)).toHaveLength(3);
});

test('a press on a check asks for the other state; while it waits it asks for nothing', () => {
  const asked: [string, boolean][] = [];
  const press = (check: GroupedListRow['check']) =>
    groupedListCheck('a', check!, (id, done) => asked.push([id, done])).props.onClick();
  press({ label: '배치도 완료' });
  press({ label: '배치도 완료', done: true });
  press({ label: '배치도 완료', waiting: true });
  expect(asked).toEqual([
    ['a', true],
    ['a', false],
  ]);
});

test('a row with a card says whether it is open, and holds it beside its button, not in it', () => {
  const html = (held: GroupedListRow['card']) => one([{ id: 'a', title: '배치도', card: held }]);
  const id = / aria-expanded="true" aria-controls="([^"]+)"/.exec(html('글'))?.[1];
  expect(html('글')).toContain(
    `</span></button><div class="ui-grouped-list__card" id="${id}">글</div></div>`,
  );
  expect(html(null)).toMatch(
    /<div class="ui-grouped-list__item"><button type="button" class="ui-grouped-list__row" aria-expanded="false"><span/,
  );
  expect(html(null)).not.toMatch(/__card|aria-controls|data-has-card/);
  expect(one([{ id: 'a', title: '배치도' }])).not.toMatch(/__item|data-has-(?:check|date|card)/);
});

test('a date stands at the end of the row, before its action and its mark', () => {
  expect(
    one([{ id: 'a', title: '배치도', value: '4', date: '12.18', action: <i />, trailing: <b /> }], {
      row: 'plain',
    }),
  ).toContain(
    '4</span><span class="ui-grouped-list__date">12.18</span><span class="ui-grouped-list__action"><i></i></span><span class="ui-grouped-list__trailing">',
  );
  expect(one([{ id: 'a', title: '배치도', date: '' }])).not.toMatch(/__date|data-has-date/);
});

/** One group of these rows, as the list draws it. */
const drawn = (rows: GroupedListRow[], p: Partial<GroupedListProps> = {}) =>
  renderToStaticMarkup(<GroupedList groups={[{ id: 'g', title: '오늘', rows }]} {...p} />);

test('the button of a pressed row stands beside the row, after its words and its mark, before its card', () => {
  const html = drawn([
    {
      id: 'a',
      title: '배치도',
      trailing: attached,
      action: more('배치도'),
      card,
      check: { label: '배치도 완료' },
    },
    { id: 'b', title: '정면도' },
  ]);
  expect(html).toContain('data-has-action="true"');
  expect(html).not.toMatch(/<button[^>]*>(?:(?!<\/button>).)*<button/);
  expect(html).toMatch(
    /__check".*__trailing">.*<\/span><\/button><span class="ui-grouped-list__action"><button.*<\/span><div class="ui-grouped-list__card"/,
  );
  // the row without one has nothing beside it; it is wrapped too, and so stays the same element when its button comes
  expect(html).toContain(
    '<div class="ui-grouped-list__item"><button type="button" class="ui-grouped-list__row"><span class="ui-grouped-list__title">정면도</span></button></div>',
  );
  expect(drawn([{ id: 'b', title: '정면도' }])).not.toContain('__item');
});

test('an action that is not there draws no place for one', () => {
  const rows = (action?: false | '') => [{ id: 'a', title: '배치도', value: '4', action }];
  for (const none of [false, ''] as const) {
    expect(drawn(rows(none), { row: 'plain' })).toBe(drawn(rows(), { row: 'plain' }));
    const html = drawn(rows(none));
    expect(html).not.toMatch(/__action|data-has-action/);
    expect(html).toContain('__item'); // one may come
  }
});

test('a row for a new window is a link that says so, and a row that is only read is no button', () => {
  const away = '<span class="ui-vh"> 새 창에서 열림</span></';
  const row = { id: 'a', title: '배치도', href: '#a', newWindow: true };
  const link = 'href="#a" target="_blank" rel="noopener"';
  expect(drawn([row])).toContain(
    `<a class="ui-grouped-list__row" ${link}><span class="ui-grouped-list__title">배치도${away}span>`,
  );
  expect(drawn([row], { row: 'plain' })).toContain(
    `<a class="ui-grouped-list__title" ${link}>배치도${away}a>`,
  );
  // without a place to go to there is nothing to open
  expect(drawn([{ id: 'a', title: '배치도', newWindow: true }])).not.toContain('새 창');
  const read = drawn([{ id: 'a', title: '배치도', plain: true, action: more('배치도') }]);
  expect(read).toContain(
    '<div class="ui-grouped-list__item"><div class="ui-grouped-list__row"><span class="ui-grouped-list__title">배치도</span></div><span class="ui-grouped-list__action">',
  );
});

test('the headings have the level asked for, and a count may stand beside the title', () => {
  expect(drawn([], { headingLevel: 2 })).toMatch(/<h2><button.*<\/button><\/h2>/);
  expect(drawn([], { count: 'beside' })).toMatch(/data-count="beside".*__count/);
});

test('files are taken by the whole row, with what stands beside it', () => {
  const row = { id: 'a', title: '배치도', drop: true };
  const onFiles = () => {};
  expect(drawn([row], { onFiles })).toContain(
    '<button type="button" class="ui-grouped-list__row" data-drop="true">',
  );
  const html = drawn(
    [
      { ...row, action: more('배치도') },
      { id: 'c', title: '종단면도' },
    ],
    { onFiles },
  );
  expect(html).toContain('<div class="ui-grouped-list__item" data-drop="true"><button');
  expect(html.match(/data-drop=/g)).toHaveLength(1);
  // nobody asks for them
  expect(drawn([row])).not.toMatch(/data-drop|data-has-drop/);
});
