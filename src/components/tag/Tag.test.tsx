import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { matchRegistry } from '../../lib/catalog/markup';
import { Tag } from './Tag';

test('the root matches the registry for the defaults and every single-prop variant', () => {
  expect(matchRegistry('tag', (p) => <Tag {...p}>완료</Tag>)).toEqual([]);
});

test('a state tone carries its sign before the label; neutral has none', () => {
  expect(renderToStaticMarkup(<Tag tone="warn">보류</Tag>)).toMatch(
    /<svg class="ui-icon"[^]*<\/svg>보류/,
  );
  expect(renderToStaticMarkup(<Tag>진행 중</Tag>)).not.toContain('ui-icon');
});
