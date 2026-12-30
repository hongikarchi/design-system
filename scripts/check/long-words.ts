// Long words, low windows and unseen words: what a part does when its place is too small for what stands in it. Measured
// at 360, 768 and 1024 under a finger and at 1024 with a mouse; the names of a comment in a window 390 high.
//   tab-bar: a count covers no icon, in the row and in both rails, and stays in the bar (#703)
//   inline-error: a word without spaces breaks in its place (#704); its button is a finger high (#711)
//   markdown-view: a table with many columns keeps its words whole and scrolls by itself (#705)
//   link in a list's title: a long name ends in an ellipsis with its arrow after it (#706); under a finger it is a
//     finger high, and takes no press of the row beside it (#711)
//   key-value-list: a name in a due date breaks in its cell; a date beside a long name is not squeezed (#707)
//   back-navigation: a long name ends in an ellipsis, a short one stays whole beside a long title (#708)
//   comment-box: the list of names is as high as the room there is, as a component and in a plain page (#709)
//   list, key-value-list, error-state at 320 and 390 under a finger, in both looks: a long title takes two lines with one
//     line of facts under it, an icon stands on the first line of its name, 다시 시도 stands at the end of the one line
//     and is a finger high (#743, #744)
//   box, kanban-board, list, dependency-map: words only a screen reader gets do not make the page longer (#710)
//
// node scripts/check/long-words.ts        (about 15 s)
import type { Page } from 'playwright-core';
import { launch } from './edge.ts';
import { bundled } from './bundled.ts';
import { checks, settled } from './wait.ts';

const app = `
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import './src/tokens/tokens.css';
import { BackNavigation } from './src/components/back-navigation/BackNavigation';
import { Box } from './src/components/box/Box';
import { Button } from './src/components/button/Button';
import { CompletionMeter } from './src/components/completion-meter/CompletionMeter';
import { ErrorState } from './src/components/error-state/ErrorState';
import { uiIcon } from './src/lib/ui/react';
import { CommentBox } from './src/components/comment-box/CommentBox';
import { DependencyMap } from './src/components/dependency-map/DependencyMap';
import { DueDate } from './src/components/due-date/DueDate';
import { InlineError } from './src/components/inline-error/InlineError';
import { KanbanBoard } from './src/components/kanban-board/KanbanBoard';
import { KeyValueList } from './src/components/key-value-list/KeyValueList';
import { Link } from './src/components/link/Link';
import { List, ListItem } from './src/components/list/List';
import { MarkdownView } from './src/components/markdown-view/MarkdownView';
import { StickyHeader } from './src/components/sticky-header/StickyHeader';
import { TabBar } from './src/components/tab-bar/TabBar';
import { wireCommentBox } from './src/lib/ui/behaviours/content/comment-box';

const file = 'a'.repeat(76) + '.pdf';
const name = '구조 검토 회신을 기다리는 실시설계 변경 협의 '.repeat(8);
const vh = <span className="ui-vh">듣는 말</span>;
const many = (n, one) => Array.from({ length: n }, (_, i) => one(i));
const tabs = (n) => ['home', 'list', 'bell', 'settings', 'search'].slice(0, n)
  .map((icon, i) => ({ id: icon, icon, label: '메뉴', badge: [120, 4, 12, 0, 120][i] || undefined }));
const row = (cells, tag) => '<tr>' + cells.map((c) => '<' + tag + '>' + c + '</' + tag + '>').join('') + '</tr>';
const table = '<table><thead>' + row(['자료이름', '담당회사', '현재상태', '받은날짜', '비고사항'], 'th') + '</thead><tbody>'
  + row(['구조계산서최종본', '구조설계사무소', '확인을기다리는중', '2026.12.30', '다음주까지회신요청'], 'td') + '</tbody></table>';
const lanes = [{ id: 'a', title: '할 일', cards: many(12, (i) => ({ id: 'c' + i, title: '카드 ' + i })), foot: <div>{vh}</div> }];
const names = many(12, (i) => ({ name: '사람 ' + (i + 1) }));
const scroller = { height: 120, overflow: 'auto' };
const scenes = {
  tabs: () => <>{[4, 5].map((n) => <div key={n}><TabBar items={tabs(n)} badge="true" /><TabBar labels="false" items={tabs(n)} badge="true" /></div>)}
    <div style={{ display: 'flex', gap: 40, height: 300 }}><TabBar side="left" items={tabs(5)} badge="true" /><TabBar side="left" labels="true" items={tabs(5)} badge="true" /></div></>,
  errors: () => <div style={{ width: 300 }}><InlineError>{file}</InlineError><InlineError action="다시 시도">{file}</InlineError>
    <InlineError action="다시 시도">올리지 못했습니다</InlineError></div>,
  table: () => <MarkdownView density="compact" style={{ width: 262 }} html={table} />,
  links: () => <List row="plain"><ListItem><Link type="external" href="#a">{name}</Link></ListItem><ListItem><Link type="external" href="#b">도면</Link></ListItem>
    <ListItem><Link href="#c">도면</Link></ListItem><ListItem><Link href="#d">{name}</Link></ListItem></List>,
  facts: () => <>{['1', '2'].map((columns) => <KeyValueList key={columns} columns={columns} items={[{ label: '앞 업무', value: <DueDate date="2026-12-30">{name}2026.12.30</DueDate> }]} />)}
    <KeyValueList layout="strip" items={[{ label: '앞 업무', value: <><span>{name}</span><time>2026.12.30</time></> }, { label: '뒤 업무', value: <DueDate date="2026-12-30">{name}2026.12.30</DueDate> }]} /></>,
  back: () => <><BackNavigation type="arrow-label">{name}</BackNavigation>
    <div style={{ display: 'flex' }}><BackNavigation type="arrow-label">{name}</BackNavigation><Button>저장</Button></div>
    <StickyHeader><BackNavigation type="arrow-label">{name}</BackNavigation></StickyHeader>
    <div style={{ display: 'flex' }}><BackNavigation type="arrow-label">도면 목록</BackNavigation><p>{name}</p></div></>,
  names: ({ from }) => <div style={{ position: 'absolute', top: from, width: 300 }}><CommentBox names={names} noMatch="맞는 사람이 없습니다" onCancel={() => {}} /></div>,
  plain: ({ from }) => <div style={{ position: 'absolute', top: from, width: 300 }} ref={(at) => { const el = at?.firstElementChild; if (el) wireCommentBox(el, { names }); }}>
    <CommentBox /></div>,
  titles: () => <>{['regular', 'compact'].map((density) => <div key={density}>
    <List lines="two" titleLines="two" density={density}><ListItem meta="2026.12.30">짧은 제목</ListItem>
      <ListItem meta={<>2026.12.30 · 설계팀 · <CompletionMeter done={3} total={5} aria-label="끝난 단계" /></>}>{name}</ListItem><ListItem meta="2026.12.30">{file}</ListItem></List>
    <List titleLines="two" density={density}><ListItem>{name}</ListItem><ListItem>짧은 제목</ListItem></List></div>)}
    <List lines="two"><ListItem meta="2026.12.30">{name}</ListItem></List></>,
  signs: () => <>{['rows', 'strip'].map((layout) => <KeyValueList key={layout} layout={layout} items={[{ icon: uiIcon('calendar'), label: '날짜', value: '2026.12.30' },
    { icon: uiIcon('user'), label: '구조 검토를 맡아 회신할 사람', value: name }, { icon: uiIcon('pin'), label: file, value: file }]} />)}</>,
  failed: () => <>{['도면을 열지 못했습니다', name, file].map((words) => <ErrorState key={words} layout="line" action={<Button variant="ghost" size="s">다시 시도</Button>}>{words}</ErrorState>)}</>,
  'a box that scrolls': () => <Box content="text" style={scroller}>{many(30, (i) => <p key={i}>줄 {i}{vh}</p>)}</Box>,
  'a box in what scrolls': () => <div style={scroller}><Box content="text">{many(30, (i) => <p key={i}>줄 {i}{vh}</p>)}</Box></div>,
  'a lane that scrolls': () => <><style>{'.ui-kanban-board__lane { height: 120px; overflow: auto }'}</style><KanbanBoard lanes={lanes} /></>,
  'a list that scrolls': () => <List style={scroller}>{many(30, (i) => <li key={i}>줄 {i}{vh}</li>)}</List>,
  'a map that scrolls': () => <DependencyMap style={scroller} nodes={many(20, (i) => ({ id: 'n' + i, title: '일 ' + i, lead: vh }))} links={[]} />,
};
let root;
window.show = (scene, p = {}) => {
  root?.unmount();
  root = createRoot(document.querySelector('main'));
  flushSync(() => root.render(scenes[scene](p)));
};
/** What is drawn in an element, words and all. */
window.ink = (el) => { const all = document.createRange(); all.selectNodeContents(el); return all.getBoundingClientRect(); };
window.inside = (sel) => [...document.querySelectorAll(sel)].map((el) => ink(el).right - el.getBoundingClientRect().right).every((over) => over < 1);
/** How far a press reaches up and down from the middle of an element. */
window.high = (el) => {
  const { left, top, width, height } = el.getBoundingClientRect();
  const own = (y) => { const hit = document.elementFromPoint(left + Math.min(width, 20) / 2, y); return hit === el || el.contains(hit); };
  let from = top + height / 2, to = from;
  while (own(from - 1)) from--;
  while (own(to + 1)) to++;
  return to - from + 1;
};
`;
const out = await bundled(app);
const html = `<!doctype html><html lang="ko"><meta name="viewport" content="width=device-width"><style>${out('.css')}</style><body><main></main><script>${out('.js').replaceAll('</script', '<\\/script')}</script>`;
const { ok, end } = checks();
const errs: string[] = [];
const b = await launch();

const open = async (width: number, height: number, touch: boolean): Promise<Page> => {
  const ctx = await b.newContext({
    viewport: { width, height },
    hasTouch: touch,
    isMobile: touch,
    reducedMotion: 'reduce',
  });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errs.push(String(e)));
  await page.setContent(html);
  return page;
};
const show = async (page: Page, scene: string, p = {}) => {
  await page.evaluate(`show(${JSON.stringify(scene)}, ${JSON.stringify(p)})`);
  await settled(page);
};
async function sizes(width: number, touch: boolean): Promise<void> {
  const narrow = `document.documentElement.scrollWidth <= ${width}`;
  const page = await open(width, 800, touch);
  const at = `${width} ${touch ? 'finger' : 'mouse'}`;
  const holds = (js: string, what: string) => ok(() => page.evaluate(js), `${at}: ${what}`);

  await show(page, 'tabs');
  await holds(
    `[...document.querySelectorAll('.ui-tab-bar .ui-badge')].every((one) => {
      const badge = one.getBoundingClientRect(), icon = one.parentElement.querySelector('.ui-icon').getBoundingClientRect();
      const wide = Math.min(badge.right, icon.right) - badge.left, high = Math.min(badge.bottom, icon.bottom) - Math.max(badge.top, icon.top);
      return wide <= 2.7 || high <= 0.5; // an icon's drawing begins 2px in from its box
    })`,
    'tab-bar: a count covers no icon (#703)',
  );
  await holds(
    `[...document.querySelectorAll('.ui-tab-bar .ui-badge')].every((one) =>
      one.getBoundingClientRect().right <= one.closest('.ui-tab-bar').getBoundingClientRect().right)`,
    'tab-bar: a count stays in the bar (#703)',
  );
  await show(page, 'errors');
  await holds(`inside('.ui-inline-error')`, 'inline-error: a long word breaks in its place (#704)');
  if (touch)
    await holds(
      `high(document.querySelectorAll('.ui-inline-error__action')[1]) >= 43`,
      'inline-error: its button is a finger high (#711)',
    );
  await show(page, 'table');
  await holds(
    `(() => { const table = document.querySelector('table');
      return table.scrollWidth > table.clientWidth && table.getBoundingClientRect().width <= 262 &&
        [...table.querySelectorAll('td')].every((cell) => cell.offsetHeight < 32); })()`,
    'markdown-view: a wide table scrolls, its words whole (#705)',
  );
  await show(page, 'links');
  await holds(
    `(() => { const [long, short] = document.querySelectorAll('.ui-list .ui-link[data-type="external"]');
      const seen = (link) => { const arrow = link.querySelector('.ui-icon').getBoundingClientRect(); return document.elementFromPoint(arrow.x + 7, arrow.y + 7)?.closest('.ui-link') === link; };
      return seen(long) && seen(short) && getComputedStyle(long).textOverflow === 'ellipsis' && long.scrollWidth > long.clientWidth && short.scrollWidth <= short.clientWidth; })()`,
    'link in a list title: an ellipsis, then the arrow (#706)',
  );
  if (touch) {
    await holds(
      `[...document.querySelectorAll('.ui-list .ui-link')].every((link) => high(link) >= 43 && link.getBoundingClientRect().width >= 43)`,
      'link in a list title: a finger high and wide (#711)',
    );
    await holds(
      `[...document.querySelectorAll('.ui-list__row')].every((row) => row.offsetHeight <= 44)`,
      'link in a list title: the row is no higher for it (#711)',
    );
  }
  await show(page, 'facts');
  await holds(
    `inside('.ui-key-value-list .ui-due-date, .ui-key-value-list__value')`,
    'key-value-list: a name in a due date breaks in its cell (#707)',
  );
  await holds(
    `document.querySelector('time:not(.ui-due-date)').getClientRects()[0].width > 60 && document.querySelector('time:not(.ui-due-date)').offsetHeight < 30`,
    'key-value-list: a date beside a long name stays on its line (#707)',
  );
  await holds(narrow, 'key-value-list: the page is no wider (#707)');
  await show(page, 'back');
  await holds(narrow, 'back-navigation: a long name keeps to its place (#708)');
  await holds(
    `[...document.querySelectorAll('.ui-back-navigation')].slice(0, 3).every((one) => { const name = one.lastElementChild;
      return getComputedStyle(name).textOverflow === 'ellipsis' && name.scrollWidth > name.clientWidth; })`,
    'back-navigation: a long name ends in an ellipsis (#708)',
  );
  await holds(
    `(() => { const name = [...document.querySelectorAll('.ui-back-navigation')].at(-1).lastElementChild; return name.scrollWidth <= name.clientWidth; })()`,
    'back-navigation: a short name stays whole beside a long title (#708)',
  );
  await page.context().close();
}

/** What a narrow screen asks for, in both looks. */
async function phone(width: number, look: string): Promise<void> {
  const page = await open(width, 800, true);
  if (look) await page.evaluate(`document.documentElement.dataset.theme = ${JSON.stringify(look)}`);
  const holds = (js: string, what: string) =>
    ok(() => page.evaluate(js), `${width} finger ${look}: ${what}`);
  const narrow = `document.documentElement.scrollWidth <= ${width}`;

  await show(page, 'titles');
  await holds(narrow, 'list: the page is no wider (#743)');
  await holds(
    `[...document.querySelectorAll('[data-title-lines] .ui-list__title')].every((one) => {
      const line = parseFloat(getComputedStyle(one).lineHeight), lines = Math.round(one.clientHeight / line);
      return lines === (one.textContent.startsWith('짧은') ? 1 : 2); })`,
    'list: a long title takes two lines, a short one its own (#743)',
  );
  await holds(
    `(() => { const one = document.querySelector('.ui-list:not([data-title-lines]) .ui-list__title');
      return one.clientHeight < 2 * parseFloat(getComputedStyle(one).fontSize) && one.scrollWidth > one.clientWidth; })()`,
    'list: not asked for, a long title stays on one line (#743)',
  );
  await holds(
    `[...document.querySelectorAll('[data-title-lines] .ui-completion-meter')].every((one) => {
      const facts = one.closest('.ui-list__meta'), { left, right } = one.getBoundingClientRect();
      return facts.clientHeight < 2 * parseFloat(getComputedStyle(facts).fontSize) && left > facts.getBoundingClientRect().left + 60 && right <= facts.getBoundingClientRect().right + 0.5; })`,
    'list: the meter stands in the one line of facts (#743)',
  );
  await show(page, 'signs');
  await holds(narrow, 'key-value-list: the page is no wider with icons (#743)');
  await holds(
    `[...document.querySelectorAll('.ui-key-value-list__key')].every((key) => {
      const icon = key.firstElementChild.getBoundingClientRect(), words = document.createRange(); words.selectNodeContents(key.lastElementChild);
      const [first, ...more] = words.getClientRects();
      return icon.right <= first.left && Math.abs(icon.top + icon.height / 2 - first.top - first.height / 2) < 2 && more.every((line) => line.left >= first.left - 0.5); })`,
    'key-value-list: an icon stands on the first line of its name (#743)',
  );
  await show(page, 'failed');
  await holds(narrow, 'error-state: the one line is no wider than its place (#744)');
  await holds(
    `[...document.querySelectorAll('.ui-error-state')].every((one) => {
      const button = one.querySelector('button'), box = button.getBoundingClientRect(), own = one.getBoundingClientRect();
      return high(button) >= 43 && Math.abs(own.right - box.right) < 1 && ink(one.querySelector('p')).right <= box.left && box.top >= own.top && box.bottom <= own.bottom; })`,
    'error-state: 다시 시도 at the end of the line, a finger high (#744)',
  );
  await page.context().close();
}

async function low(touch: boolean): Promise<void> {
  const page = await open(844, 390, touch);
  const at = `844x390 ${touch ? 'finger' : 'mouse'}`;
  for (const scene of ['names', 'plain'])
    for (const from of [20, 120, 170]) {
      for (const typed of scene === 'names' ? ['@', '@zz'] : ['@']) {
        await show(page, scene, { from });
        await page.locator('textarea').focus();
        await page.keyboard.type(typed);
        await ok(
          () =>
            page.evaluate(`(() => { const list = document.querySelector('.ui-comment-box .ui-float'), { top, bottom, height } = list.getBoundingClientRect();
              list.scrollTop = 0;
              const first = list.querySelector('.ui-opt')?.getBoundingClientRect();
              return top >= 0 && bottom <= innerHeight && height > 30 && (!first || (first.top >= top && list.scrollHeight >= 12 * first.height)); })()`),
          `${at}: comment-box (${scene}) ${from}px down, ${typed}: the list is in the window (#709)`,
        );
      }
    }
  await page.context().close();
}

async function unseen(): Promise<void> {
  const page = await open(1024, 300, false);
  for (const scene of [
    'a box that scrolls',
    'a box in what scrolls',
    'a lane that scrolls',
    'a list that scrolls',
    'a map that scrolls',
  ]) {
    await show(page, scene);
    await ok(
      () => page.evaluate('document.documentElement.scrollHeight <= innerHeight'),
      `${scene}: words for a screen reader do not make the page longer (#710)`,
    );
  }
  await page.context().close();
}

await Promise.all([sizes(360, true), sizes(768, true), low(true), unseen()]);
await Promise.all([sizes(1024, true), sizes(1024, false), low(false)]);
await Promise.all(
  [320, 390].flatMap((width) => ['', 'neobrutalism'].map((look) => phone(width, look))),
);
await b.close();
if (errs.length) console.log(`errors: ${JSON.stringify(errs)}`);
process.exit(end() && !errs.length ? 0 : 1);
