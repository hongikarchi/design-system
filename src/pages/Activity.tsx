/* 활동 (Activity): every preview and write since the program started, newest first, and the chosen entry's diff in
   the column at the right (docs/SPEC.md, "활동"). State: `empty`. */
import { DiffView } from '../components/diff-view/DiffView';
import { FirstUseEmpty } from '../components/first-use-empty/FirstUseEmpty';
import { StickyHeader } from '../components/sticky-header/StickyHeader';
import { Tag } from '../components/tag/Tag';
import { Timeline } from '../components/timeline/Timeline';
import type { Place } from '../lib/program/nav';
import { activity, sampleDiff, type ActivityEntry } from '../lib/program/sample';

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
                  {a.project} · <code>{a.operation}</code> · <code>{a.what}</code>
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
  const a = activity[0]!;
  return (
    <>
      <StickyHeader
        scrolled="false"
        action={<Tag tone={tone[a.state]}>{a.state}</Tag>}
        data-figma="section:entry"
      >
        {a.time} <code>{a.operation}</code>
      </StickyHeader>
      <DiffView files={sampleDiff} layout="unified" data-figma="diff:entry" />
    </>
  );
}
