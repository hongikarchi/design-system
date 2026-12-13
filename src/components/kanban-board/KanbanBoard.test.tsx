import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { matchRegistry, normalizeMarkup, registryVariants } from '../../lib/catalog/markup';
import { KanbanBoard, type KanbanLane } from './KanbanBoard';

const lanes: KanbanLane[] = [
  {
    id: 'todo',
    title: '할 일',
    cards: [
      { id: 'site', title: '배치 수정' },
      { id: 'model', title: '모형 사진' },
    ],
  },
  { id: 'doing', title: '하는 중', cards: [{ id: 'section', title: '단면 상세' }] },
  { id: 'done', title: '끝', cards: [{ id: 'plan', title: '1층 평면도' }] },
];
const sample = (p: Record<string, any>) => <KanbanBoard defaultLanes={lanes} {...p} />;

test('the root matches the registry for the defaults and every single-prop variant', () => {
  // data-ui="kanban" is the hook of UI.init; moving the cards is React state here (ADR-005, "Behaviour").
  expect(matchRegistry('kanban-board', sample, { ignoreData: ['ui'] })).toEqual([]);
});

test('every variant is the registry board: lanes, heads with counts, cards', () => {
  for (const v of registryVariants('kanban-board'))
    expect(normalizeMarkup(renderToStaticMarkup(sample(v.changed)))).toBe(
      normalizeMarkup(v.html.replace(' data-ui="kanban"', '')),
    );
});

test('a controlled board draws the lanes it is given', () => {
  const html = renderToStaticMarkup(
    <KanbanBoard lanes={[{ ...lanes[0]!, cards: [] }, lanes[1]!]} onMove={() => {}} />,
  );
  expect(html).toMatch(/aria-label="할 일"><h3 class="ui-kanban-board__head">할 일<span>0<\/span>/);
  expect(html).not.toContain('배치 수정');
});
