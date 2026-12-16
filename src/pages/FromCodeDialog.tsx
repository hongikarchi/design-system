/* 값 N개 저장 (docs/SPEC.md, "Change dialog", values from code): the change dialog of create_values_from_code. It shows
   only what the person decides on: what shifts, each with 합치지 않기, and the files, each with a tick to leave it out;
   a file's lines open when its row is pressed. 프로젝트에 저장 adds the values and changes the code in one write. */
import { useEffect, useRef, useState } from 'react';
import { Accordion } from '../components/accordion/Accordion';
import { Banner } from '../components/banner/Banner';
import { Button } from '../components/button/Button';
import { ButtonLoading } from '../components/button-loading/ButtonLoading';
import { Checkbox } from '../components/checkbox/Checkbox';
import { Divider } from '../components/divider/Divider';
import { Modal } from '../components/modal/Modal';
import { Skeleton } from '../components/skeleton/Skeleton';
import { Table, TableCell, TableHead, TableRow } from '../components/table/Table';
import { Tag } from '../components/tag/Tag';
import { ValueSwatch } from '../components/value-swatch/ValueSwatch';
import { api, type ApiError, type Preview, type ValueFromCode } from '../lib/program/api';
import { asApiError, getSession, readAgain } from '../lib/program/session';
import { noteWords } from '../lib/program/words';
import { UI } from '../lib/ui/ui';
import { uiIcon } from '../lib/ui/react';
import { ChangedFiles } from './ChangedFiles';
import type { DialogProps } from './dialog';

/** The files shown before the rest fold. */
const SHOWN = 5;

export default function FromCodeDialog({
  open,
  done,
  refused,
  values,
  written,
}: DialogProps & {
  values: ValueFromCode[];
  written(id: string, files: string[], shifts: { from: string; to: string }[]): void;
}) {
  const project = getSession().open?.project.id ?? '';
  const [leaveOut, setLeaveOut] = useState<ReadonlySet<string>>(new Set());
  const [kept, setKept] = useState<ReadonlySet<string>>(new Set());
  const [preview, setPreview] = useState<Preview>();
  const [error, setError] = useState<ApiError>();
  const [readyKey, setReadyKey] = useState<string>();
  const [writing, setWriting] = useState(false);
  const [opened, setOpened] = useState<string>();
  const [round, setRound] = useState(0);
  const turn = useRef(0);
  /* a merge taken back leaves its entry as it is */
  const input = {
    project,
    values: values.map((v) => ({ ...v, merge: v.merge?.filter((m) => !kept.has(m)) })),
    leave_out: [...leaveOut],
  };
  const key = JSON.stringify(input) + round;
  useEffect(() => {
    const mine = (turn.current += 1);
    setError(undefined);
    api.create_values_from_code({ ...input, dry_run: true }).then(
      (p) => {
        if (mine !== turn.current) return;
        setPreview(p);
        setReadyKey(key);
      },
      (e: unknown) => {
        if (mine !== turn.current) return;
        const why = asApiError(e);
        /* A missing head needs a visible explanation even on the first preview. */
        if (!preview && why.code !== 'page_needs_values') refused(why);
        else setError(why);
      },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const write = async () => {
    if (!preview) return;
    setWriting(true);
    try {
      const { files } = await api.create_values_from_code({ ...input, preview: preview.preview });
      await readAgain();
      UI.toast(`값 ${values.length}개를 저장하고 파일 ${files.length}개를 바꿨습니다`, {
        type: 'success',
      });
      written(preview.preview, files, preview.from_code?.shifts ?? []);
      done(true);
    } catch (e) {
      setWriting(false);
      setError(asApiError(e));
    }
  };
  const toggle = (set: ReadonlySet<string>, one: string) => {
    const next = new Set(set);
    if (!next.delete(one)) next.add(one);
    return next;
  };
  const code = preview?.from_code;
  /* the files as the first preview listed them, so that one left out stays in the list to be ticked again */
  const [listed, setListed] = useState<NonNullable<Preview['from_code']>['files']>([]);
  useEffect(() => {
    if (code)
      setListed((was) => [
        ...code.files,
        ...was.filter((f) => !code.files.some((x) => x.path === f.path)),
      ]);
  }, [code]);
  const shifts = values.flatMap((v) =>
    (v.merge ?? []).map((from) => ({
      from,
      to: v.value,
      name: v.name,
      kind: v.kind,
      uses: code?.shifts.find((s) => s.from === from)?.uses,
    })),
  );
  const branch = preview?.branch ?? getSession().open?.project.branch;
  const fileRow = (f: (typeof listed)[number]) => (
    <TableRow
      key={f.path}
      selected={opened === f.path}
      onClick={() => setOpened(opened === f.path ? undefined : f.path)}
    >
      <TableCell onClick={(e) => e.stopPropagation()}>
        <Checkbox
          checked={!leaveOut.has(f.path)}
          onChange={() => setLeaveOut((was) => toggle(was, f.path))}
          aria-label={`${f.path} 바꾸기`}
        />
      </TableCell>
      <TableCell header>
        <button type="button" aria-expanded={opened === f.path}>
          <code>{f.path}</code>
        </button>
      </TableCell>
      <TableCell num>{leaveOut.has(f.path) ? '' : f.uses || ''}</TableCell>
      <TableCell num>{leaveOut.has(f.path) ? '' : f.shifted || ''}</TableCell>
    </TableRow>
  );
  const fileTable = (rows: typeof listed, head: boolean) => (
    <Table
      className="rows rows--from-code"
      density="compact"
      headerRow={
        head ? (
          <>
            <TableHead plain>
              <span className="ui-vh">바꾸기</span>
            </TableHead>
            <TableHead plain>파일</TableHead>
            <TableHead plain num>
              바뀌는 곳
            </TableHead>
            <TableHead plain num>
              조금 달라지는 곳
            </TableHead>
          </>
        ) : undefined
      }
    >
      {rows.map(fileRow)}
    </Table>
  );
  const openedFile = preview?.files.find((f) => f.path === opened);
  if (error?.code === 'page_needs_values')
    return (
      <Modal
        open={open}
        onClose={() => done(false)}
        header="값을 저장할 수 없습니다"
        footer={
          <Button variant="secondary" onClick={() => done(false)}>
            닫기
          </Button>
        }
      >
        <p>{error.message}</p>
        {error.list.map((page) => (
          <code key={page}>{page}</code>
        ))}
      </Modal>
    );
  const notes =
    preview?.notes.filter((n) => n.code !== 'placeholders_go' && n.code !== 'design_doc') ?? [];
  return (
    <Modal
      open={open}
      size="l"
      onClose={() => !writing && done(false)}
      header={
        <>
          값 {values.length}개 저장{' '}
          {branch && (
            <Tag>
              {uiIcon('branch', 's')}
              {branch}
            </Tag>
          )}
        </>
      }
      footer={
        <>
          <Button variant="secondary" disabled={writing} onClick={() => done(false)}>
            취소
          </Button>
          {error?.code === 'page_excluded' ? null : error &&
            error.code !== 'invalid_value' &&
            error.code !== 'value_exists' ? (
            <Button variant="primary" onClick={() => setRound((n) => n + 1)}>
              다시 미리보기
            </Button>
          ) : (
            <ButtonLoading
              variant="primary"
              state={writing ? 'loading' : 'default'}
              busyLabel="저장 중"
              disabled={!preview || readyKey !== key || !!error}
              data-write
              onClick={() => void write()}
            >
              프로젝트에 저장
            </ButtonLoading>
          )}
        </>
      }
    >
      <p>
        {getSession().open?.state === 'locked'
          ? '디자인 시스템을 새로 만들어 값을 저장하고'
          : '값을 저장하고'}
        , 아래 파일이 그 값을 쓰도록 바꿉니다.
      </p>
      {error && (
        <Banner
          type="danger"
          ground="tinted"
          closable="false"
          hasAction="false"
          detail={error.list.join(', ') || undefined}
        >
          {error.code === 'preview_stale'
            ? '읽은 뒤 코드가 바뀌었습니다. 다시 미리보세요'
            : `${error.message} 아무것도 저장하지 않았습니다.`}
        </Banner>
      )}
      {!preview ? (
        error ? null : (
          <>
            <Skeleton shape="text" />
            <Skeleton shape="block" aria-hidden />
          </>
        )
      ) : (
        <>
          {shifts.length > 0 && (
            <>
              <Divider type="label">합쳐서 조금 달라지는 곳</Divider>
              <Table
                density="compact"
                headerRow={
                  <>
                    <TableHead plain>지금</TableHead>
                    <TableHead plain>바뀐 뒤</TableHead>
                    <TableHead plain>이름</TableHead>
                    <TableHead plain num>
                      쓴 곳
                    </TableHead>
                    <TableHead plain>
                      <span className="ui-vh">합치기</span>
                    </TableHead>
                  </>
                }
              >
                {shifts.map((s) => {
                  const off = kept.has(s.from);
                  return (
                    <TableRow key={s.from}>
                      <TableCell>
                        <span className="screen__value">
                          <ValueSwatch kind={s.kind} size="s" value={s.from} />
                          <code>{s.from}</code>
                        </span>
                      </TableCell>
                      <TableCell>
                        {off ? (
                          '그대로'
                        ) : (
                          <span className="screen__value">
                            <ValueSwatch kind={s.kind} size="s" value={s.to} />
                            <code>{s.to}</code>
                          </span>
                        )}
                      </TableCell>
                      <TableCell>{off ? '' : <code>{s.name}</code>}</TableCell>
                      <TableCell num>{s.uses ?? ''}</TableCell>
                      <TableCell>
                        <Button
                          size="s"
                          variant="secondary"
                          onClick={() => setKept((was) => toggle(was, s.from))}
                        >
                          {off ? '합치기' : '합치지 않기'}
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </Table>
            </>
          )}
          <Divider type="label">바뀌는 파일 {listed.length - leaveOut.size}</Divider>
          {listed.length > 0 && fileTable(listed.slice(0, SHOWN), true)}
          {openedFile && (
            <ChangedFiles files={[openedFile]} of={{ project, preview: preview.preview }} />
          )}
          {listed.length > SHOWN && (
            <Accordion header={<>파일 {listed.length - SHOWN}개 더 보기</>}>
              {fileTable(listed.slice(SHOWN), false)}
            </Accordion>
          )}
          {notes.map((n, i) => (
            <p key={i} className="screen__note">
              {noteWords(n)}
            </p>
          ))}
        </>
      )}
    </Modal>
  );
}
