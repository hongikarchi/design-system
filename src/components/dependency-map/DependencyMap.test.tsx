import type { ReactElement } from 'react';
import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { matchRegistry, normalizeMarkup, registryVariants } from '../../lib/catalog/markup';
import { StatusTag, type StatusTagProps } from '../status-tag/StatusTag';
import { Tag, type TagProps } from '../tag/Tag';
import { DependencyMap, type DependencyMapProps, type DependencyNode } from './DependencyMap';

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
const sample = ({ selected, waits, circles }: Record<string, any>) => (
  <DependencyMap
    nodes={waits === 'given' ? nodes.map((n) => (n.id === 'b' ? { ...n, waits: 1 } : n)) : nodes}
    links={circles === 'true' ? [...links, { from: 'f', to: 'd' }] : links}
    circles={circles === 'true'}
    defaultSelected={selected === 'one' ? 'd' : null}
  />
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

/** The things of a map, by id: whether each can be started, and its words. */
const said = (map: ReactElement<DependencyMapProps>) =>
  Object.fromEntries(
    renderToStaticMarkup(map)
      .split('<button')
      .slice(1)
      .map((html, i) => [
        map.props.nodes[i]!.id,
        (html.includes('data-ready') ? 'ready ' : '') + html.replace(/^[^>]*>|<[^>]*>/g, ''),
      ]),
  );
const three = ['a', 'b', 'c'].map((id) => ({ id, title: id.toUpperCase() }));

test('what waits for something that is not on the map cannot be started, when the page says so', () => {
  const links = [
    { from: 'hidden', to: 'b' },
    { from: 'a', to: 'b' },
    { from: 'b', to: 'c' },
  ];
  expect(said(<DependencyMap nodes={three} links={links} />).a).toBe('ready 뒤 작업 1건A');
  const given = said(
    <DependencyMap
      nodes={three.map((n) => ({ ...n, waits: { a: 2, b: 0 }[n.id] }))}
      links={links}
    />,
  );
  expect(given).toEqual({ a: '앞 작업 2건A', b: 'ready 뒤 작업 1건B', c: '앞 작업 1건C' });
});

test('things that wait on each other say so and name each other, with `circles`', () => {
  const links = [
    { from: 'a', to: 'b' },
    { from: 'b', to: 'a' },
    { from: 'b', to: 'c' },
  ];
  const map = <DependencyMap circles word="업무" nodes={three} links={links} />;
  expect(said(map)).toEqual({
    a: '서로 기다림: B. 앞 업무 1건. A',
    b: '서로 기다림: A. 앞 업무 1건. B',
    c: '앞 업무 1건C',
  });
  expect(renderToStaticMarkup(map).match(/data-circle/g)).toHaveLength(2);
});

test('Tab has one way in: the chosen thing, or the first', () => {
  const way = (selected: string | null) =>
    renderToStaticMarkup(<DependencyMap nodes={three} links={[]} selected={selected} />)
      .split('<button')
      .slice(1)
      .map((html) => html.includes('tabindex="0"'));
  expect(way(null)).toEqual([true, false, false]);
  expect(way('b')).toEqual([false, true, false]);
  expect(way('gone')).toEqual([true, false, false]);
});
