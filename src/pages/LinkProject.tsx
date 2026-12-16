/* 프로젝트 연결 (docs/SPEC.md, "프로젝트 연결"): the folder to link, typed as a path; the repository's web part when it
   has several; and what is wrong with the folder, at the field. */
import { useState } from 'react';
import { Banner } from '../components/banner/Banner';
import { Button } from '../components/button/Button';
import { ButtonLoading } from '../components/button-loading/ButtonLoading';
import { Modal } from '../components/modal/Modal';
import { Radio } from '../components/radio/Radio';
import { TextField } from '../components/text-field/TextField';
import { api, type ApiError } from '../lib/program/api';
import { asApiError, getSession, readProjects } from '../lib/program/session';
import { inWindow, pickFolder } from '../lib/program/shell';
import type { DialogProps } from './dialog';

export default function LinkProject({ open, done, control }: DialogProps) {
  const [path, setPath] = useState('');
  const [error, setError] = useState<ApiError>();
  const [part, setPart] = useState<string>();
  const [busy, setBusy] = useState(false);
  const parts = error?.code === 'part_required' ? error.list : [];
  const linked = error?.code === 'already_linked' ? error.list[0] : undefined;
  const wrong = error && !parts.length && !linked ? error.message : undefined;
  const lead = (id: string) => {
    done(true);
    control.current?.openProject(id);
  };
  const link = async () => {
    setBusy(true);
    try {
      const project = await api.create_project({ path, ...(parts.length ? { part } : {}) });
      await readProjects();
      lead(project.id);
    } catch (e) {
      const why = asApiError(e);
      setError(why);
      if (why.code === 'part_required') setPart(why.list[0]);
      setBusy(false);
    }
  };
  const pick = async () => {
    const folder = await pickFolder();
    if (folder === null) return;
    setPath(folder);
    setError(undefined);
  };
  return (
    <Modal
      open={open}
      size="m"
      onClose={() => done(false)}
      header="프로젝트 연결"
      footer={
        <>
          <Button variant="secondary" onClick={() => done(false)}>
            취소
          </Button>
          <ButtonLoading
            variant="primary"
            state={busy ? 'loading' : 'default'}
            busyLabel="연결하는 중"
            disabled={!path.trim() || !!wrong || !!linked}
            onClick={() => void link()}
          >
            연결
          </ButtonLoading>
        </>
      }
    >
      <TextField
        label="폴더"
        value={path}
        placeholder="/work/my-site"
        spellCheck={false}
        state={wrong ? 'error' : 'default'}
        helperText={wrong ?? 'Git으로 관리하는 프로젝트 폴더나 그 안의 웹 폴더를 고르세요.'}
        onChange={(e) => {
          setPath(e.target.value);
          setError(undefined);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && path.trim() && !busy && !wrong && !linked) void link();
        }}
      />
      {inWindow() && (
        <div>
          <Button variant="secondary" onClick={() => void pick()}>
            폴더 고르기
          </Button>
        </div>
      )}
      {parts.length > 0 && (
        <fieldset>
          <legend>{error!.message} 하나를 고르세요</legend>
          {parts.map((p) => (
            <Radio key={p} name="part" checked={p === part} onChange={() => setPart(p)}>
              <code>{p}/</code>
            </Radio>
          ))}
        </fieldset>
      )}
      {linked && (
        <Banner type="info" hasAction="true" action="열기" onAction={() => lead(linked)}>
          {error!.message}: {getSession().projects?.find((p) => p.id === linked)?.name ?? linked}
        </Banner>
      )}
    </Modal>
  );
}
