// A made-up product screen for the drawings and the trial of the engines: a list of tasks with a form open over it,
// from this system's own parts. `window.show({ sheet })` draws it. Text for esbuild (scripts/check/bundled.ts).
import fs from 'node:fs';
import path from 'node:path';
import type { Page } from 'playwright';
import { ROOT } from '../../scripts/check/edge.ts';

/** An empty page at an address of its own, whose fonts come from public/fonts. */
export async function served(p: Page) {
  await p.route('http://page.test/**', (route) => {
    const { pathname } = new URL(route.request().url());
    const font = path.join(ROOT, 'public', pathname);
    if (pathname.startsWith('/fonts/') && fs.existsSync(font)) return route.fulfill({ path: font });
    return route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><div id="app"></div>',
    });
  });
  await p.goto('http://page.test/');
}

export const scene = `
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import './src/tokens/tokens.css';
import { AppFrame } from './src/components/app-frame/AppFrame';
import { Avatar } from './src/components/avatar/Avatar';
import { BottomSheet } from './src/components/bottom-sheet/BottomSheet';
import { Button } from './src/components/button/Button';
import { DateField } from './src/components/date-field/DateField';
import { List, ListItem } from './src/components/list/List';
import { PageHeader } from './src/components/page-header/PageHeader';
import { TabBar } from './src/components/tab-bar/TabBar';
import { TextField } from './src/components/text-field/TextField';

const tasks = [['1층 평면도 고치기', '모퉁이 책방', '한'], ['창호 치수 확인', '언덕 어린이집', '오'], ['계단 난간 상세', '모퉁이 책방', '서'],
  ['구조 검토 의견 반영', '강가 작업실', '문'], ['외벽 벽돌 견본 고르기', '언덕 어린이집', '한'], ['지붕 방수 상세', '강가 작업실', '오'],
  ['화장실 타일 나누기', '모퉁이 책방', '서'], ['조경 배치도', '언덕 어린이집', '문'], ['인허가 서류 모으기', '강가 작업실', '한'],
  ['주방 설비 위치 협의', '모퉁이 책방', '오'], ['모형 재료 주문', '언덕 어린이집', '서'], ['단열 두께 계산', '강가 작업실', '문']];
const places = [['home', 'dashboard', '개요'], ['tasks', 'check-circle', '업무'], ['calendar', 'calendar', '일정'], ['more', 'menu', '더보기']].map(([id, icon, label]) => ({ id, icon, label }));
let root;
window.show = ({ sheet }) => {
  root?.unmount();
  flushSync(() => (root = createRoot(document.querySelector('#app'))).render(<AppFrame form="phone" tabBar={<TabBar items={places} selected="tasks" />}>
    <PageHeader>업무</PageHeader>
    <List lines="two" leading="avatar" aria-label="업무">{tasks.map(([t, p, w]) => <ListItem key={t} leadingContent={<Avatar size="s">{w}</Avatar>} meta={p} trailing={null}>{t}</ListItem>)}</List>
    {sheet && <BottomSheet type="content" open title="새 업무" onClose={() => {}} footer={<Button style={{ flex: 1 }}>저장</Button>}>
      <div style={{ display: 'grid', gap: '1rem' }}><TextField label="제목" defaultValue="2층 천장 높이 확인" /><DateField label="마감" defaultValue="2027-01-06" /></div>
    </BottomSheet>}
  </AppFrame>));
};
`;
