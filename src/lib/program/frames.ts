/* frames.ts: every place of the program that is drawn as its own picture (docs/SPEC.md, "Screens"): each screen with
   the states SPEC names for it, the notices every screen shares, and the two dialogs with theirs. The sitemap lists
   them, and the same list is what is put on the Figma canvas, one frame per place, named by frameName. */
import { frameName, hrefOf, type Place } from './nav';

export interface FramePlace {
  /** What the picture shows, in the screen's words. */
  ko: string;
  place: Place;
}
export interface FrameGroup {
  /** The screen or dialog, by its title. */
  ko: string;
  frames: FramePlace[];
}

const states = (screen: Place['screen'], list: [string, string | undefined][]): FramePlace[] =>
  list.map(([ko, state]) => ({ ko, place: { screen, ...(state ? { state } : {}) } }));

export const frameGroups: FrameGroup[] = [
  {
    ko: '프로젝트',
    frames: states('projects', [
      ['목록', undefined],
      ['비어 있음', 'empty'],
      ['연결 끊기 확인', 'unlink'],
    ]),
  },
  {
    ko: '프로젝트 연결',
    frames: [
      ['폴더 고르기', undefined],
      ['웹 부분 고르기', 'part'],
      ['저장소가 아님', 'not-repo'],
      ['이미 연결됨', 'linked'],
      ['연결하는 중', 'linking'],
    ].map(([ko, dstate]) => ({
      ko: ko!,
      place: { screen: 'projects', dialog: 'link-project', ...(dstate ? { dstate } : {}) },
    })),
  },
  {
    ko: '모든 화면 공통',
    frames: states('overview', [
      ['AI 연결 꺼짐', 'ai-off'],
      ['에이전트 알림', 'agent-notice'],
      ['폴더 없음', 'root-missing'],
      ['읽을 수 없는 파일', 'unreadable'],
      ['오류', 'error'],
    ]),
  },
  {
    ko: '개요',
    frames: states('overview', [
      ['묶음별 값과 부품', undefined],
      ['디자인 시스템 없음', 'no-design-system'],
      ['읽는 중', 'loading'],
    ]),
  },
  {
    ko: '값',
    frames: states('values', [
      ['색', undefined],
      ['글자', 'type'],
      ['간격', 'space'],
      ['모서리', 'radius'],
      ['선', 'line'],
      ['기타', 'other'],
      ['검색 결과 없음', 'no-results'],
      ['바꾸기', 'edit'],
      ['값 추가', 'add'],
      ['이름이 이미 있음', 'add-exists'],
      ['값이 없는 묶음', 'empty'],
      ['쓰기 끝남', 'written'],
      ['디자인 시스템 없음', 'no-design-system'],
    ]),
  },
  {
    ko: '부품',
    frames: states('parts', [
      ['목록과 고른 부품', undefined],
      ['비어 있음', 'empty'],
      ['디자인 시스템 없음', 'no-design-system'],
    ]),
  },
  {
    ko: '코드에서 찾기',
    frames: states('from-code', [
      ['값', undefined],
      ['컴포넌트', 'components'],
      ['읽는 중', 'reading'],
      ['디자인 시스템에 넣기', 'keep'],
      ['찾은 것 없음', 'empty'],
      ['컴포넌트 없음', 'components-empty'],
      ['디자인 시스템 없음', 'no-design-system'],
    ]),
  },
  {
    ko: '대응 파일',
    frames: states('map', [
      ['비어 있음', undefined],
      ['채운 것', 'rows'],
    ]),
  },
  {
    ko: 'Figma 변수',
    frames: states('figma', [
      ['변수 목록', undefined],
      ['복사함', 'copied'],
      ['값 없음', 'empty'],
      ['디자인 시스템 없음', 'no-design-system'],
    ]),
  },
  {
    ko: '프리셋',
    frames: states('presets', [
      ['프리셋', undefined],
      ['대상 프로젝트에 추가', 'target'],
      ['전체 적용', 'apply'],
      ['연결한 프로젝트 없음', 'no-projects'],
    ]),
  },
  {
    ko: '활동',
    frames: states('activity', [
      ['기록과 고른 변경', undefined],
      ['비어 있음', 'empty'],
    ]),
  },
  {
    ko: '변경 미리보기',
    frames: (
      [
        ['값 바꾸기', 'values', undefined, undefined],
        ['만드는 중', 'values', undefined, 'making'],
        ['다른 쓰기 진행 중', 'values', undefined, 'writing'],
        ['파일이 바뀜', 'values', undefined, 'stale'],
        ['미리보기 지남', 'values', undefined, 'expired'],
        ['값 지우기', 'values', undefined, 'delete'],
        ['쓰는 곳이 있어 값을 못 지움', 'values', undefined, 'in-use-value'],
        ['쓰는 곳이 있어 부품을 못 지움', 'parts', undefined, 'in-use'],
        ['값 추가', 'values', undefined, 'create'],
        ['빈 디자인 시스템 만들기', 'overview', 'no-design-system', 'create-system'],
        ['프리셋 전체 적용', 'presets', 'apply', 'apply'],
        ['코드에서 넣기', 'from-code', undefined, 'keep'],
        ['부품 추가', 'presets', 'target', 'part'],
        ['대응 파일 저장', 'map', 'rows', 'map'],
      ] as const
    ).map(([ko, screen, state, dstate]) => ({
      ko,
      place: {
        screen,
        dialog: 'change' as const,
        ...(state ? { state } : {}),
        ...(dstate ? { dstate } : {}),
      },
    })),
  },
];

/** Each frame with its Figma name and its address, in the sitemap's order. */
export const allFrames = frameGroups.flatMap((g) =>
  g.frames.map((f) => ({ ...f, group: g.ko, name: frameName(f.place), path: hrefOf(f.place) })),
);
