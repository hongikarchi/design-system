import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { matchRegistry, normalizeMarkup, registryVariants } from '../../lib/catalog/markup';
import { uiIcon } from '../../lib/ui/react';
import { DueDate } from '../due-date/DueDate';
import { Tag } from '../tag/Tag';
import { TaskCard, type TaskCardProps } from './TaskCard';

const FIELDS: Record<string, string> = { '1': '설계', '2': '구조', '5': '시공' };
const sample = ({ category = 'none' }: Record<string, any>) => (
  <TaskCard
    category={category === 'none' ? undefined : category}
    tag={
      category === 'none' ? undefined : <Tag category={category}>{FIELDS[category] ?? '설계'}</Tag>
    }
    number="#42"
    comments={3}
    next="옮길 자리 두 곳 가운데 고르기"
    nextIcon={uiIcon('user')}
    nextBy="담당"
    done={2}
    total={4}
    due={<DueDate date="2026-12-29" today="2026-12-10" dates="numbers" align="end" />}
  >
    계단실 방화문 위치를 소방 의견에 맞춰 옮기기
  </TaskCard>
);

test('the root matches the registry for the defaults and every single-prop variant', () => {
  expect(matchRegistry('task-card', sample)).toEqual([]);
});

test('every variant is the registry markup', () => {
  for (const v of registryVariants('task-card'))
    expect(normalizeMarkup(renderToStaticMarkup(sample(v.changed)))).toBe(normalizeMarkup(v.html));
});

test('what a task does not have is not drawn, and nothing in it can be pressed', () => {
  const html = (p: TaskCardProps) => renderToStaticMarkup(<TaskCard {...p}>제목</TaskCard>);
  expect(html({})).toBe(
    '<span class="ui-task-card"><span class="ui-task-card__title">제목</span></span>',
  );
  expect(html({ number: '#1' })).not.toMatch(/comments|next|foot/);
  expect(html({ total: 3 })).not.toContain('data-done');
  expect(html({ total: 3, done: 1, number: '#1', comments: 1 })).not.toMatch(/<(button|a)[\s>]/);
});
