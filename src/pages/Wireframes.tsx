/* The program's wireframes: every screen of docs/SPEC.md "Screens" as grey boxes with real labels, in the catalogue's
   frame (ADR-008), each box with the catalogue part it is (docs/DESIGN.md, "Parts of each screen"). No look: the boxes
   only say what goes where. /wireframes lists the screens; /wireframes?screen=<id> shows one at 1440 x 900. */
import type { ReactNode } from 'react';
import { hrefOf, allFrames } from '../lib/program/frames';
import './wireframes.css';

/** One box: the catalogue part it is, its label, and the boxes inside it. */
interface Box {
  part: string;
  label: string;
  /** Laid out in a row instead of a column. */
  row?: boolean;
  /** Share of the free space; without it the box takes what its content needs. */
  grow?: number;
  /** A fixed height in px, for boxes that stand for a block of content. */
  h?: number;
  kids?: Box[];
}
const b = (part: string, label: string, more: Partial<Box> = {}): Box => ({ part, label, ...more });
const row = (kids: Box[], more: Partial<Box> = {}): Box => ({
  part: '',
  label: '',
  row: true,
  kids,
  ...more,
});

interface Screen {
  /** The place it draws (src/lib/program/frames.ts). */
  id: string;
  title: string;
  /** The SPEC section it draws. */
  spec: string;
  /** The rail button that leads to it. */
  rail: string;
  middle: Box[];
  /** The right column; none when left out. */
  right?: Box[];
  /** A dialog over it. */
  dialog?: Box[];
}

const card = (label: string) => b('card', label, { grow: 1, h: 120 });
const cards = (...rows: string[][]) => rows.map((r) => row(r.map(card)));
const table = (head: string, ...rows: string[]) =>
  b('table', head, { kids: rows.map((r) => b('table row', r, { h: 32 })) });
const answers = (go: string) =>
  row([b('', '', { grow: 1 }), b('button (secondary)', '취소'), b('button (primary)', go)]);
const partsCards = cards(
  ['버튼 · 쓰임', '링크 · 흐림 (프리셋에만 있음)', '카드 · 쓰임'],
  ['큰 숫자 칸 · 흐림', '리스트 · 쓰임', '테이블 · 쓰임'],
  ['이름-값 목록 · 흐림', '아코디언 · 흐림', '칩 · 흐림'],
);
const head = (title: string, action?: string) =>
  row([b('', title, { grow: 1 }), ...(action ? [b('button', action)] : [])]);

const screens: Screen[] = [
  {
    id: 'overview',
    title: '개요',
    spec: '개요 (Overview)',
    rail: '탐색',
    middle: partsCards,
    right: [
      b('', '구성 · 폴더 · 값 파일 · 프리셋과 버전', { h: 96 }),
      b('', '부품 10 · 쓰임 7 · 안 쓰임 3', { h: 56 }),
      b('list (compact)', '값 묶음과 개수 (누르면 값)', { h: 180 }),
      b('', '글꼴과 있는 곳', { h: 80 }),
    ],
  },
  {
    id: 'parts',
    title: '부품',
    spec: '부품 (Parts)',
    rail: '탐색',
    middle: partsCards,
    right: [
      row([b('tag', '쓰임'), b('', '위치', { grow: 1 }), b('button (danger)', '지우기')]),
      b('', '고른 부품의 모양', { h: 144 }),
      b('', '이 부품을 쓰는 파일', { h: 80 }),
      b('select, segmented-control', '속성', { h: 130 }),
      b('slider, color', '쓰는 값', { grow: 1 }),
    ],
  },
  {
    id: 'parts-preset',
    title: '부품: 프리셋에만 있는 것',
    spec: '부품 (Parts)',
    rail: '탐색',
    middle: partsCards,
    right: [
      row([b('tag', '프리셋에만 있음', { grow: 1 }), b('button (primary)', '이 프로젝트에 추가')]),
      b('', '고른 부품의 모양', { h: 144 }),
      b('', '속성과 값', { grow: 1 }),
    ],
  },
  {
    id: 'values-chosen',
    title: '값',
    spec: '값 (Values)',
    rail: '탐색',
    middle: [
      head('색, 글자, 간격', '값 추가'),
      row([
        b('', '색: 묶음마다 견본 · 이름 · 값 (그 자리에서 고침)', { grow: 1, h: 420 }),
        b('', '글자, 간격, 모서리, 선', { grow: 1, h: 420 }),
      ]),
    ],
    right: [
      row([b('', '이름', { grow: 1 }), b('button (danger)', '지우기')]),
      b('', '원래 값 → 지금 값 · 변경에서 보기 · 되돌리기', { h: 72 }),
      b('', '가리키는 값 · 어두운 테마 · 선언된 곳', { h: 80 }),
      b('list (compact)', '같이 바뀌는 값과 부품', { h: 180 }),
    ],
  },
  {
    id: 'values-add',
    title: '값 추가',
    spec: '값 (Values)',
    rail: '탐색',
    middle: [head('색, 글자, 간격', '값 추가'), b('', '값', { grow: 1 })],
    right: [],
    dialog: [
      b('text-field', '이름'),
      b('select', '묶음'),
      b('color-picker / text-field', '값'),
      answers('미리보기'),
    ],
  },
  {
    id: 'from-code',
    title: '코드에서 찾기',
    spec: '코드에서 찾기 (From code)',
    rail: '코드에서 찾기',
    middle: [
      head('코드에서 찾기', '프로젝트에 저장'),
      b('top-tabs', '값 · 컴포넌트', { h: 36 }),
      b('filter-chips', '색 · 글자 크기 · 간격', { h: 36 }),
      table(
        '고르기 · 견본 · 값 · 종류 · 쓴 횟수 · 쓴 곳',
        '15px · 글자 크기 · 4',
        '#1a1a1a · 색 · 3',
        '24px · 간격 · 2',
      ),
      b('', '읽지 않은 파일'),
    ],
    right: [b('', '고른 값'), b('', '쓴 곳 모두: 파일과 줄', { h: 180 })],
  },
  {
    id: 'map',
    title: '디자인 파일 위치',
    spec: '디자인 파일 위치 (Map)',
    rail: '디자인 파일 위치',
    middle: [
      head('디자인 파일 위치', '저장'),
      ...['값', '부품', '시스템', '글꼴', '그림', '공개 파일'].map((k) =>
        b('table + text-field', `${k}: 프로젝트의 경로 · 기준 위치 · 줄 지우기 · 줄 추가`, {
          h: 84,
        }),
      ),
    ],
  },
  {
    id: 'figma',
    title: 'Figma 변수',
    spec: 'Figma 변수 (Figma)',
    rail: 'Figma 변수',
    middle: [
      head('Figma 변수', '복사'),
      b('banner (info)', '에이전트가 자기 Figma 연결로 씀'),
      ...['색', '글자', '간격'].map((g) =>
        b('accordion + table', `${g}: Figma 이름 · 종류 · 값 또는 별칭`, { h: 130 }),
      ),
    ],
  },
  {
    id: 'activity',
    title: '활동',
    spec: '활동 (Activity)',
    rail: '활동',
    middle: [
      head('활동'),
      table(
        '시각 · 한 일 · 무엇 · 상태 · 어디서 · 프로젝트',
        '03:12 · 값 바꾸기 · 미리 봄 · 에이전트',
        '03:05 · 부품 추가 · 씀 · 화면',
        '02:40 · 값 지우기 · 거절됨 · 화면',
      ),
    ],
    right: [b('', '고른 일과 그 상태의 뜻'), b('diff-view', '바뀐 내용', { grow: 1 })],
  },
  {
    id: 'change-part',
    title: '변경 미리보기',
    spec: 'Change dialog',
    rail: '탐색',
    middle: partsCards,
    right: [],
    dialog: [
      b('modal header + tag', '변경 미리보기 · 무엇 · 브랜치'),
      b('diff-view', '바뀌는 파일마다 바뀐 줄', { h: 220 }),
      b('list (compact)', '같이 바뀌는 것', { h: 90 }),
      answers('프로젝트에 저장'),
    ],
  },
  {
    id: 'link-project',
    title: '프로젝트 연결',
    spec: '프로젝트 연결 (Link a project)',
    rail: '탐색',
    middle: partsCards,
    right: [],
    dialog: [
      b('text-field', '폴더 경로 · 잘못된 폴더는 여기에 말함'),
      b('radio', '웹 부분이 여럿일 때 하나 고르기', { h: 60 }),
      b('banner', '이미 연결됨 + 열기'),
      answers('연결'),
    ],
  },
  {
    id: 'no-design-system',
    title: '디자인 시스템 없음',
    spec: '개요 (Overview)',
    rail: '탐색',
    middle: [
      b('locked-state', '이 프로젝트에는 아직 디자인 시스템이 없습니다', {
        row: true,
        kids: [
          b('button (primary)', '프리셋 보기'),
          b('button', '디자인 파일 위치 만들기'),
          b('button', '빈 디자인 시스템 만들기'),
          b('button (ghost)', '코드에서 찾기'),
        ],
      }),
    ],
  },
  {
    id: 'root-missing',
    title: '폴더 없음',
    spec: 'States every screen shares',
    rail: '탐색',
    middle: [
      b('error-state', '프로젝트 폴더가 없습니다 · 경로', {
        row: true,
        kids: [b('button (primary)', '다시 보기'), b('button', '연결 끊기')],
      }),
    ],
  },
];

function BoxView({ box }: { box: Box }): ReactNode {
  const group = !box.part && !box.label;
  return (
    <div
      className={group ? 'wf-group' : 'wf-box'}
      data-figma={group ? undefined : `${box.part || 'text'} · ${box.label}`}
      style={{ flexGrow: box.grow ?? 0, height: box.h, ...(box.grow ? { flexBasis: 0 } : {}) }}
    >
      {!group && (
        <div className="wf-head">
          <span className="wf-label">{box.label}</span>
          {box.part && <span className="wf-part">{box.part}</span>}
        </div>
      )}
      {box.kids && (
        <div className="wf-kids" data-row={box.row ? 'true' : undefined}>
          {box.kids.map((k, i) => (
            <BoxView key={i} box={k} />
          ))}
        </div>
      )}
    </div>
  );
}
const Boxes = ({ of }: { of: Box[] }) => of.map((x, i) => <BoxView key={i} box={x} />);

const rail = ['탐색', '변경', '코드에서 찾기', '디자인 파일 위치', 'Figma 변수', '활동'];

function Frame({ screen }: { screen: Screen }) {
  return (
    <div className="wf-frame" data-figma={`frame:${screen.id}`}>
      <nav className="wf-rail" data-figma="rail · 아이콘 줄">
        {rail.map((r) => (
          <div key={r} className="wf-box" data-now={r === screen.rail ? 'true' : undefined}>
            {r}
          </div>
        ))}
      </nav>
      <aside className="wf-side" data-figma="side · 왼쪽 칸">
        <Boxes
          of={[
            b('button + dropdown-menu', '프로젝트 고르기: 사무실 웹사이트 · main'),
            b('search-bar', '이름이나 생김새로 찾기'),
            b('tree-view', '전체 · UI 시스템 · 도면 시스템 · 레이아웃 시스템 · 색, 글자, 간격', {
              h: 220,
            }),
          ]}
        />
      </aside>
      <div className="wf-main">
        <header className="wf-top" data-figma="bar · 위쪽 막대">
          <Boxes
            of={[
              b('', '왼쪽 판'),
              b('breadcrumb', screen.title, { grow: 1 }),
              ...(screen.rail === '탐색'
                ? [b('switch', '이 프로젝트 것만'), b('segmented-control', '칸 · 목록')]
                : []),
              b('', '오른쪽 판'),
            ]}
          />
        </header>
        <main className="wf-screen" data-figma={`middle · ${screen.title}`}>
          <Boxes of={screen.middle} />
        </main>
      </div>
      {screen.right && (
        <aside className="wf-right" data-figma="right · 오른쪽 칸">
          <Boxes of={screen.right} />
        </aside>
      )}
      {screen.dialog && (
        <div className="wf-scrim" data-figma="modal scrim · 막">
          <div className="wf-dialog" data-figma={`modal · ${screen.title}`}>
            <Boxes of={screen.dialog} />
          </div>
        </div>
      )}
      <div className="wf-note" data-figma="note · 명세">
        {screen.title} · SPEC "{screen.spec}"
      </div>
    </div>
  );
}

export default function Wireframes() {
  const id = new URLSearchParams(location.search).get('screen');
  const screen = screens.find((s) => s.id === id);
  document.title = screen ? `wireframe:${screen.id}` : '와이어프레임';
  if (screen) return <Frame screen={screen} />;
  return (
    <main className="wf-index">
      <h1>와이어프레임</h1>
      <ul>
        {screens.map((s) => (
          <li key={s.id}>
            <a href={`?screen=${s.id}`}>{s.title}</a>{' '}
            <a href={hrefOf(allFrames.find((f) => f.id === s.id)!)}>화면</a>
          </li>
        ))}
      </ul>
    </main>
  );
}
