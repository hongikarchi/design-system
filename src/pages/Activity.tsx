/* 활동 (docs/SPEC.md, "활동"): every preview and write since the program started, newest first; the chosen one's diff
   stands in the right column. */
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Banner } from '../components/banner/Banner';
import { DiffView } from '../components/diff-view/DiffView';
import { FirstUseEmpty } from '../components/first-use-empty/FirstUseEmpty';
import { Link } from '../components/link/Link';
import { Table, TableCell, TableHead, TableRow } from '../components/table/Table';
import { Tag } from '../components/tag/Tag';
import { api, type ActivityEntry, type OperationName } from '../lib/program/api';
import { getSession } from '../lib/program/session';
import { useLoad } from '../lib/program/use-load';
import { shownFiles } from './ChangeDialog';
import { Failed, Reading, ScreenHead, type ScreenProps } from './ProgramScreen';

const operations: Partial<Record<OperationName, string>> = {
  create_value: '값 추가',
  update_value: '값 바꾸기',
  delete_value: '값 지우기',
  create_part: '부품 추가',
  delete_part: '부품 지우기',
  create_design_system: '디자인 시스템 만들기',
  update_project_map: '대응 파일 저장',
};
const states: Record<
  ActivityEntry['state'],
  { ko: string; tone: 'neutral' | 'ok' | 'warn' | 'danger' | 'info'; say: string }
> = {
  previewed: { ko: '미리 봄', tone: 'info', say: '아직 쓰지 않았습니다.' },
  written: { ko: '씀', tone: 'ok', say: '파일에 썼습니다. 되돌리려면 git을 쓰세요.' },
  expired: { ko: '지남', tone: 'neutral', say: '10분이 지나 쓸 수 없습니다.' },
  stale: { ko: '낡음', tone: 'warn', say: '미리 본 뒤 파일이 바뀌어 쓸 수 없습니다.' },
  refused: { ko: '거절됨', tone: 'danger', say: '쓰는 곳이 있어 아무것도 쓰지 않았습니다.' },
};
const clock = (iso: string) =>
  new Date(iso).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit', hour12: false });
const nameOf = (id: string) => getSession().projects?.find((p) => p.id === id)?.name ?? id;

export default function Activity({ aside }: ScreenProps) {
  const { data, error, again } = useLoad(() => api.list_activity(), 'activity');
  const [chosen, setChosen] = useState<string>();
  useEffect(() => api.events((e) => e.kind !== 'changed' && again()), [again]);
  const entry = data?.find((e) => e.id === chosen) ?? data?.[0];
  return (
    <>
      <ScreenHead>활동</ScreenHead>
      {error ? (
        <Failed error={error} again={again} />
      ) : !data ? (
        <Reading>활동을 읽고 있습니다.</Reading>
      ) : !data.length ? (
        <FirstUseEmpty>
          프로그램을 켠 뒤로 미리보기나 쓰기가 없습니다. 그 전의 기록은 git에 있습니다.
        </FirstUseEmpty>
      ) : (
        <Table
          density="compact"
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
              <TableCell>{operations[e.operation] ?? e.operation}</TableCell>
              <TableCell>
                <Link
                  href="#"
                  onClick={(x) => {
                    x.preventDefault();
                    setChosen(e.id);
                  }}
                  {...(e === entry ? { 'aria-current': 'true' as const } : {})}
                >
                  <code>{e.subject}</code>
                </Link>
              </TableCell>
              <TableCell>
                <Tag tone={states[e.state].tone}>{states[e.state].ko}</Tag>
              </TableCell>
              <TableCell>{e.source === 'agent' ? '에이전트' : '화면'}</TableCell>
              <TableCell>{nameOf(e.project)}</TableCell>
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
                  <span className="ui-mono">{entry.subject}</span>
                </p>
                <p className="insp__use">{states[entry.state].say}</p>
              </header>
              <div className="screen__part">
                {entry.files.length ? (
                  <DiffView
                    key={entry.id}
                    files={shownFiles(entry.files)}
                    layout="unified"
                    uncommittedLabel="커밋하지 않은 변경 있음"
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
