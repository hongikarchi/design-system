/* 디자인 시스템에 넣기 (docs/SPEC.md, "코드에서 찾기"): a name and a group for each value found in the code, then one
   preview and one write per value, in turn. What does not fit is said at the value it is about. */
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '../components/button/Button';
import { Modal } from '../components/modal/Modal';
import { Select } from '../components/select/Select';
import { TextField } from '../components/text-field/TextField';
import { ValueSwatch } from '../components/value-swatch/ValueSwatch';
import { steps, type Ask } from '../lib/catalog/project-view';
import { api, type CodeValue, type Group } from '../lib/program/api';
import { asApiError, getSession, groups } from '../lib/program/session';
import { keyOf } from './FromCode';

interface Entry {
  found: CodeValue;
  name: string;
  group: Group;
  file?: string;
  error?: string;
  files: string[];
}

export default function KeepValues({
  values,
  ask,
  onKept,
  onClose,
}: {
  values: CodeValue[];
  ask(what: Ask): Promise<boolean>;
  onKept(value: CodeValue): void;
  onClose(): void;
}) {
  const [entries, setEntries] = useState<Entry[]>(() =>
    values.map((found) => ({ found, name: `--${found.kind}-`, group: found.kind, files: [] })),
  );
  const [asking, setAsking] = useState(false);
  const put = (found: CodeValue, more: Partial<Entry>) =>
    setEntries((all) => all.map((e) => (e.found === found ? { ...e, ...more } : e)));
  const run = async () => {
    setAsking(true);
    for (const [i, e] of entries.entries()) {
      try {
        const did = await ask({
          kind: 'write',
          title: `${e.name.trim()} 추가 (${i + 1}/${entries.length})`,
          ...steps(api.create_value, {
            project: getSession().open!.project.id,
            name: e.name.trim(),
            value: e.found.value,
            group: e.group,
            ...(e.file ? { file: e.file } : {}),
          }),
        });
        /* 취소 stops here: what is left stays in the list */
        if (!did) return setAsking(false);
      } catch (why) {
        const { code, message, list } = asApiError(why);
        put(
          e.found,
          code === 'file_required' ? { files: list, file: list[0] } : { error: message },
        );
        return setAsking(false);
      }
      onKept(e.found);
      setEntries((all) => all.filter((x) => x.found !== e.found));
    }
    onClose();
  };
  const ready = entries.every((e) => e.name.trim() && e.name !== `--${e.found.kind}-`);
  /* beside the page's other dialogs, out of the screen that scrolls */
  return createPortal(
    <Modal
      open={!asking}
      size="m"
      onClose={onClose}
      header="디자인 시스템에 넣기"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            취소
          </Button>
          <Button variant="primary" disabled={!ready} onClick={() => void run()}>
            미리보기{entries.length > 1 ? ` (1/${entries.length})` : ''}
          </Button>
        </>
      }
    >
      {entries.map((e) => (
        <fieldset key={keyOf(e.found)} className="screen__entry">
          <legend className="screen__value">
            <ValueSwatch kind={e.found.kind} size="s" value={e.found.value} />
            <code>{e.found.value}</code>
          </legend>
          <TextField
            label="이름"
            value={e.name}
            spellCheck={false}
            state={e.error ? 'error' : 'default'}
            helperText={e.error}
            onChange={(x) => put(e.found, { name: x.target.value, error: undefined })}
          />
          <Select
            label="묶음"
            options={groups.map((g) => ({ value: g.id, label: g.ko }))}
            value={e.group}
            onChange={(to) => put(e.found, { group: to as Group, error: undefined })}
          />
          {e.files.length > 0 && (
            <Select
              label="값 파일"
              options={e.files.map((f) => ({ value: f, label: f }))}
              value={e.file}
              onChange={(file) => put(e.found, { file })}
            />
          )}
        </fieldset>
      ))}
    </Modal>,
    document.getElementById('dialogs')!,
  );
}
