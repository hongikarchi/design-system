import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { matchRegistry } from '../../lib/catalog/markup';
import {
  SplitAlone,
  SplitPane,
  SplitView,
  type SplitPaneProps,
  type SplitViewProps,
} from './SplitView';

test('the root matches the registry for the defaults and every single-prop variant', () => {
  // the registry draws a small specimen of it (data-static), and gives its part the divider (data-ui); sheet says
  // something on the recessed ground only, and the registry draws its sample on that
  expect(
    matchRegistry(
      'split-view',
      (p) => <SplitView ground={p.sheet ? 'recessed' : undefined} {...p} />,
      { ignoreData: ['static', 'ui'] },
    ),
  ).toEqual([]);
});

const panes = {
  start: (
    <SplitPane side="start" aria-label="목록" head={<b>목록</b>} foot="발">
      줄
    </SplitPane>
  ),
  end: (
    <SplitPane side="end" aria-label="내용">
      글
    </SplitPane>
  ),
};

test('a bar is drawn only with something in it; a pane keeps its head and foot around what scrolls', () => {
  expect(renderToStaticMarkup(<SplitView {...panes} />)).not.toContain('ui-split-view__bar');
  const html = renderToStaticMarkup(
    <SplitView heading="도면" headingLevel={1} actions="단추" {...panes} />,
  );
  expect(html).toContain(
    '<header class="ui-split-view__bar"><h1 class="ui-split-view__heading">도면</h1><div class="ui-split-view__actions">단추</div></header>',
  );
  expect(html).toContain(
    '<section class="ui-split-view__pane" data-side="start" aria-label="목록"><header class="ui-split-view__head"><b>목록</b></header><div class="ui-split-view__body">줄</div><footer class="ui-split-view__foot">발</footer></section>',
  );
});

test('the grey ground and the pane that is the sheet are written on the root only when asked for', () => {
  const root = (p: SplitViewProps) =>
    /^<div[^>]*>/.exec(renderToStaticMarkup(<SplitView {...p} />))![0];
  expect(root({ sheet: 'start' })).not.toMatch(/data-ground|data-sheet/);
  // asked for, the page is written too: a look that draws panels by itself leaves such a view alone
  expect(root({ ground: 'page', sheet: 'start' })).toContain(' data-ground="page" style=');
  expect(root({ ground: 'recessed' })).toContain(' data-ground="recessed" style=');
  expect(root({ ground: 'recessed', sheet: 'end' })).not.toContain('data-sheet');
  for (const sheet of ['start', 'none'] as const)
    expect(root({ ground: 'recessed', sheet })).toContain(
      ` data-ground="recessed" data-sheet="${sheet}"`,
    );
  // the panels are told by the ground alone: neither pane is a sheet there
  expect(root({ ground: 'panels', sheet: 'start' })).toContain(' data-ground="panels" style=');
});

test('the divider says its width and limits, and is not there for two equal panes', () => {
  const html = renderToStaticMarkup(
    <SplitView resizable="true" narrow="end" width={640} least={480} most={800} {...panes} />,
  );
  expect(html).toContain(
    'role="separator" tabindex="0" aria-orientation="vertical" aria-label="두 칸의 너비" aria-valuemin="480" aria-valuemax="800" aria-valuenow="640"',
  );
  expect(html).toContain('--_width:640px;--_least:480px;--_other:384px');
  expect(
    renderToStaticMarkup(<SplitView resizable="true" narrow="none" {...panes} />),
  ).not.toContain('separator');
});

test('one pane is the same bar over the start pane alone, with nothing to move', () => {
  const html = renderToStaticMarkup(
    <SplitView
      panes="one"
      resizable="true"
      leading="표시"
      heading="도면"
      tabs="탭"
      actions="단추"
      {...panes}
    />,
  );
  expect(html).toContain('data-panes="one"');
  expect(html).toContain(
    '<header class="ui-split-view__bar"><div class="ui-split-view__leading">표시</div><h2 class="ui-split-view__heading">도면</h2><div class="ui-split-view__tabs">탭</div><div class="ui-split-view__actions">단추</div></header><section class="ui-split-view__pane" data-side="start"',
  );
  expect(html).not.toContain('data-side="end"');
  expect(html).not.toContain('separator');
});

test('the menu of a pane is last in its head, which it needs no name for, and an empty slot draws nothing', () => {
  const pane = (p: Partial<SplitPaneProps>) =>
    renderToStaticMarkup(
      <SplitPane side="end" {...p}>
        글
      </SplitPane>,
    );
  expect(pane({ head: <b>1층 평면도</b>, menu: '메뉴' })).toContain(
    '<header class="ui-split-view__head"><b>1층 평면도</b><div class="ui-split-view__menu">메뉴</div></header>',
  );
  expect(pane({ menu: '메뉴' })).toContain(
    '<header class="ui-split-view__head"><div class="ui-split-view__menu">메뉴</div></header>',
  );
  for (const none of [false, '']) expect(pane({ menu: none })).not.toContain('ui-split-view__head');
  expect(renderToStaticMarkup(<SplitView leading="" {...panes} />)).not.toContain(
    'ui-split-view__bar',
  );
});

test('the notices stand between the bar and the panes, and an empty slot draws nothing', () => {
  const view = (p: SplitViewProps) => renderToStaticMarkup(<SplitView {...panes} {...p} />);
  expect(view({ heading: '도면', banner: '알림' })).toContain(
    '</header><div class="ui-split-view__banner">알림</div><section class="ui-split-view__pane" data-side="start"',
  );
  for (const none of [undefined, false, ''])
    expect(view({ banner: none })).not.toContain('ui-split-view__banner');
});

test('form="place" takes two fifths of its place, with least widths of its own', () => {
  const html = renderToStaticMarkup(
    <SplitView form="place" leading={<SplitAlone>뒤로</SplitAlone>} {...panes} />,
  );
  expect(html).toContain('--_width:min(40%, 480px);--_least:300px;--_other:372px');
  expect(html).toContain(
    '<div class="ui-split-view__leading"><div class="ui-split-view__alone">뒤로</div></div>',
  );
});
