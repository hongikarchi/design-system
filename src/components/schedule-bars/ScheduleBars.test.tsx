import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { matchRegistry, normalizeMarkup, registryVariants } from '../../lib/catalog/markup';
import { uiIcon } from '../../lib/ui/react';
import { StatusTag, type StatusTagProps } from '../status-tag/StatusTag';
import { Tag, type TagProps } from '../tag/Tag';
import { ScheduleBars, type ScheduleRow } from './ScheduleBars';

const row = (
  title: string,
  start: string,
  end: string,
  [done, all]: [number, number],
  category: number,
  status: string,
): ScheduleRow => ({
  id: title,
  title,
  start,
  end,
  done: done / all,
  category: category as ScheduleRow['category'],
  lead: (
    <>
      <StatusTag look="sign" sign="pie" status={status as StatusTagProps['status']} />
      <Tag width="even" category={category as TagProps['category']}>
        {{ 1: '설계', 2: '구조', 5: '시공' }[category]}
      </Tag>
    </>
  ),
  note: `${done} / ${all}`,
});
const rows = [
  row('구조 검토 의견 반영', '2026-12-01', '2026-12-11', [2, 4], 2, 'doing'),
  row('1층 창호 도면', '2026-11-20', '2026-12-18', [5, 8], 1, 'review'),
  row('외장재 견본 고르기', '2026-12-09', '2026-12-22', [0, 5], 1, 'ask'),
  row('현장 가설 계획', '2026-12-07', '2027-01-08', [9, 14], 5, 'waiting'),
];
const sample = ({ events }: Record<string, any>) => (
  <ScheduleBars
    today="2026-12-10"
    heading={
      <>
        <b>일정</b>
        <small>기한이 있는 일 4건</small>
      </>
    }
    rows={rows}
    eventsLabel="제출"
    eventsIcon={uiIcon('flag')}
    events={events === 'true' ? [{ date: '2026-12-04', label: '기본설계' }] : []}
  />
);

test('the root matches the registry for the defaults and every single-prop variant', () => {
  expect(matchRegistry('schedule-bars', sample)).toEqual([]);
});

test('every variant is the registry markup', () => {
  for (const v of registryVariants('schedule-bars'))
    expect(normalizeMarkup(renderToStaticMarkup(sample(v.changed)))).toBe(normalizeMarkup(v.html));
});

test('a row leads somewhere, or opens, or is words alone', () => {
  const one = { id: 'a', title: '도면', start: '2026-12-01', end: '2026-12-12' };
  const html = (p: Partial<ScheduleRow>, onOpen?: () => void) =>
    renderToStaticMarkup(
      <ScheduleBars today="2026-12-10" rows={[{ ...one, ...p }]} onOpen={onOpen} />,
    );
  expect(html({ href: '/a' })).toContain('<a class="ui-schedule-bars__title" href="/a">도면</a>');
  expect(html({}, () => {})).toContain('<button type="button" class="ui-schedule-bars__title">');
  expect(html({})).toContain('<span class="ui-schedule-bars__title">도면</span>');
});

test('today, what is past and as many days ahead as asked for take the danger colour', () => {
  const html = (end: string, soon?: number) =>
    renderToStaticMarkup(
      <ScheduleBars
        today="2026-12-10"
        soon={soon}
        rows={[{ id: 'a', title: '도면', start: '2026-12-01', end }]}
      />,
    ).includes('data-near');
  expect([html('2026-12-09'), html('2026-12-11'), html('2026-12-12')]).toEqual([true, true, false]);
  expect([html('2026-12-10', 0), html('2026-12-11', 0)]).toEqual([true, false]);
});
