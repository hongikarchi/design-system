/* 변경 미리보기 (docs/SPEC.md, "Change dialog"): every write made on the page passes through it. It asks the operation
   for the preview, shows what would change, and writes exactly that on 프로젝트에 저장. */
import { useEffect, useRef, useState } from 'react';
import { Banner } from '../components/banner/Banner';
import { Button } from '../components/button/Button';
import { ButtonLoading } from '../components/button-loading/ButtonLoading';
import { Divider } from '../components/divider/Divider';
import { List, ListItem } from '../components/list/List';
import { Modal } from '../components/modal/Modal';
import { Select } from '../components/select/Select';
import { Skeleton } from '../components/skeleton/Skeleton';
import { Tag } from '../components/tag/Tag';
import type { WriteAsk } from '../lib/catalog/project-view';
import type { ApiError, Note, Preview } from '../lib/program/api';
import { asApiError, getSession, readAgain } from '../lib/program/session';
import { noteWords } from '../lib/program/words';
import { UI } from '../lib/ui/ui';
import { uiIcon } from '../lib/ui/react';
import { ChangedFiles, KeptFiles } from './ChangedFiles';
import type { DialogProps } from './dialog';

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
  /* the value file, once the operation asked which */
  const [file, setFile] = useState<string>();
  /* a preview that comes at once is shown at once: no flash of grey bars before it */
  const [late, setLate] = useState(false);
  const closed = useRef(false);
  const make = () => {
    setPreview(undefined);
    setError(undefined);
    what.preview(file).then(
      (p) => !closed.current && setPreview(p),
      (e: unknown) => {
        if (closed.current) return;
        const why = asApiError(e);
        /* what uses it is listed here, the value file is chosen here, and an older version of the preset is brought up
           from here; any other refusal is said where it was asked */
        if (what.action === 'undo') setError(why);
        else if (why.code === 'in_use' || (why.code === 'older_version' && what.update))
          setError(why);
        else if (why.code === 'file_required' && what.takesFile) {
          setError(why);
          setFile(why.list[0]);
        } else refused(why);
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
      const { files } = await what.write(preview!.preview, file);
      await readAgain();
      UI.toast(`프로젝트에 저장했습니다. 파일 ${files.length}개가 바뀌었습니다.`, {
        type: 'success',
      });
      done(true);
    } catch (e) {
      setWriting(false);
      setError(asApiError(e));
    }
  };
  /* what a person has to do, or would miss under many files, stands before them; the other notes under them */
  const noteOf = (code: Note['code']) => preview?.notes.find((note) => note.code === code);
  const twice = noteOf('fonts_twice');
  const fresh = noteOf('new_parts');
  const restored = noteOf('restored_values');
  const others =
    preview?.notes.filter((note) => note !== twice && note !== fresh && note !== restored) ?? [];
  const lead = (to: () => void) => () => {
    done(false);
    to();
  };
  if (!preview && !error && !late) return null;
  const inUse = error?.code === 'in_use';
  const choosing = error?.code === 'file_required';
  const older = error?.code === 'older_version';
  const of = {
    project: what.project ?? getSession().open?.project.id ?? '',
    preview: preview?.preview ?? '',
  };
  const gone = error?.code === 'preview_stale' || error?.code === 'preview_unknown';
  const also = preview ? [...preview.also.values, ...preview.also.parts] : [];
  const undo = what.action === 'undo';
  const blocked = undo && error && !preview;
  const files = preview?.files ?? [];
  const supporting =
    what.action === 'part' &&
    [
      files.some((f) => getSession().open?.details?.value_files.includes(f.path)) && '값 파일',
      files.some((f) => /\.(woff2?|ttf|otf)$/i.test(f.path)) && '글꼴',
      noteOf('comes_with') && '다른 부품',
    ]
      .filter(Boolean)
      .join(', ');
  const added = files.filter((f) => f.change === 'added').length;
  const removed = files.filter((f) => f.change === 'deleted').length;
  const branch = preview ? preview.branch : !what.project && getSession().open?.project.branch;
  return (
    <Modal
      open={open}
      size="l"
      onClose={close}
      header={
        <>
          {inUse
            ? `지울 수 없습니다: ${what.title}`
            : older
              ? `새 버전이 먼저입니다: ${what.title}`
              : `변경 미리보기 · ${what.title}`}{' '}
          {branch && (
            <Tag>
              {uiIcon('branch', 's')}
              {branch}
            </Tag>
          )}
        </>
      }
      footer={
        inUse || blocked ? (
          <Button variant="secondary" onClick={close}>
            닫기
          </Button>
        ) : older ? (
          <>
            <Button variant="secondary" onClick={close}>
              취소
            </Button>
            <Button variant="primary" onClick={lead(() => what.update?.())}>
              프리셋 새 버전 받기
            </Button>
          </>
        ) : (
          <>
            <Button variant="secondary" disabled={writing} onClick={close}>
              취소
            </Button>
            {gone || choosing ? (
              <Button variant="primary" onClick={make}>
                {choosing ? '미리보기' : '다시 미리보기'}
              </Button>
            ) : (
              <ButtonLoading
                variant={what.danger ? 'danger' : 'primary'}
                state={writing ? 'loading' : 'default'}
                busyLabel={undo ? '되돌리는 중' : '저장 중'}
                disabled={!preview}
                data-write
                onClick={() => void write()}
              >
                {undo ? '이전 상태로 되돌리기' : '프로젝트에 저장'}
              </ButtonLoading>
            )}
          </>
        )
      }
    >
      {choosing && (
        <Select
          label="새 값을 넣을 파일"
          options={error.list.map((f) => ({ value: f, label: f }))}
          value={file}
          onChange={setFile}
        />
      )}
      {error && !inUse && !choosing && !older && (
        <Banner
          type="danger"
          ground="tinted"
          hasAction="false"
          detail={error.list.join(', ') || undefined}
        >
          {blocked
            ? error.code === 'preview_stale'
              ? '저장 후 파일이 바뀌어 되돌릴 수 없습니다.'
              : error.code === 'preview_unknown'
                ? '저장 전 파일이 남아 있지 않아 되돌릴 수 없습니다.'
                : error.message
            : error.code === 'preview_stale'
              ? '미리 본 뒤 파일이 바뀌었습니다. 다시 미리 본 뒤 저장하세요.'
              : error.code === 'preview_unknown'
                ? '미리보기 시간이 지났습니다. 다시 미리 본 뒤 10분 안에 저장하세요.'
                : `${error.message} 아무것도 저장하지 않았습니다.`}
        </Banner>
      )}
      {older ? (
        <>
          <p>{error.message}</p>
          <List density="compact">
            {error.list.map((name) => (
              <ListItem key={name} trailing={null} meta="이전 버전">
                <code>{name}</code>
              </ListItem>
            ))}
          </List>
        </>
      ) : inUse ? (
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
          {what.action === 'update' && (
            <p>
              직접 고친 값과 파일은 그대로 남습니다. 손대지 않은 프리셋 파일이 바뀌어 화면 모양이
              달라질 수 있습니다.
            </p>
          )}
          {restored && <p>{noteWords(restored)}</p>}
          {twice && (
            <Banner type="warn" ground="tinted" hasAction="false" detail={twice.list.join(', ')}>
              {noteWords({ ...twice, list: [] })}
            </Banner>
          )}
          {fresh && (
            <>
              <Divider type="label">새 부품 {fresh.list.length}</Divider>
              <p className="screen__note" data-new-parts>
                {noteWords({ ...fresh, list: fresh.list.map(partName) })}
              </p>
            </>
          )}
          {!!preview.kept?.length && (
            <>
              <Divider type="label">그대로 두는 파일 {preview.kept.length}</Divider>
              <p className="screen__note">파일을 누르면 새 버전과 다른 곳이 보입니다.</p>
              <KeptFiles files={preview.kept} of={of} />
            </>
          )}
          {supporting && (
            <p className="screen__note">이 부품에 필요한 {supporting}도 함께 저장합니다.</p>
          )}
          {undo && files.length > 0 && (
            <p>
              파일 {files.length - removed}개를 복구하고 새로 만든 파일 {removed}개를 지웁니다.
            </p>
          )}
          <Divider type="label">
            {!undo && files.length > 5
              ? [
                  added && `새 파일 ${added}개`,
                  files.length - added - removed > 0 &&
                    `기존 파일 수정 ${files.length - added - removed}개`,
                  removed && `삭제 ${removed}개`,
                ]
                  .filter(Boolean)
                  .join(' · ')
              : `바뀌는 파일 ${files.length}`}
          </Divider>
          <ChangedFiles files={preview.files} of={of} />
          {others.map((note, i) => (
            <p key={i} className="screen__note">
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
      ) : choosing || blocked ? null : (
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
      같은 프로젝트에서 다른 저장 작업이 끝나기를 기다리고 있습니다
    </Banner>
  ) : null;
}
