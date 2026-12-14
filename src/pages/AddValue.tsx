/* 값 추가 (docs/SPEC.md, "값"): a name, its group and its value; 미리보기 shows the change, and what does not fit is said
   at the field it is about. */
import { useState } from 'react';
import { Button } from '../components/button/Button';
import { ColorPicker } from '../components/color-picker/ColorPicker';
import { Modal } from '../components/modal/Modal';
import { Select } from '../components/select/Select';
import { TextField } from '../components/text-field/TextField';
import { steps } from '../lib/catalog/project-view';
import { api, type ApiError, type Group } from '../lib/program/api';
import { asApiError, getSession, groups } from '../lib/program/session';
import type { DialogProps } from './dialog';

/** The colours of the open project, for a field that takes a colour or a reference to one. */
export const projectColours = () =>
  (getSession().open?.values ?? [])
    .filter((v) => v.group === 'color')
    /* with what each comes to: the program around the field does not know the project's values */
    .map((v) => ({ name: v.name, value: v.resolved ?? undefined }));
const start = (group: Group) => (group === 'other' ? '--' : `--${group}-`);

export default function AddValue({
  open,
  done,
  ask,
  group: first,
}: DialogProps & { group: Group }) {
  const [group, setGroup] = useState<Group>(first);
  const [name, setName] = useState(start(first));
  const [value, setValue] = useState('');
  const [file, setFile] = useState<string>();
  const [error, setError] = useState<ApiError>();
  const files = error?.code === 'file_required' ? error.list : [];
  const atName = error?.code === 'value_exists' || error?.list[0] === 'name';
  const atValue = error && !atName && !files.length ? error.message : undefined;
  const preview = async () => {
    try {
      const did = await ask({
        kind: 'write',
        title: `${name.trim()} 추가`,
        ...steps(api.create_value, {
          project: getSession().open!.project.id,
          name: name.trim(),
          value: value.trim(),
          group,
          ...(file ? { file } : {}),
        }),
      });
      if (did) done(true);
    } catch (e) {
      const why = asApiError(e);
      setError(why);
      if (why.code === 'file_required') setFile(why.list[0]);
    }
  };
  const field = {
    label: '값',
    value,
    state: atValue ? ('error' as const) : ('default' as const),
    helperText: atValue ?? '직접 값이나 다른 값의 이름(var(--…))',
  };
  const type = (text: string) => {
    setValue(text);
    setError(undefined);
  };
  return (
    <Modal
      open={open}
      size="m"
      onClose={() => done(false)}
      header="값 추가"
      footer={
        <>
          <Button variant="secondary" onClick={() => done(false)}>
            취소
          </Button>
          <Button
            variant="primary"
            disabled={name === start(group) || !name.trim() || !value.trim()}
            onClick={() => void preview()}
          >
            미리보기
          </Button>
        </>
      }
    >
      <TextField
        label="이름"
        value={name}
        spellCheck={false}
        state={atName ? 'error' : 'default'}
        helperText={
          atName
            ? `${error!.message}${error!.code === 'value_exists' ? ' 그 값을 바꾸거나 다른 이름을 쓰세요.' : ''}`
            : '--로 시작하고, 묶음 이름이 앞에 옵니다'
        }
        onChange={(e) => {
          setName(e.target.value);
          setError(undefined);
        }}
      />
      <Select
        label="묶음"
        options={groups.map((g) => ({ value: g.id, label: g.ko }))}
        value={group}
        onChange={(to) => {
          if (name === start(group)) setName(start(to as Group));
          setGroup(to as Group);
          setError(undefined);
        }}
      />
      {group === 'color' ? (
        <ColorPicker {...field} colors={projectColours()} onChange={type} />
      ) : (
        <TextField {...field} spellCheck={false} onChange={(e) => type(e.target.value)} />
      )}
      {files.length > 0 && (
        <Select
          label="값 파일"
          options={files.map((f) => ({ value: f, label: f }))}
          value={file}
          onChange={setFile}
        />
      )}
    </Modal>
  );
}
