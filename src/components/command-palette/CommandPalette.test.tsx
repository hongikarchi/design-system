import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { normalizeMarkup, registryVariants, rootOf } from '../../lib/catalog/markup';
import { uiIcon } from '../../lib/ui/react';
import { StatusTag } from '../status-tag/StatusTag';
import { Tag } from '../tag/Tag';
import { CommandPalette, markedRow, type CommandGroup } from './CommandPalette';

const large: CommandGroup[] = [
  {
    label: '작업',
    items: [
      {
        id: 'a',
        label: '1층 창호 도면',
        note: '창호 상세를 도면에 옮기기',
        end: '2026.12.18',
        lead: (
          <>
            <StatusTag look="sign" sign="pie" status="doing" />
            <Tag category={1} width="even">
              설계
            </Tag>
          </>
        ),
      },
      {
        id: 'b',
        label: '창호 견적 비교',
        note: '세 곳 가운데 하나 고르기',
        end: '2026.12.22',
        lead: (
          <>
            <StatusTag look="sign" sign="pie" status="ask" />
            <Tag category={5} width="even">
              시공
            </Tag>
          </>
        ),
      },
    ],
  },
  {
    label: '자료',
    items: [{ id: 'c', label: '창호 일람표', end: 'PDF', lead: uiIcon('file-text') }],
  },
];
const variant = (size?: string) =>
  registryVariants('command-palette').find((v) => v.changed.size === size)!.html;
/** What stands in the box: the registry draws the sample as a still `div`, React as the dialog it is. Ids and what only
    points to them aside. */
const inside = (html: string) =>
  normalizeMarkup(
    html
      .replace(/^<\w+[^>]*>|<\/\w+>$/g, '')
      .replace(/ (id|aria-controls|aria-activedescendant)="[^"]*"/g, ''),
  );

test('the root is the registry’s box, as a dialog', () => {
  const root = (html: string) => {
    const { classes, data } = rootOf(html);
    // the registry's own: its hook for UI.init, its still box and what the sample shows found
    const { 'data-ui': ui, 'data-static': still, 'data-state': state, ...own } = data;
    return { classes, own };
  };
  for (const size of ['m', 'l'] as const)
    expect(root(renderToStaticMarkup(<CommandPalette size={size} groups={[]} />))).toEqual(
      root(size === 'l' ? variant('l') : registryVariants('command-palette')[0]!.html),
    );
});

test('the large size is the registry’s field and rows', () => {
  expect(
    inside(
      renderToStaticMarkup(
        <CommandPalette size="l" query="창호" placeholder="작업, 자료" groups={large} />,
      ),
    ),
  ).toBe(
    inside(variant('l'))
      .replace('aria-label="찾기"', 'aria-label="작업, 자료"')
      .replace('aria-label="찾은 것"', 'aria-label="작업, 자료"'),
  );
});

test('nothing found says so and leaves no row to take', () => {
  const html = renderToStaticMarkup(<CommandPalette query="없는 말" groups={[]} />);
  expect(html).toContain('<p class="ui-command-palette__none">찾은 것이 없습니다</p>');
  expect(html).not.toContain('aria-activedescendant');
});

test('every place the words match is marked, whatever the case', () => {
  const html = renderToStaticMarkup(
    <CommandPalette
      query="pdf"
      groups={[{ label: '자료', items: [{ id: 'a', label: 'PDF를 pdf로' }] }]}
    />,
  );
  expect(html.match(/<mark /g)).toHaveLength(2);
  expect(html).toContain('>PDF</mark>를 ');
});

test('a kind still looked for and one not to be had say so, with rows and without', () => {
  const text = (groups: CommandGroup[], size: 'm' | 'l' = 'l') => {
    const html = renderToStaticMarkup(<CommandPalette size={size} groups={groups} />);
    const list = /role="listbox".*?(?=<p class="ui-vh" role="status">)/.exec(html)![0];
    const words = (s: string) =>
      s
        .replace(/^[^<]*>|<[^>]*>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    return [words(list), words(html.slice(html.indexOf('role="status">')))];
  };
  const items = [{ id: 'a', label: '도면' }];
  expect(
    text([
      { label: '작업', items, status: 'searching' },
      { label: '메일', items: [], status: 'failed', statusText: '메일은 지금 찾을 수 없습니다' },
      { label: '자료', items: [] },
    ]),
  ).toEqual([
    '작업 도면 찾는 중 메일 메일은 지금 찾을 수 없습니다',
    '작업: 찾는 중, 메일: 메일은 지금 찾을 수 없습니다',
  ]);
  // with all in, as before: the count is back, and an empty list says that nothing was found
  expect(text([{ label: '작업', items }])).toEqual(['작업 1개 1 도면', '']);
  expect(text([{ label: '작업', items: [] }])[0]).toBe('찾은 것이 없습니다');
});

test('a kind that could not be found ends in a row to try again, only when the page hands it one', () => {
  const failed: CommandGroup = { label: '메일', items: [], status: 'failed' };
  const html = (g: CommandGroup) => renderToStaticMarkup(<CommandPalette groups={[g]} />);
  expect(html(failed)).not.toMatch(/role="option"|aria-activedescendant|다시 시도/);
  const line = /<div class="ui-opt.*?<\/div>/;
  const written = registryVariants('command-palette').find(
    (v) => v.changed.state === 'retry',
  )!.html;
  const again = html({ ...failed, onRetry: () => {} });
  const same = (x: string) =>
    normalizeMarkup(
      line
        .exec(x.slice(x.indexOf('role="group"') < 0 ? x.indexOf('>메일<') : 0))![0]
        .replace(/ (id|aria-selected|data-active)="[^"]*"/g, ''),
    );
  expect(same(again)).toBe(same(written));
  // the only row is the one Enter takes; while it is looked for again it is a line as before
  expect(again).toMatch(/aria-activedescendant="([^"]+)".*role="option" id="\1"/);
  expect(html({ ...failed, status: 'searching', onRetry: () => {} })).not.toContain(
    'role="option"',
  );
});

test('the mark is on what was found, not on a row to try again; and on nothing while that is looked for', () => {
  const mail = { label: '메일', items: [{ id: 'm', label: '답장' }] };
  const work = { label: '작업', items: [{ id: 'a', label: '도면' }] };
  const row = (g: CommandGroup) => ({ key: `item ${g.items[0]!.id}`, group: g, item: g.items[0] });
  const lost: CommandGroup = { ...mail, items: [], status: 'failed', onRetry: () => {} };
  const again = { key: 'retry 메일', group: lost };
  const at = { n: 0, key: 'retry 메일', retry: '메일' };
  expect(markedRow([again, row(work)], [lost, work])).toBe(1);
  expect(markedRow([again], [lost])).toBe(0);
  expect(markedRow([again, row(work)], [lost, work], at)).toBe(0);
  expect(markedRow([row(work)], [{ ...lost, status: 'searching' }, work], at)).toBe(-1);
  expect(markedRow([row(work), row(mail)], [work, mail], at)).toBe(1);
  expect(markedRow([row(work)], [work], at)).toBe(0);
});
