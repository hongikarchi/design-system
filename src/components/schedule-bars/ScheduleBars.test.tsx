import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { matchRegistry, normalizeMarkup, registryVariants } from '../../lib/catalog/markup';
import { uiIcon } from '../../lib/ui/react';
import { DueDate } from '../due-date/DueDate';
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
const sample = ({ events, passed }: Record<string, any>) => (
  <ScheduleBars
    today="2026-12-10"
    heading={
      <>
        <b>일정</b>
        <small>기한이 있는 일 4건</small>
      </>
    }
    rows={rows.map((r, i) => (passed === 'true' && i === 0 ? { ...r, end: '2026-12-08' } : r))}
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

test('given the same soon, a day is red in the bars when it is red as a due date', () => {
  for (let d = 0; d < 26; d++) {
    const soon = d % 2 ? 1 : 3;
    const date = `2026-12-${String(8 + (d >> 1)).padStart(2, '0')}`;
    const bars = renderToStaticMarkup(
      <ScheduleBars
        today="2026-12-10"
        soon={soon}
        rows={[{ id: 'a', title: '도면', start: '2026-12-01', end: date }]}
      />,
    );
    const due = renderToStaticMarkup(
      <DueDate date={date} today="2026-12-10" soon={soon} dates="numbers" />,
    );
    expect(bars.includes('data-near'), date).toBe(!due.includes('data-when="later"'));
  }
});

test('the row of the events has a name that fits any screen', () => {
  const html = renderToStaticMarkup(
    <ScheduleBars today="2026-12-10" rows={[]} events={[{ date: '2026-12-12', label: '심의' }]} />,
  );
  expect(html).toContain('<span class="ui-schedule-bars__title">일정</span>');
});

test('a date that is over has a sign and a word, one that is near has neither', () => {
  const end = (day: string) =>
    /<time[^]*<\/time>/.exec(
      renderToStaticMarkup(
        <ScheduleBars
          today="2026-12-10"
          rows={[{ id: 'a', title: '도면', start: '2026-12-01', end: day }]}
        />,
      ),
    )![0];
  expect(end('2026-12-09')).toMatch(/<svg[^]*2026\.12\.09<span class="ui-vh"> 지남<\/span>/);
  expect(end('2026-12-10')).not.toMatch(/<svg|지남/);
});

test('a name with no room beside its dot is still in the page and in its title', () => {
  const html = renderToStaticMarkup(
    <ScheduleBars
      today="2026-12-10"
      rows={[]}
      events={[
        { date: '2026-12-08', label: '중간 제출' },
        { date: '2026-12-09', label: '모형 반입' },
        { date: '2026-12-10', label: '심의' },
      ]}
    />,
  );
  expect(html).toMatch(
    /data-words="none"[^>]*title="모형 반입 2026\.12\.09"><span[^>]*>모형 반입</,
  );
});

test("a row's link or button takes a name of its own, and has none unless it is given", () => {
  const one = { id: 'a', title: '도면', start: '2026-12-01', end: '2026-12-12' };
  const html = (p: Partial<ScheduleRow>, onOpen?: () => void) =>
    renderToStaticMarkup(
      <ScheduleBars today="2026-12-10" rows={[{ ...one, ...p }]} onOpen={onOpen} />,
    );
  const label = '도면, 2026.12.12까지, 검토 중';
  expect(html({ label, href: '/a' })).toContain(`aria-label="${label}"`);
  expect(html({ label }, () => {})).toContain(`aria-label="${label}"`);
  expect(html({ label })).not.toContain('aria-label');
  expect(html({ href: '/a' }) + html({}, () => {})).not.toContain('aria-label');
});
