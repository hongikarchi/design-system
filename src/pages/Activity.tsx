/* 활동 (Activity): every preview and write since the program started, newest first, and the chosen entry's diff in
   the column at the right (docs/SPEC.md, "활동"). State: `empty`. */
import { DiffView } from '../components/diff-view/DiffView';
import { FirstUseEmpty } from '../components/first-use-empty/FirstUseEmpty';
import { StickyHeader } from '../components/sticky-header/StickyHeader';
import { Tag } from '../components/tag/Tag';
import { Timeline } from '../components/timeline/Timeline';
import { Banner } from '../components/banner/Banner';
import { Link } from '../components/link/Link';
import { hrefOf, to, type Place } from '../lib/program/nav';
import {
  activity,
  changeDiff,
  projects,
  otherDiffs,
  type ActivityEntry,
  type DiffFile,
} from '../lib/program/sample';

/** An entry, chosen: its project opens in the top bar with it. */
const entryPlace = (a: ActivityEntry, i: number): Place => ({
  screen: 'activity',
  item: String(i),
  project: projects.find((p) => p.name === a.project)?.id,
});

/** The diff an entry opens; a refused write has none. */
function diffOf(a: ActivityEntry): DiffFile[] | undefined {
  if (a.state === '거절됨') return undefined;
  if (a.operation === 'create_part') return otherDiffs.part;
  if (a.operation === 'update_project_map') return otherDiffs.map;
  return changeDiff(a.what);
}

const tone: Record<ActivityEntry['state'], 'neutral' | 'ok' | 'warn' | 'danger' | 'info'> = {
  미리봄: 'info',
  씀: 'ok',
  지남: 'neutral',
  낡음: 'warn',
  거절됨: 'danger',
};

export default function Activity({ place }: { place: Place }) {
  return (
    <>
      <StickyHeader scrolled="false" data-figma="section:title">
        활동
      </StickyHeader>
      {place.state === 'empty' ? (
        <FirstUseEmpty data-figma="section:empty">
          프로그램을 켠 뒤로 미리보기나 쓰기가 없습니다. 그 전의 기록은 git에 있습니다.
        </FirstUseEmpty>
      ) : (
        <Timeline
          data-figma="timeline:activity"
          items={activity.map((a, i) => ({
            id: String(i),
            time: a.time,
            content: (
              <>
                <span>
                  {a.project} · <code>{a.operation}</code> ·{' '}
                  <Link
                    href={hrefOf(entryPlace(a, i))}
                    data-figma={`link:entry-${i}`}
                    {...(String(i) === (place.item ?? '0') ? { 'aria-current': 'true' } : {})}
                    {...to(entryPlace(a, i), 'replace')}
                  >
                    <code>{a.what}</code>
                  </Link>
                </span>
                <Tag tone={a.source === '에이전트' ? 'info' : 'neutral'}>{a.source}</Tag>
                <Tag tone={tone[a.state]}>{a.state}</Tag>
              </>
            ),
          }))}
        />
      )}
    </>
  );
}

export function ActivityAside({ place }: { place: Place }) {
  if (place.state === 'empty') return null;
  const a = activity[Number(place.item ?? 0)] ?? activity[0]!;
  const files = diffOf(a);
  return (
    <>
      <StickyHeader
        scrolled="false"
        action={<Tag tone={tone[a.state]}>{a.state}</Tag>}
        data-figma="section:entry"
      >
        {a.time} <code>{a.operation}</code>
      </StickyHeader>
      {files ? (
        <DiffView files={files} layout="unified" data-figma="diff:entry" />
      ) : (
        <Banner
          type="danger"
          hasAction="false"
          detail="쓰는 곳이 있어 아무것도 쓰지 않았습니다."
          data-figma="banner:refused"
        >
          {a.what} 지우기를 거절했습니다
        </Banner>
      )}
    </>
  );
}
