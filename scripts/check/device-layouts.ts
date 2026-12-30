// How five kinds of screen are laid out on a phone, a tablet upright, a tablet lying and a PC: as the parts do it now
// (the upper row) and as docs/screens.md, "On which device", proposes it (the lower row). Pictures for a person to
// choose by (issue #678); it checks nothing but that no screen runs over its side and no script fails. What is new is
// reached here with the forms the parts have and the few rules in NEW, not by a change of a part.
//
// node scripts/check/device-layouts.ts [screen ...] [--each]        (about 30 s)
// Writes .shots/678-<screen>.png, and with --each every device's own picture into .shots/678/.
import fs from 'node:fs';
import path from 'node:path';
import type { Browser, Page } from 'playwright';
import { ROOT, launch } from './edge.ts';
import { bundled } from './bundled.ts';
import { settled } from './wait.ts';

const OUT = path.join(ROOT, '.shots');
const DEVICES = [
  { name: '휴대폰', width: 390, height: 844, touch: true },
  { name: '휴대폰, 하나를 연 뒤', width: 390, height: 844, touch: true, open: true },
  { name: '아이패드 세로', width: 820, height: 1180, touch: true },
  { name: '아이패드 가로', width: 1180, height: 820, touch: true },
  { name: 'PC', width: 1440, height: 900, touch: false },
];
/** Only a list opens a thing on a page of its own. */
const devicesOf = (name: string) =>
  DEVICES.filter((d) => !d.open || SCREENS[name]!.screen === 'list');
const SCREENS: Record<string, { title: string; screen: string; theme?: string }> = {
  list: { title: '목록과 상세', screen: 'list' },
  figures: { title: '숫자와 차트', screen: 'figures' },
  form: { title: '입력 화면', screen: 'form' },
  calendar: { title: '월 달력', screen: 'calendar' },
  board: { title: '보드', screen: 'board' },
  'list-neobrutalism': {
    title: '목록과 상세 (검은 테두리 모양)',
    screen: 'list',
    theme: 'neobrutalism',
  },
};

/** What the parts would do by themselves once the proposal is built. */
const NEW = `
/* a grid of panels: it measures its own place, not the window. The lead first, what is due beside or under the figures */
.new .panels { container-type: inline-size; }
.new .panels > div { grid-template: 'lead' 'side' 'soon' / minmax(0, 1fr); }
@container (width >= 40rem) {
  .new .panels > div { grid-template: 'lead lead' auto 'side soon' auto / minmax(0, 1fr) minmax(0, 1fr); }
}
@container (width >= 60rem) {
  .new .panels > div { grid-template: 'lead side' auto 'soon side' 1fr / minmax(0, 2fr) minmax(0, 1fr); }
}
/* a form: lines no wider than are read, short fields in pairs, the sections' names beside them where there is room */
.new .form { container-type: inline-size; width: 100%; max-width: 35rem; }
.new[data-wide] .form { max-width: 48rem; }
@container (width >= 30rem) { .new .form .pair { grid-template-columns: 1fr 1fr; } }
@container (width >= 48rem) {
  .new .form section { display: grid; grid-template-columns: 11rem minmax(0, 1fr); column-gap: 2rem; }
}
/* a month takes the height that is left */
@container (width >= 35rem) { .new .ui-month-view:not([data-form='narrow']) .ui-month-view__day { min-height: var(--cell); } }
.new[data-width='820'] { --cell: 9rem; }
.new[data-width='1180'] { --cell: 8rem; }
.new[data-width='1440'] { --cell: 9rem; }
/* a board: no lane narrower than its cards can be read; where they do not fit the row scrolls to the window's edge */
@container (32rem <= width < 60rem) {
  .new .ui-kanban-board__lanes { overflow-x: auto; margin-inline-end: calc(-1 * var(--space-5)); padding-inline-end: var(--space-5); }
  .new .ui-kanban-board__lanes > .ui-kanban-board__lane { flex: 0 0 17.5rem; }
}
/* on a phone the tabs over the board name its lanes */
@container (width < 32rem) {
  .new .ui-kanban-board__lanes > .ui-kanban-board__lane { flex-basis: 100%; }
  .new .ui-kanban-board__head { display: none; }
}
/* the rail lies on the window's edge on every ground, and the panels stand as far from the edges as from each other */
.new .ui-app-frame[data-ground='panels'][data-rail='true'] { padding: 0; }
.new .ui-app-frame[data-ground='panels'][data-rail='true'] > .ui-app-frame__rail { margin: 0; }
.new .ui-app-frame[data-ground='panels'][data-rail='true'] > .ui-app-frame__screen { margin: 0; padding: 0; }
.new[data-width='820'] .ui-split-view[data-ground='panels'],
.new[data-width='1180'] .ui-app-frame[data-ground='panels'] > .ui-app-frame__screen > .ui-split-view[data-ground='panels'] {
  padding: 0 1.125rem 1.125rem;
}
`;

/** What a product writes itself today, since no part does it. */
const OWN = `
.panels > div { display: grid; gap: 1rem; align-items: start; }
.panels .column { display: grid; gap: 1rem; }
.panels > div > :nth-child(1) { grid-area: lead; }
.panels > div > :nth-child(2) { grid-area: side; }
.panels > div > :nth-child(3) { grid-area: soon; }
.panels > div { grid-template: 'lead' 'side' 'soon' / minmax(0, 1fr); }
@media (width >= 64rem) { .panels > div { grid-template: 'lead side' auto 'soon side' 1fr / minmax(0, 2fr) minmax(0, 1fr); } }
.form { display: grid; gap: 2rem; }
.form h2 { margin-bottom: .75rem; font-size: var(--type-title); font-weight: var(--weight-title); }
.form .fields, .form .pair { display: grid; gap: 1rem; align-items: start; }
.answers { display: flex; justify-content: flex-end; gap: .5rem; }
.wide .ui-detail-panel__actions > *, .answers.wide > * { flex: 1; min-height: 2.75rem; }
.words { max-width: 38rem; line-height: 1.6; }
.figure { margin-bottom: .75rem; font-size: 1.75rem; font-weight: var(--weight-title); }
.figure small { margin-left: .5rem; font-size: var(--type-label); font-weight: 400; color: var(--color-ink-3); }
/* a list's words stand under the title over it */
.day + .ui-list { width: auto; margin-inline: calc(-1 * var(--space-3)); }
.day { font-size: var(--type-title); font-weight: var(--weight-title); }
`;

const SHEET = `
.sheet { box-sizing: border-box; width: max-content; min-width: 100vw; padding: 56px; background: #e9e9ec; color: #18181b; }
.sheet h1 { font-size: 56px; }
.sheet h2 { margin: 48px 0 20px; font-size: 44px; }
.sheet .row { display: flex; gap: 48px; align-items: flex-start; }
.sheet figcaption { margin-bottom: 14px; font-size: 30px; }
.sheet img { display: block; max-width: none; border: 2px solid #a1a1aa; border-radius: 16px; }
`;

const app = `
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import './src/tokens/tokens.css';
import { AppFrame } from './src/components/app-frame/AppFrame';
import { Avatar } from './src/components/avatar/Avatar';
import { Box } from './src/components/box/Box';
import { Button } from './src/components/button/Button';
import { BackNavigation } from './src/components/back-navigation/BackNavigation';
import { Checklist } from './src/components/checklist/Checklist';
import { ColumnChart } from './src/components/column-chart/ColumnChart';
import { CommentBox } from './src/components/comment-box/CommentBox';
import { CommentItem } from './src/components/comment-item/CommentItem';
import { DateField } from './src/components/date-field/DateField';
import { DetailPanel, DetailPanelSection } from './src/components/detail-panel/DetailPanel';
import { DueDate } from './src/components/due-date/DueDate';
import { Icon } from './src/components/icon/Icon';
import { KanbanBoard } from './src/components/kanban-board/KanbanBoard';
import { KeyValueList } from './src/components/key-value-list/KeyValueList';
import { List, ListItem } from './src/components/list/List';
import { MonthView } from './src/components/month-view/MonthView';
import { PageHeader } from './src/components/page-header/PageHeader';
import { Person } from './src/components/person/Person';
import { RankBars } from './src/components/rank-bars/RankBars';
import { Select } from './src/components/select/Select';
import { SideNav, SideNavGroup, SideNavItem } from './src/components/side-nav/SideNav';
import { SplitBar } from './src/components/split-bar/SplitBar';
import { SplitPane, SplitView } from './src/components/split-view/SplitView';
import { StatusTag } from './src/components/status-tag/StatusTag';
import { TabBar } from './src/components/tab-bar/TabBar';
import { TaskCard } from './src/components/task-card/TaskCard';
import { TextArea } from './src/components/text-area/TextArea';
import { TextField } from './src/components/text-field/TextField';
import { TopTabs } from './src/components/top-tabs/TopTabs';

const today = '2026-12-29';
const due = (date) => <DueDate date={date} today={today} dates="numbers" />;
const tasks = [
  ['1층 평면도 고치기', '모퉁이 책방', '한지우', '2026-12-30', 'doing'],
  ['창호 치수 확인', '언덕 어린이집', '오민재', '2026-12-30', 'ask'],
  ['계단 난간 상세', '모퉁이 책방', '서유나', '2026-12-31', 'doing'],
  ['구조 검토 의견 반영', '강가 작업실', '문가온', '2027-01-04', 'review'],
  ['외벽 벽돌 견본 고르기', '언덕 어린이집', '한지우', '2027-01-05', 'waiting'],
  ['지붕 방수 상세', '강가 작업실', '오민재', '2027-01-06', 'todo'],
  ['화장실 타일 나누기', '모퉁이 책방', '서유나', '2027-01-07', 'todo'],
  ['조경 배치도', '언덕 어린이집', '문가온', '2027-01-08', 'doing'],
  ['인허가 서류 모으기', '강가 작업실', '한지우', '2027-01-11', 'review'],
  ['주방 설비 위치 협의', '모퉁이 책방', '오민재', '2027-01-12', 'waiting'],
  ['모형 재료 주문', '언덕 어린이집', '서유나', '2027-01-13', 'todo'],
  ['단열 두께 계산', '강가 작업실', '문가온', '2027-01-14', 'todo'],
  ['조명 배치도', '모퉁이 책방', '한지우', '2027-01-15', 'todo'],
  ['내역서 초안', '언덕 어린이집', '오민재', '2027-01-18', 'todo'],
];
const places = [['overview', 'dashboard', '개요'], ['tasks', 'check-circle', '업무'], ['board', 'kanban', '보드'], ['calendar', 'calendar', '일정'], ['more', 'menu', '더보기']]
  .map(([id, icon, label]) => ({ id, icon, label }));
const here = { list: 'tasks', figures: 'overview', form: 'tasks', calendar: 'calendar', board: 'board' };

function Frame({ at, fresh, width, theme, bars = true, children, ...rest }) {
  const edges = theme === 'neobrutalism';
  const tablet = fresh && width >= 600 && width < 1280;
  const side = <SideNav mark="정" name="정담 건축" note="작업판" look={edges ? 'framed' : 'plain'} search="검색"
    foot={<Person layout="stack" role="shown" roleContent="건축가">한지우</Person>}>
    <SideNavGroup aria-label="주 메뉴">{places.slice(0, 4).map((p) => <SideNavItem key={p.id} href="#a" icon={<Icon name={p.icon} />} current={p.id === here[at]}>{p.label}</SideNavItem>)}</SideNavGroup>
    <SideNavGroup label="건물">{['모퉁이 책방', '언덕 어린이집', '강가 작업실'].map((n, i) => <SideNavItem key={n} icon={<Icon name="folder" />} count={[5, 5, 4][i]}>{n}</SideNavItem>)}</SideNavGroup></SideNav>;
  return <AppFrame form={tablet ? 'pc' : 'auto'} ground={edges ? 'panels' : 'page'} side={tablet ? undefined : side}
    rail={tablet ? 'true' : 'false'} railContent={<TabBar side="left" labels="true" items={places} selected={here[at]} />}
    tabBar={bars ? <TabBar items={places} selected={here[at]} /> : undefined} {...rest}>{children}</AppFrame>;
}

const rows = (selected) => <List lines="two" leading="avatar" aria-label="업무">{tasks.map(([title, place, who, date], i) =>
  <ListItem key={title} leadingContent={<Avatar size="s">{who[0]}</Avatar>} meta={place} amount={due(date)} trailing={null} selected={selected && i === 0}>{title}</ListItem>)}</List>;
const detail = (wide) => <DetailPanel className={wide ? 'wide' : undefined} aria-label="1층 평면도 고치기" foot="pinned" write={undefined}
  actions={<><Button size="s" variant="secondary">검토 요청</Button><Button size="s">완료</Button></>}>
  <PageHeader size="s" line="모퉁이 책방">1층 평면도 고치기</PageHeader>
  <KeyValueList layout="strip" items={[{ label: '상태', value: <StatusTag look="text" status="doing" /> }, { label: '담당', value: '한지우' }, { label: '검토', value: '문가온' }, { label: '마감', value: '2026.12.30' }]} />
  <DetailPanelSection heading="내용"><p className="words">서가를 벽 쪽으로 붙이고 계산대를 입구 옆으로 옮깁니다. 유아차가 지나갈 수 있게 통로는 1.2m를 지키고, 창가에는 앉는 자리를 여섯 개 둡니다.</p></DetailPanelSection>
  <Checklist header="할 일" progress="true" items={[{ id: 'a', label: '서가 위치 다시 그리기', done: true }, { id: 'b', label: '계산대와 출입문 간격 재기', done: true }, { id: 'c', label: '통로 폭 적기' }, { id: 'd', label: '의자 자리 넣기' }]} />
  <DetailPanelSection heading="댓글" count={2}>
    <CommentItem author="오민재" time="2026.12.28 16:20">계산대 뒤 전기 배선은 그대로 써도 됩니다.</CommentItem>
    <CommentItem author="서유나" time="2026.12.29 09:10">창가 자리는 난방기와 60cm 떨어져야 합니다.</CommentItem></DetailPanelSection>
</DetailPanel>;

const months = ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'].map((m, i) => ({ month: '2026-' + m, value: [412, 388, 455, 470, 436, 502, 518, 405, 476, 530, 548, 496][i] }));
const byPlace = <Box heading="건물마다 쓴 시간" content="text"><RankBars unit="시간" rows={[{ label: '모퉁이 책방', value: 214 }, { label: '언덕 어린이집', value: 168 }, { label: '강가 작업실', value: 114 }]} /></Box>;
const byKind = <Box heading="일의 종류" content="text"><SplitBar label="이번 달 시간" unit="시간" parts={[{ label: '도면', value: 246 }, { label: '협의', value: 118 }, { label: '현장', value: 84 }, { label: '서류', value: 48 }]} /></Box>;
const soon = (n) => <Box heading="마감이 가까운 업무"><List lines="two">{tasks.slice(0, n).map(([t, p, , d]) => <ListItem key={t} meta={p} amount={due(d)} trailing={null}>{t}</ListItem>)}</List></Box>;
const lead = <Box heading="달마다 쓴 시간" content="text"><p className="figure">496시간<small>2026.12</small></p><ColumnChart label="달마다 쓴 시간" unit="시간" axis points={months} /></Box>;

const days = {
  '2026-12-02': { names: ['현장 방문'] }, '2026-12-04': { names: ['구조 협의'] }, '2026-12-08': { names: ['중간 검토', '모형 사진'] },
  '2026-12-10': { names: ['견본 도착'] }, '2026-12-15': { names: ['건축주 회의'] }, '2026-12-17': { names: ['설비 협의', '도면 묶음'] },
  '2026-12-22': { names: ['내역 확인'] }, '2026-12-24': { names: ['외벽 견본'] }, '2026-12-25': { names: [], rest: '성탄절' },
  '2026-12-29': { names: ['건축주 회의', '현장 방문', '도면 검토'] }, '2026-12-30': { names: ['평면도 마감', '창호 확인'] }, '2026-12-31': { names: ['난간 상세'] },
};
const month = (n) => <MonthView dates="numbers" days={days} value={today} month="2026-12" today={today} namesShown={n} />;
const dayRows = <List lines="two" leading="icon" aria-label="2026.12.29의 일정">{[['건축주 회의', '모퉁이 책방', '10:00', 'users'], ['현장 방문', '언덕 어린이집', '14:00', 'map'], ['도면 검토', '강가 작업실', '16:30', 'eye']]
  .map(([t, p, h, icon]) => <ListItem key={t} leadingContent={<Icon name={icon} />} meta={p} amount={h} trailing={null}>{t}</ListItem>)}</List>;

const states = [['todo', '할 일'], ['doing', '진행 중'], ['review', '검토 중'], ['waiting', '외부 대기']];
const lanes = states.map(([id, title]) => ({ id, title, cards: tasks.filter((t) => t[4] === id || (id === 'doing' && t[4] === 'ask')).map(([t, p, who, d]) => ({
  id: t, 'aria-label': t, title: <TaskCard tag={p} due={due(d)} nextIcon={<Icon name="user" size="s" />} nextBy={who} next={who}>{t}</TaskCard> })) }));

const field = {
  what: <section><h2>기본</h2><div className="fields"><TextField label="제목" defaultValue="2층 천장 높이 확인" /><div className="pair"><Select label="건물" options={['언덕 어린이집', '모퉁이 책방', '강가 작업실']} /><Select label="종류" options={['도면', '협의', '현장', '서류']} /></div></div></section>,
  when: <section><h2>일정과 사람</h2><div className="fields"><div className="pair"><DateField label="시작" defaultValue="2026-12-30" /><DateField label="마감" defaultValue="2027-01-06" /></div>
    <div className="pair"><Select label="담당" options={['오민재', '한지우', '서유나']} /><Select label="검토" options={['문가온', '한지우']} /></div></div></section>,
  text: <section><h2>설명</h2><div className="fields"><TextArea aria-label="설명" rows={5} maxLength={500} defaultValue="배관이 지나는 곳의 천장 높이를 재고, 2.4m보다 낮은 방을 표시합니다." /></div></section>,
};
const answers = (wide) => <div className={wide ? 'answers wide' : 'answers'}>{!wide && <Button variant="secondary">취소</Button>}<Button>업무 만들기</Button></div>;

const plus = (words) => <Button size="s" icon="start" iconContent={<Icon name="plus" size="s" />}>{words}</Button>;
const add = plus('새 업무');
const scenes = {
  list: (p) => {
    const { fresh, width, theme, open } = p, two = fresh && width >= 600, ground = theme ? 'panels' : 'page';
    // two fifths, but on a PC as wide as now
    const share = width < 1280 ? { least: 300, otherLeast: 372, width: Math.round((width - 64) * 0.4) } : {};
    const alone = fresh && open; // what is opened on a phone has the window, and one bar at its foot
    return <Frame at="list" {...p} bars={!alone}><SplitView bar="page" show={open ? 'end' : 'start'} ground={ground} resizable="true"
      {...(alone ? { leading: <BackNavigation aria-label="업무로 돌아가기" />, heading: '업무' } : { heading: '업무', actions: add, leading: open && <BackNavigation aria-label="업무로 돌아가기" /> })} {...(two ? { form: 'pc', ...share } : {})}
      start={<SplitPane side="start" aria-label="목록">{rows(two || width >= 1024)}</SplitPane>} end={<SplitPane side="end" aria-label="연 업무">{detail(alone)}</SplitPane>} /></Frame>;
  },
  figures: (p) => <Frame at="figures" {...p}><PageHeader>개요</PageHeader>
    <div className="panels"><div>{lead}<div className="column">{byPlace}{byKind}</div>{soon(8)}</div></div></Frame>,
  form: (p) => {
    const body = <div className="form">{field.what}{field.when}{field.text}{!(p.fresh && p.width < 600) && answers()}</div>;
    if (p.fresh && p.width < 600) return <Frame at="form" {...p} bars={false}><SplitView panes="one" bar="page" leading={<BackNavigation type="close" />} heading="새 업무"
      start={<SplitPane side="start" aria-label="새 업무" foot={answers(true)}>{body}</SplitPane>} /></Frame>;
    return <Frame at="form" {...p}><PageHeader>새 업무</PageHeader>{body}</Frame>;
  },
  calendar: (p) => {
    const { fresh, width } = p, beside = width >= 1024;
    const under = <><h2 className="day">2026.12.29</h2>{dayRows}</>;
    return <Frame at="calendar" {...p}><SplitView bar="page" heading="일정" actions={plus('새 일정')} panes={fresh && !beside ? 'one' : 'two'} narrow="end" width={360} {...(fresh && width >= 600 ? { form: 'pc' } : {})}
      start={<SplitPane side="start" aria-label="달">{month(fresh ? 3 : 2)}{!beside && under}</SplitPane>} end={<SplitPane side="end" aria-label="고른 날">{under}</SplitPane>} /></Frame>;
  },
  board: (p) => {
    if (p.fresh && p.width < 600) return <Frame at="board" {...p}><SplitView panes="one" bar="page" heading="보드" actions={add} start={<SplitPane side="start" aria-label="보드">
      <TopTabs panel="none" place="sticky" listLabel="상태" defaultSelected="doing" tabs={lanes.map((l) => ({ id: l.id, label: l.title, count: l.cards.length }))} />
      <KanbanBoard lanes={lanes} aria-label="보드" /></SplitPane>} /></Frame>;
    return <Frame at="board" {...p}><PageHeader actions={add}>보드</PageHeader><KanbanBoard lanes={lanes} height={p.fresh ? 'fill' : 'content'} aria-label="보드" /></Frame>;
  },
};
let root;
window.show = (name, p) => {
  root?.unmount();
  const host = document.querySelector('#app');
  host.className = p.fresh ? 'new' : ''; host.dataset.width = p.width; host.toggleAttribute('data-wide', p.width >= 1024);
  document.documentElement.dataset.theme = p.theme;
  flushSync(() => (root = createRoot(host)).render(scenes[name](p)));
  // on a phone the lane the tabs name is the one in sight
  if (name === 'board' && p.fresh && p.width < 600) { const row = document.querySelector('.ui-kanban-board__lanes'); row.style.scrollSnapType = 'none'; row.scrollLeft = row.children[1].offsetLeft; }
};
`;

const file = await bundled(app);
const args = process.argv.slice(2);
const each = args.includes('--each');
const asked = args.filter((a) => !a.startsWith('--'));
const names = asked.length ? asked : Object.keys(SCREENS);
const faults: string[] = [];

/** A page whose fonts come from public/fonts. */
async function page(b: Browser, o: Parameters<Browser['newPage']>[0]) {
  const pg = await b.newPage(o);
  pg.on('pageerror', (e) => faults.push(e.message));
  await pg.route('http://page.test/**', (route) => {
    const { pathname } = new URL(route.request().url());
    const font = path.join(ROOT, 'public', pathname);
    if (pathname.startsWith('/fonts/') && fs.existsSync(font)) return route.fulfill({ path: font });
    return route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><div id="app"></div>',
    });
  });
  await pg.goto('http://page.test/');
  await pg.addStyleTag({ content: file('.css') });
  await pg.addStyleTag({ content: OWN + NEW });
  return pg;
}

/** One picture, in the page that stands for the device. */
async function shot(pg: Page, name: string, d: (typeof DEVICES)[number], fresh: boolean) {
  const { screen, theme = '' } = SCREENS[name]!;
  const { width, open } = d;
  const which = `${width}${open ? '-open' : ''}`;
  await pg.evaluate(`show('${screen}', ${JSON.stringify({ fresh, width, theme, open })})`);
  await pg.evaluate('document.fonts.ready');
  await settled(pg);
  const over = await pg.evaluate(
    `Math.max(document.documentElement.scrollWidth - innerWidth, ...[...document.querySelectorAll('.ui-app-frame__screen, .ui-split-view__body, .ui-detail-panel__body')].filter((e) => e.checkVisibility()).map((e) => e.scrollWidth - e.clientWidth))`,
  );
  if ((over as number) > 0)
    faults.push(`${name}, ${which}, ${fresh ? 'new' : 'now'}: runs ${over}px over its side`);
  const png = await pg.screenshot({ animations: 'disabled' });
  if (each)
    fs.writeFileSync(path.join(OUT, '678', `${name}-${which}-${fresh ? 'new' : 'now'}.png`), png);
  shots.set(`${name} ${d.name} ${fresh}`, png.toString('base64'));
}

const shots = new Map<string, string>();
/** Does the jobs two at a time: no more than two pages are open. */
async function twoAtATime<T>(jobs: T[], work: (job: T) => Promise<void>) {
  const left = [...jobs];
  const one = async () => {
    for (let job = left.shift(); job; job = left.shift()) await work(job);
  };
  await Promise.all([one(), one()]);
}

fs.mkdirSync(path.join(OUT, '678'), { recursive: true });
const b = await launch();
const begun = Date.now();
try {
  await twoAtATime(DEVICES, async (d) => {
    const pg = await page(b, {
      viewport: { width: d.width, height: d.height },
      hasTouch: d.touch,
      isMobile: d.touch,
    });
    await pg.addScriptTag({ content: file('.js') });
    for (const name of names.filter((n) => devicesOf(n).includes(d)))
      for (const fresh of [false, true]) await shot(pg, name, d, fresh);
    await pg.close();
  });
  await twoAtATime(names, async (name) => {
    const row = (fresh: boolean) =>
      `<h2>${fresh ? '새 배치' : '지금'}</h2><div class="row">${devicesOf(name)
        .map(
          (d) =>
            `<figure><figcaption>${d.name}</figcaption><img width="${d.width}" src="data:image/png;base64,${shots.get(`${name} ${d.name} ${fresh}`)}"></figure>`,
        )
        .join('')}</div>`;
    const sheet = await page(b, {
      viewport: { width: devicesOf(name).reduce((sum, d) => sum + d.width + 52, 64), height: 1000 },
    });
    await sheet.evaluate(
      `document.body.innerHTML = ${JSON.stringify(`<div class="sheet"><h1>${SCREENS[name]!.title}</h1>${row(false)}${row(true)}</div>`)}`,
    );
    await sheet.addStyleTag({ content: SHEET });
    await sheet.evaluate(
      'Promise.all([document.fonts.ready, ...[...document.images].map((i) => i.decode())])',
    );
    await sheet.screenshot({ path: path.join(OUT, `678-${name}.png`), fullPage: true });
    await sheet.close();
    console.log(`.shots/678-${name}.png`);
  });
} finally {
  await b.close();
}
console.log(
  `drawn in ${Math.round((Date.now() - begun) / 1000)} s, waiting for the turn not counted`,
);
faults.forEach((f) => console.log('FAIL ' + f));
process.exit(faults.length ? 1 : 0);
