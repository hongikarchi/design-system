/* 변경 미리보기 (docs/SPEC.md, "Change dialog"): every write made on the page passes through it. It asks the operation
   for the preview, shows what would change, and writes exactly that on 쓰기. */
import { useEffect, useRef, useState } from 'react';
import { Banner } from '../components/banner/Banner';
import { Button } from '../components/button/Button';
import { ButtonLoading } from '../components/button-loading/ButtonLoading';
import { DiffView } from '../components/diff-view/DiffView';
import { Divider } from '../components/divider/Divider';
import { List, ListItem } from '../components/list/List';
import { Modal } from '../components/modal/Modal';
import { Skeleton } from '../components/skeleton/Skeleton';
import { Tag } from '../components/tag/Tag';
import type { WriteAsk } from '../lib/catalog/project-view';
import type { ApiError, DiffFile, Preview } from '../lib/program/api';
import { asApiError, getSession, readAgain } from '../lib/program/session';
import { noteWords } from '../lib/program/words';
import { UI } from '../lib/ui/ui';
import { uiIcon } from '../lib/ui/react';
import type { DialogProps } from './dialog';

/** The files of a change as they are drawn: one that is not text says so in place of its lines. */
export const shownFiles = (files: DiffFile[]): DiffFile[] =>
  files.map((f) =>
    f.binary
      ? { ...f, lines: [{ kind: 'gap', text: '글이 아닌 파일이라 줄을 보이지 않습니다' }] }
      : f,
  );
const partName = (id: string) => UI.items.get(id)?.ko ?? id;

export default function ChangeDialog({
  open,
  what,
  done,
  refused,
  control,
}: DialogProps & { what: WriteAsk }) {
  const [preview, setPreview] = useState<Preview>();
  const [error, setError] = useState<ApiError>();
  const [writing, setWriting] = useState(false);
  /* a preview that comes at once is shown at once: no flash of grey bars before it */
  const [late, setLate] = useState(false);
  const closed = useRef(false);
  const make = () => {
    setPreview(undefined);
    setError(undefined);
    what.preview().then(
      (p) => !closed.current && setPreview(p),
      (e: unknown) => {
        if (closed.current) return;
        const why = asApiError(e);
        /* what uses it is listed here; any other refusal is said where it was asked */
        if (why.code === 'in_use') setError(why);
        else refused(why);
      },
    );
  };
  const started = useRef(false);
  useEffect(() => {
    closed.current = false;
    if (!started.current) make();
    started.current = true;
    const timer = setTimeout(() => setLate(true), 150);
    return () => {
      closed.current = true;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const close = () => !writing && done(false);
  const write = async () => {
    setWriting(true);
    try {
      const { files } = await what.write(preview!.preview);
      await readAgain();
      UI.toast(`파일 ${files.length}개를 썼습니다`, { type: 'success' });
      done(true);
    } catch (e) {
      setWriting(false);
      setError(asApiError(e));
    }
  };
  const lead = (to: () => void) => () => {
    done(false);
    to();
  };
  if (!preview && !error && !late) return null;
  const inUse = error?.code === 'in_use';
  const gone = error?.code === 'preview_stale' || error?.code === 'preview_unknown';
  const also = preview ? [...preview.also.values, ...preview.also.parts] : [];
  const branch = preview?.branch ?? getSession().open?.project.branch;
  return (
    <Modal
      open={open}
      size="l"
      onClose={close}
      header={
        <>
          {inUse ? `지울 수 없습니다: ${what.title}` : `변경 미리보기 · ${what.title}`}{' '}
          {branch && (
            <Tag>
              {uiIcon('branch', 's')}
              {branch}
            </Tag>
          )}
        </>
      }
      footer={
        inUse ? (
          <Button variant="secondary" onClick={close}>
            닫기
          </Button>
        ) : (
          <>
            <Button variant="secondary" disabled={writing} onClick={close}>
              취소
            </Button>
            {gone ? (
              <Button variant="primary" onClick={make}>
                다시 미리보기
              </Button>
            ) : (
              <ButtonLoading
                variant={what.danger ? 'danger' : 'primary'}
                state={writing ? 'loading' : 'default'}
                busyLabel="쓰는 중"
                disabled={!preview}
                data-write
                onClick={() => void write()}
              >
                쓰기
              </ButtonLoading>
            )}
          </>
        )
      }
    >
      {error && !inUse && (
        <Banner type="danger" hasAction="false" detail={error.list.join(', ') || undefined}>
          {error.code === 'preview_stale'
            ? '미리 본 뒤 파일이 바뀌어 이 내용은 쓸 수 없습니다'
            : error.code === 'preview_unknown'
              ? '미리보기가 지났습니다. 10분 안에만 쓸 수 있습니다'
              : `${error.message} 아무것도 쓰지 않았습니다.`}
        </Banner>
      )}
      {inUse ? (
        <>
          <p>{error.message} 쓰는 곳을 먼저 바꾸세요.</p>
          <List density="compact">
            {error.list.map((name) =>
              name.startsWith('--') ? (
                <ListItem
                  key={name}
                  meta="값"
                  onClick={lead(() => control.current?.openValue(name))}
                >
                  <code>{name}</code>
                </ListItem>
              ) : name.includes('/') ? (
                <ListItem key={name} trailing={null}>
                  <code>{name}</code>
                </ListItem>
              ) : (
                <ListItem
                  key={name}
                  meta="부품"
                  onClick={lead(() => control.current?.openPart(name))}
                >
                  {partName(name)}
                </ListItem>
              ),
            )}
          </List>
        </>
      ) : preview ? (
        <>
          <Divider type="label">바뀌는 파일 {preview.files.length}</Divider>
          <DiffView
            files={shownFiles(preview.files)}
            layout="unified"
            uncommittedLabel="커밋하지 않은 변경 있음"
          />
          {preview.notes.map((note) => (
            <p key={note.code} className="screen__note">
              {noteWords(note)}
            </p>
          ))}
          {also.length > 0 && (
            <>
              <Divider type="label">같이 바뀌는 것 {also.length}</Divider>
              <List density="compact">
                {also.map((name) => (
                  <ListItem
                    key={name}
                    trailing={null}
                    meta={name.startsWith('--') ? undefined : '부품'}
                  >
                    {name.startsWith('--') ? <code>{name}</code> : partName(name)}
                  </ListItem>
                ))}
              </List>
            </>
          )}
        </>
      ) : (
        <>
          <p>미리보기를 만들고 있습니다.</p>
          <Skeleton shape="text" />
          <Skeleton shape="block" aria-hidden />
        </>
      )}
      {writing && late && <WaitingLine />}
    </Modal>
  );
}

/** A write that takes longer than a moment waits for another one of the same project ("Writing"). */
function WaitingLine() {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setShown(true), 800);
    return () => clearTimeout(timer);
  }, []);
  return shown ? (
    <Banner type="info" hasAction="false">
      같은 프로젝트의 다른 쓰기가 끝나기를 기다리고 있습니다
    </Banner>
  ) : null;
}
