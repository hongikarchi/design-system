/* frames.ts: every place of the program that is worth a picture (docs/SPEC.md, "Screens"): each screen with its states,
   the notices every screen shares, and the dialogs. The sitemap lists them; a capture opens each address and presses
   what `press` names. A state that needs something wrong or missing is the sample content's (`?sample=`, sample.ts),
   and so is every project the pictures show. */
import type { Situation } from './sample';

export interface Frame {
  /** What the picture shows, in the screen's words. */
  ko: string;
  /** Names the picture: `page:<id>@pc`. */
  id: string;
  /** The address, after "#". */
  at: string;
  sample?: Situation;
  /** What is pressed, in turn, to come to it: CSS selectors. */
  press?: string[];
}
export interface FrameGroup {
  ko: string;
  frames: Frame[];
}

const office = 'project=office-site';
const MENU = '#projMenu [aria-haspopup]';
const PREVIEW = ['[data-screen-go="map"]', '.screen tbody button', '.screen__head button'];
const LOOK = ['[data-look="neobrutalism"] button'];
const LAST = '.look__bar .screen__acts button:last-of-type';
const frame = (id: string, ko: string, at = office, more: Partial<Frame> = {}): Frame => ({
  id,
  ko,
  at,
  ...more,
});

export const frameGroups: FrameGroup[] = [
  {
    ko: '프로젝트 고르기',
    frames: [
      frame('catalogue', '고르지 않음 (목록 화면)', ''),
      frame('projects', '프로젝트 목록', '', { press: [MENU] }),
      frame('projects-empty', '연결한 프로젝트 없음', '', { sample: 'no-projects' }),
      frame('link-project', '프로젝트 연결', '', { press: [MENU, '#projMenu [data-ask="link"]'] }),
      frame('unlink', '연결 끊기 확인', office, { press: [MENU, '#projMenu [data-ask="unlink"]'] }),
    ],
  },
  {
    ko: '모든 화면 공통',
    frames: [
      frame('loading', '읽는 중', office, { sample: 'loading' }),
      frame('reading-parts', '부품을 읽는 중', office, { sample: 'reading-parts' }),
      frame('root-missing', '폴더 없음', 'project=archive'),
      frame('no-design-system', '디자인 시스템 없음', 'project=exhibition'),
      frame('unreadable', '읽을 수 없는 파일', office, { sample: 'unreadable' }),
      frame('error', '오류', office, { sample: 'error' }),
      frame('not-linked', '연결되지 않은 프로젝트', 'project=nowhere'),
      frame('ai-off', 'AI 연결 꺼짐', office, { sample: 'ai-off' }),
      frame('agent-notice', '에이전트 알림', office, { sample: 'agent' }),
      frame('outside', '밖에서 바뀜', `${office}&topic=values`, { sample: 'outside' }),
    ],
  },
  {
    ko: '개요',
    frames: [
      frame('overview', '카드와 요약'),
      frame('overview-empty', '값과 부품이 없음', office, { sample: 'bare' }),
      frame('overview-newer', '프리셋에 새 버전이 있음', office, { sample: 'newer' }),
      frame('overview-preset-unreadable', '프리셋의 이전 버전을 읽지 못함', office, {
        sample: 'preset-unreadable',
      }),
    ],
  },
  {
    ko: '부품',
    frames: [
      frame('parts', '쓰는 부품', `${office}&open=button`),
      frame('parts-preset', '프리셋에만 있는 부품', `${office}&open=link`),
      frame('parts-own', '프로젝트에만 있는 부품', 'project=competition&open=entry-panel'),
    ],
  },
  {
    ko: '값',
    frames: [
      frame('values', '값', `${office}&topic=values`),
      frame('values-chosen', '고른 값', `${office}&topic=values`, {
        press: ['#values .trow[data-path="color/accent"] .trow__v'],
      }),
      frame('values-add', '값 추가', `${office}&topic=values`, { press: ['[data-value-add]'] }),
    ],
  },
  {
    ko: '모습',
    frames: [
      frame('looks', '모든 모습', `${office}&screen=looks`),
      frame('looks-large', '하나를 크게', `${office}&screen=looks`, { press: LOOK }),
      frame('looks-before', '저장 전', `${office}&screen=looks`, { press: [...LOOK, LAST] }),
      frame('looks-after', '저장한 뒤', `${office}&screen=looks`, {
        press: [...LOOK, LAST, '[data-write]'],
      }),
      frame('looks-by-hand', '직접 적어야 함', `${office}&screen=looks`, {
        sample: 'page-by-hand',
        press: [...LOOK, LAST],
      }),
    ],
  },
  {
    ko: '코드에서 찾기',
    frames: [
      frame('from-code', '값', `${office}&screen=from-code`),
      frame('from-code-parts', '컴포넌트', `${office}&screen=from-code`, {
        press: ['.screen [role=tab]:nth-of-type(2)'],
      }),
      frame('from-code-keep', '값 저장 확인', 'project=exhibition&screen=from-code', {
        press: ['.screen__head button'],
      }),
      frame('from-code-compare', '화면 비교', 'project=exhibition&screen=from-code', {
        press: ['.screen__head button', '[data-write]'],
      }),
      frame('from-code-reading', '읽는 중', `${office}&screen=from-code`, { sample: 'reading' }),
      frame('from-code-empty', '찾은 것 없음', `${office}&screen=from-code`, { sample: 'nothing' }),
      frame(
        'from-code-no-design-system',
        '디자인 시스템 없음',
        'project=exhibition&screen=from-code',
      ),
    ],
  },
  {
    ko: '디자인 파일 위치',
    frames: [
      frame('map', '채운 것', 'project=competition&screen=map'),
      frame('map-empty', '디자인 파일 위치 없음', `${office}&screen=map`),
    ],
  },
  {
    ko: 'Figma 변수',
    frames: [
      frame('figma', '변수', `${office}&screen=figma`),
      frame('figma-empty', '값 없음', `${office}&screen=figma`, { sample: 'bare' }),
    ],
  },
  {
    ko: '활동',
    frames: [
      frame('activity', '기록과 고른 변경', `${office}&screen=activity`),
      frame('activity-empty', '비어 있음', `${office}&screen=activity`, { sample: 'nothing' }),
    ],
  },
  {
    ko: '변경 미리보기',
    frames: [
      frame('change-part', '부품 추가', `${office}&open=link`, { press: ['[data-part-add]'] }),
      frame('change-update', '프리셋 새 버전 받기', office, {
        sample: 'newer',
        press: ['[data-preset-update]'],
      }),
      frame('change-older', '새 버전이 먼저', `${office}&open=link`, {
        sample: 'newer',
        press: ['[data-part-add]'],
      }),
      frame('change-map', '디자인 파일 위치 저장', 'project=competition', { press: PREVIEW }),
      frame('change-in-use', '쓰는 곳이 있어 못 지움', `${office}&open=button`, {
        press: ['[data-part-delete]'],
      }),
      frame('change-making', '만드는 중', `${office}&open=link`, {
        sample: 'making',
        press: ['[data-part-add]'],
      }),
      ...(
        [
          ['writing', '다른 저장을 기다림'],
          ['stale', '파일이 바뀜'],
          ['expired', '미리보기 지남'],
          ['failed', '저장하지 못함'],
        ] as const
      ).map(([sample, ko]) =>
        frame(`change-${sample}`, ko, `${office}&open=link`, {
          sample,
          press: ['[data-part-add]', '[data-write]'],
        }),
      ),
    ],
  },
];
export const allFrames = frameGroups.flatMap((g) => g.frames);
export const hrefOf = (f: Frame) => `/?sample=${f.sample ?? ''}${f.at ? `#${f.at}` : ''}`;
export const frameName = (id: string) => `page:${id}@pc`;
