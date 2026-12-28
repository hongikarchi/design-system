import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { matchRegistry, normalizeMarkup, registryVariants } from '../../lib/catalog/markup';
import { StatusTag, type StatusTagProps } from '../status-tag/StatusTag';
import { Tag, type TagProps } from '../tag/Tag';
import { DependencyMap, type DependencyNode } from './DependencyMap';

const node = (id: string, title: string, category: number, status: string): DependencyNode => ({
  id,
  title,
  category: category as DependencyNode['category'],
  lead: (
    <>
      <StatusTag look="sign" sign="pie" status={status as StatusTagProps['status']} />
      <Tag category={category as TagProps['category']}>
        {{ 1: '설계', 2: '구조', 5: '시공' }[category]}
      </Tag>
    </>
  ),
});
const nodes = [
  node('a', '지반 조사 결과 받기', 2, 'waiting'),
  node('b', '평면 확정', 1, 'ask'),
  node('c', '기초 도면', 2, 'todo'),
  node('d', '창호 도면', 1, 'doing'),
  node('e', '허가 도서 묶기', 1, 'todo'),
  node('f', '견적 요청', 5, 'todo'),
];
const links = ['ac', 'bc', 'bd', 'ce', 'de', 'df'].map((l) => ({ from: l[0]!, to: l[1]! }));
const sample = ({ selected }: Record<string, any>) => (
  <DependencyMap nodes={nodes} links={links} defaultSelected={selected === 'one' ? 'd' : null} />
);
/** The registry names each thing and the ends of each line for the behaviour of a plain page; React holds them. */
const same = (html: string) =>
  normalizeMarkup(html.replace(/ data-(ui|id|from|to)="[^"]*"|<\/path>/g, ''));

test('the root matches the registry for the defaults and every single-prop variant', () => {
  expect(matchRegistry('dependency-map', sample, { ignoreData: ['ui'] })).toEqual([]);
});

test('every variant is the registry markup: places, lines, the chain of the chosen one', () => {
  for (const v of registryVariants('dependency-map'))
    expect(same(renderToStaticMarkup(sample(v.changed)))).toBe(same(v.html));
});

test('a link that closes a circle and one to a thing that is not there draw no line', () => {
  const html = renderToStaticMarkup(
    <DependencyMap
      nodes={[
        { id: 'a', title: '가' },
        { id: 'b', title: '나' },
      ]}
      links={[
        { from: 'a', to: 'b' },
        { from: 'b', to: 'a' },
        { from: 'a', to: 'ghost' },
      ]}
      word="업무"
    />,
  );
  expect(html.match(/ui-dependency-map__line"/g)).toHaveLength(1);
  expect(html).toContain('앞 업무 1건');
  expect(html).toContain('뒤 업무 1건');
});
