/* 활동 (docs/SPEC.md, "활동"): every preview and write since the program started, newest first; the chosen one's diff
   stands in the right column. */
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Banner } from '../components/banner/Banner';
import { Button } from '../components/button/Button';
import { FirstUseEmpty } from '../components/first-use-empty/FirstUseEmpty';
import { Table, TableCell, TableHead, TableRow } from '../components/table/Table';
import { Tag } from '../components/tag/Tag';
import { undoAsk } from '../lib/catalog/project-view';
import { api, type ActivityEntry, type OperationName } from '../lib/program/api';
import { compareWrite, knownWrite } from '../lib/program/compare-target';
import { getSession } from '../lib/program/session';
import { useUndo } from '../lib/program/undo-ends';
import { useLoad } from '../lib/program/use-load';
import { ChangedFiles } from './ChangedFiles';
import { Failed, Reading, ScreenHead, type ScreenProps } from './ProgramScreen';

const operations: Partial<Record<OperationName, string>> = {
  create_value: '값 추가',
  update_value: '값 바꾸기',
  delete_value: '값 지우기',
  create_part: '부품 추가',
  delete_part: '부품 지우기',
  create_design_system: '디자인 시스템 만들기',
  update_design_system: '프리셋 새 버전 받기',
  update_look: '모습 바꾸기',
  update_project_map: '디자인 파일 위치 저장',
  create_values_from_code: '코드에서 찾은 값 저장',
  connect_ai: 'AI 연결',
  undo_write: '되돌리기',
};
const states: Record<
  ActivityEntry['state'],
  { ko: string; tone: 'neutral' | 'ok' | 'warn' | 'danger' | 'info'; say: string }
> = {
  previewed: { ko: '미리 봄', tone: 'info', say: '아직 저장하지 않았습니다.' },
  written: { ko: '저장됨', tone: 'ok', say: '프로젝트에 저장했습니다. 되돌리려면 Git을 쓰세요.' },
  expired: { ko: '시간 지남', tone: 'neutral', say: '미리 본 뒤 10분이 지나 저장할 수 없습니다.' },
  stale: {
    ko: '다시 미리보기 필요',
    tone: 'warn',
    say: '미리 본 뒤 원본이 바뀌어 저장하지 않았습니다. 다시 미리 본 뒤 저장하세요.',
  },
  refused: { ko: '거절됨', tone: 'danger', say: '아무것도 저장하지 않았습니다.' },
};
const clock = (iso: string) =>
  new Date(iso).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit', hour12: false });
const nameOf = (id: string) => getSession().projects?.find((p) => p.id === id)?.name ?? id;

export default function Activity({ aside, control, ask }: ScreenProps) {
  const { data, error, again } = useLoad(() => api.list_activity(), 'activity');
  const [chosen, setChosen] = useState<string>();
  useEffect(() => api.events((e) => e.kind !== 'changed' && again()), [again]);
  const entry = data?.find((e) => e.id === chosen) ?? data?.[0];
  const update =
    /^update_(design_system|look)$/.test(entry?.operation ?? '') && entry?.state === 'written';
  const fromCode = entry?.operation === 'create_values_from_code' && entry.state === 'written';
  const undone =
    (update || fromCode) &&
    data?.some(
      (e) => e.operation === 'undo_write' && e.state === 'written' && e.subject === entry.id,
    );
  const held = useUndo(update || fromCode ? entry.time : undefined) && !undone;
  const subject = (e: ActivityEntry) => {
    if (e.operation !== 'undo_write') return e.subject;
    const original = data?.find((one) => one.id === e.subject);
    return (original && operations[original.operation]) || '저장 전으로 되돌리기';
  };
  return (
    <>
      <ScreenHead note="프로그램을 켠 뒤 모든 프로젝트에서 미리 보거나 저장한 기록입니다.">
        활동
      </ScreenHead>
      {error ? (
        <Failed error={error} again={again} />
      ) : !data ? (
        <Reading>활동을 읽고 있습니다.</Reading>
      ) : !data.length ? (
        <FirstUseEmpty>아직 기록이 없습니다.</FirstUseEmpty>
      ) : (
        <Table
          className="rows rows--activity"
          density="compact"
          scroll="page"
          headerRow={
            <>
              <TableHead plain>시각</TableHead>
              <TableHead plain>한 일</TableHead>
              <TableHead plain>무엇</TableHead>
              <TableHead plain>상태</TableHead>
              <TableHead plain>어디서</TableHead>
              <TableHead plain>프로젝트</TableHead>
            </>
          }
        >
          {data.map((e) => (
            <TableRow key={e.id} selected={e === entry} onClick={() => setChosen(e.id)}>
              <TableCell>
                <time dateTime={e.time}>{clock(e.time)}</time>
              </TableCell>
              <TableCell wrap>{operations[e.operation] ?? e.operation}</TableCell>
              <TableCell header>
                <button
                  type="button"
                  onClick={() => setChosen(e.id)}
                  {...(e === entry ? { 'aria-current': 'true' as const } : {})}
                >
                  <code>{subject(e)}</code>
                </button>
              </TableCell>
              <TableCell>
                <Tag tone={states[e.state].tone}>{states[e.state].ko}</Tag>
              </TableCell>
              <TableCell>{e.source === 'agent' ? '에이전트' : '화면'}</TableCell>
              <TableCell wrap>{nameOf(e.project)}</TableCell>
            </TableRow>
          ))}
        </Table>
      )}
      {aside &&
        entry &&
        createPortal(
          <>
            <div className="insp__head">
              <b>바뀐 내용</b>
            </div>
            <div className="insp__body">
              <header className="insp__id">
                <h2>{operations[entry.operation] ?? entry.operation}</h2>
                <p className="insp__en">
                  <span className="ui-mono">{subject(entry)}</span>
                </p>
                <p className="insp__use">
                  {undone
                    ? '저장 전으로 되돌렸습니다.'
                    : held
                      ? '프로젝트에 저장했습니다. 저장 전 모습은 하루 동안 남아 있습니다. 그 전에 프로그램을 끄면 사라집니다.'
                      : states[entry.state].say}
                </p>
                {update && held && (
                  <Button
                    size="s"
                    variant="secondary"
                    onClick={() =>
                      void ask({
                        ...undoAsk(entry.project, entry.id),
                        title: `저장 전으로 되돌리기 · ${nameOf(entry.project)}`,
                      }).catch(() => {})
                    }
                  >
                    저장 전으로 되돌리기
                  </Button>
                )}
                {fromCode && held && (
                  <Button
                    size="s"
                    variant="secondary"
                    onClick={() => {
                      compareWrite(
                        knownWrite(entry.id) ?? {
                          project: entry.project,
                          id: entry.id,
                          time: entry.time,
                          files: entry.files.map((f) => f.path),
                          shifts: entry.from_code?.shifts ?? [],
                        },
                      );
                      control.current?.openScreen('from-code');
                    }}
                  >
                    화면 비교
                  </Button>
                )}
              </header>
              <div className="screen__part">
                {entry.files.length ? (
                  <ChangedFiles
                    key={entry.id}
                    files={entry.files}
                    of={{ project: entry.project, preview: entry.id }}
                  />
                ) : (
                  <Banner type="danger" hasAction="false">
                    바뀐 내용이 없습니다
                  </Banner>
                )}
              </div>
            </div>
          </>,
          aside,
        )}
    </>
  );
}
