/* 코드에서 찾기 (docs/SPEC.md, "코드에서 찾기"): the literal values and the components in the project's code. The values
   used often come ticked with a suggested name; 고른 값 N개 확인 opens the one change dialog that puts them in and
   changes the code (FromCodeDialog.tsx); 화면 비교 follows (Compare.tsx). */
import { useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { Accordion } from '../components/accordion/Accordion';
import { Badge } from '../components/badge/Badge';
import { Button } from '../components/button/Button';
import { Checkbox } from '../components/checkbox/Checkbox';
import { FilterChips } from '../components/filter-chips/FilterChips';
import { FirstUseEmpty } from '../components/first-use-empty/FirstUseEmpty';
import { NoFilterResults } from '../components/no-filter-results/NoFilterResults';
import { ProgressBar } from '../components/progress-bar/ProgressBar';
import { SegmentedControl } from '../components/segmented-control/SegmentedControl';
import { Table, TableCell, TableHead, TableRow } from '../components/table/Table';
import { TextField } from '../components/text-field/TextField';
import { TopTabs } from '../components/top-tabs/TopTabs';
import { ValueSwatch } from '../components/value-swatch/ValueSwatch';
import { api, type CodePart, type CodeValue, type ValueFromCode } from '../lib/program/api';
import { comparing, compareWrite } from '../lib/program/compare-target';
import { useUndo } from '../lib/program/undo-ends';
import { useUnsaved } from '../lib/program/unsaved';
import { useLoad } from '../lib/program/use-load';
import Compare from './Compare';
import { Failed, ScreenHead, type ScreenProps } from './ProgramScreen';

export const kinds: Record<CodeValue['kind'], string> = {
  color: '색',
  type: '글자 크기',
  space: '간격',
};
export const keyOf = (v: CodeValue) => `${v.kind} ${v.value}`;
/** Entries used this often come ticked. */
const OFTEN = 5;
const uses: Record<keyof CodeValue['use'], string> = {
  text: '글자',
  ground: '배경',
  line: '선',
  inner: '안쪽 여백',
  outer: '바깥 여백',
  gap: '사이',
  type: '글자 크기',
};
/** The two most common uses, in words. */
const useWords = (v: CodeValue) =>
  Object.entries(v.use)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 2)
    .map(([u]) => uses[u as keyof typeof uses])
    .join(', ');
const size = (v: CodeValue) => parseFloat(v.value) || 0;
type NearChoice = 'stay' | 'merge' | 'own';

export default function FromCode(props: ScreenProps) {
  const write = useSyncExternalStore(comparing.subscribe, comparing.get);
  /* the program lets go of the pages as they were together with the undo */
  const held = useUndo(write?.time);
  if (write && held && write.project === props.open.project.id)
    return <Compare {...props} write={write} done={() => compareWrite(null)} />;
  return <Find {...props} />;
}

function Find({ open, ask, aside }: ScreenProps) {
  const project = open.project.id;
  const found = useLoad(
    () =>
      Promise.all([api.list_code_values({ project }), api.list_code_parts({ project })]).then(
        ([values, parts]) => ({ values, parts }),
      ),
    project,
  );
  const [tab, setTab] = useState('values');
  /* what the person changed of the suggestion: ticks, names, near entries */
  const [ticks, setTicks] = useState<ReadonlyMap<string, boolean>>(new Map());
  const [names, setNames] = useState<ReadonlyMap<string, string>>(new Map());
  const [near, setNear] = useState<ReadonlyMap<string, NearChoice>>(new Map());
  useUnsaved(ticks.size + names.size + near.size > 0);
  const [shownKinds, setShownKinds] = useState(Object.keys(kinds));
  const [chosen, setChosen] = useState<string>();
  const { data } = found;
  const all = data?.values.values ?? [];
  const values = all.filter((v) => shownKinds.includes(v.kind));
  const suggested = (v: CodeValue) => !v.in_script && v.where.length >= OFTEN;
  const ticked = (v: CodeValue) => ticks.get(keyOf(v)) ?? suggested(v);
  const nameOf = (v: CodeValue) => names.get(keyOf(v)) ?? v.name;
  const choiceOf = (n: CodeValue) => near.get(keyOf(n)) ?? 'stay';
  /* what is put back to the suggestion is no change */
  const set = <T,>(map: ReadonlyMap<string, T>, key: string, to: T, suggestion: T) => {
    const next = new Map(map).set(key, to);
    if (to === suggestion) next.delete(key);
    return next;
  };
  /* the values asked for: the ticked entries, with the near ones merged, and those kept on their own */
  const chosenValues = all.filter(ticked);
  const asked: ValueFromCode[] = chosenValues.flatMap((v) => [
    {
      kind: v.kind,
      value: v.value,
      name: nameOf(v),
      group: v.kind,
      merge: (v.near ?? []).filter((n) => choiceOf(n) === 'merge').map((n) => n.value),
    },
    ...(v.near ?? [])
      .filter((n) => choiceOf(n) === 'own')
      .map((n) => ({ kind: n.kind, value: n.value, name: nameOf(n), group: n.kind })),
  ]);
  /* a name that does not fit is said at its field, before the dialog opens */
  const wrong = new Map<string, string>();
  const seen = new Set<string>();
  for (const one of asked) {
    const key = `${one.kind} ${one.value}`;
    if (!/^--[a-z][\w-]*$/i.test(one.name)) wrong.set(key, '--로 시작하고 글자, 숫자, -만 씁니다');
    else if (seen.has(one.name)) wrong.set(key, '같은 이름이 또 있습니다');
    else if (open.values.some((v) => v.name === one.name)) wrong.set(key, '이미 있는 이름입니다');
    seen.add(one.name);
  }
  const often = values.filter((v) => !v.in_script && v.where.length >= OFTEN);
  const seldom = values.filter((v) => !v.in_script && v.where.length < OFTEN);
  const inScripts = values.filter((v) => v.in_script);
  const parts = data?.parts.parts ?? [];
  const value = values.find((v) => keyOf(v) === chosen) ?? often[0] ?? values[0];
  const part = parts.find((p) => p.file === chosen) ?? parts[0];
  const skipped = (tab === 'values' ? data?.values : data?.parts)?.skipped ?? [];
  const confirm = () =>
    void ask({
      kind: 'from-code',
      values: asked,
      written: (id, files, shifts) =>
        compareWrite({ project, id, time: new Date().toISOString(), files, shifts }),
    }).catch(() => {});
  const head = (
    <ScreenHead
      note={
        tab === 'values' && often.length > 0
          ? `${OFTEN}곳 이상에서 쓴 값을 미리 골라 두었습니다.`
          : undefined
      }
      action={
        tab === 'values' &&
        all.length > 0 && (
          <Button
            variant="primary"
            size="s"
            disabled={!asked.length || wrong.size > 0}
            onClick={confirm}
          >
            고른 값 {asked.length}개 확인
          </Button>
        )
      }
    >
      코드에서 찾기
    </ScreenHead>
  );
  if (found.error)
    return (
      <>
        {head}
        <Failed error={found.error} again={found.again} />
      </>
    );
  if (!data)
    return (
      <>
        {head}
        <ProgressBar type="indeterminate">
          코드를 읽고 있습니다. 코드가 클수록 오래 걸립니다. 그동안 다른 화면으로 가도 됩니다.
        </ProgressBar>
      </>
    );
  const rows = (list: CodeValue[]) => (
    <ValueRows
      values={list}
      current={value}
      ticked={ticked}
      tick={(v) => setTicks((was) => set(was, keyOf(v), !ticked(v), suggested(v)))}
      nameOf={nameOf}
      rename={(v, to) => setNames((was) => set(was, keyOf(v), to, v.name))}
      wrong={wrong}
      setChosen={setChosen}
    />
  );
  return (
    <>
      {head}
      <TopTabs
        listLabel="찾은 것"
        selected={tab}
        onSelectedChange={setTab}
        tabs={[
          { id: 'values', label: '값', count: all.length },
          { id: 'parts', label: '컴포넌트', count: parts.length },
        ]}
      >
        <div className="screen__stack">
          {tab === 'values' ? (
            !all.length ? (
              <FirstUseEmpty>값 파일 밖에서 쓴 색, 글자 크기, 간격이 없습니다.</FirstUseEmpty>
            ) : (
              <>
                <FilterChips
                  aria-label="종류"
                  clearLabel="모두 끄기"
                  options={Object.entries(kinds).map(([id, label]) => ({ value: id, label }))}
                  value={shownKinds}
                  onChange={setShownKinds}
                />
                {(Object.keys(kinds) as CodeValue['kind'][]).map((kind) => {
                  const these = often
                    .filter((v) => v.kind === kind)
                    .sort((a, b) =>
                      kind === 'color' ? b.where.length - a.where.length : size(a) - size(b),
                    );
                  return (
                    these.length > 0 && (
                      <section key={kind} className="screen__stack" data-kind={kind}>
                        <h3 className="screen__sub">{kinds[kind]}</h3>
                        {rows(these)}
                      </section>
                    )
                  );
                })}
                {seldom.length > 0 && (
                  <Accordion
                    key={often.length ? 'more' : 'only'}
                    defaultExpanded={often.length ? 'false' : 'true'}
                    header={
                      <>
                        {OFTEN - 1}곳 이하에서 쓴 값 {seldom.length}개
                      </>
                    }
                  >
                    {rows(seldom)}
                  </Accordion>
                )}
                {inScripts.length > 0 && (
                  <section className="screen__stack" data-found="scripts">
                    <h3 className="screen__sub">
                      스크립트에서 찾음 <Badge tone="neutral">{inScripts.length}</Badge>
                    </h3>
                    <p className="screen__note">
                      스타일이 아닌 코드에 적힌 값이라 색이나 글자 크기가 아닐 수도 있습니다. 넣어도
                      코드는 바꾸지 않습니다.
                    </p>
                    {rows(inScripts)}
                  </section>
                )}
                {!values.length && (
                  <NoFilterResults
                    action={
                      <Button
                        variant="secondary"
                        size="s"
                        onClick={() => setShownKinds(Object.keys(kinds))}
                      >
                        종류 모두 보기
                      </Button>
                    }
                  >
                    고른 종류가 없습니다
                  </NoFilterResults>
                )}
              </>
            )
          ) : !parts.length ? (
            <FirstUseEmpty>부품 밖에서 만든 컴포넌트가 없습니다.</FirstUseEmpty>
          ) : (
            <>
              <p className="screen__note">
                컴포넌트를 부품으로 만드는 일은 에이전트가 프로젝트의 코드에서 합니다. 만든 부품은
                부품 화면에 나타납니다.
              </p>
              <PartRows parts={parts} current={part} setChosen={setChosen} />
            </>
          )}
          {skipped.length > 0 && (
            <p className="screen__note">
              읽지 않은 파일 (1 MB가 넘거나 코드에 잘못된 곳이 있음):{' '}
              <code>{skipped.join(', ')}</code>
            </p>
          )}
        </div>
      </TopTabs>
      {aside &&
        (tab === 'values' ? value : part) &&
        createPortal(
          <>
            <div className="insp__head">
              <b>{tab === 'values' ? '살펴보는 값' : '쓴 곳'}</b>
            </div>
            <div className="insp__body">
              {tab === 'values' && value && (
                <>
                  <header className="insp__id">
                    <h2 className="screen__name">{nameOf(value)}</h2>
                    <p className="insp__en screen__value">
                      <ValueSwatch kind={value.kind} size="s" value={value.value} />
                      <code className="ui-mono">{value.value}</code>
                    </p>
                  </header>
                  {!!value.near?.length && (
                    <section className="proj__sec">
                      <h3>비슷한 값</h3>
                      <p className="screen__note">
                        똑같은 값이 아닙니다. 합치면 그 값을 쓴 곳이 조금 달라집니다.
                      </p>
                      {value.near.map((n) => (
                        <div key={n.value} className="screen__near">
                          <span className="screen__split">
                            <span className="screen__value">
                              <ValueSwatch kind={n.kind} size="s" value={n.value} />
                              <code className="ui-mono">{n.value}</code>
                            </span>
                            <span className="screen__note">{n.where.length}곳</span>
                          </span>
                          <SegmentedControl
                            size="s"
                            aria-label={`${n.value}을 어떻게 할지`}
                            value={choiceOf(n)}
                            onChange={(to) =>
                              setNear((was) => set(was, keyOf(n), to as NearChoice, 'stay'))
                            }
                            options={[
                              { value: 'stay', label: '그대로 두기' },
                              { value: 'merge', label: '합치기' },
                              { value: 'own', label: '따로 넣기' },
                            ]}
                          />
                        </div>
                      ))}
                    </section>
                  )}
                  <Places files={value.where} />
                </>
              )}
              {tab === 'parts' && part && <Places files={part.used_by} />}
            </div>
          </>,
          aside,
        )}
    </>
  );
}

/** Where the chosen row is used: each file with how many times. */
function Places({ files }: { files: string[] }) {
  const counts = new Map<string, number>();
  for (const at of files) {
    const file = at.replace(/:\d+$/, '');
    counts.set(file, (counts.get(file) ?? 0) + 1);
  }
  return (
    <section className="proj__sec">
      <h3>쓴 곳</h3>
      <ul className="proj__files ui-mono">
        {[...counts]
          .sort((a, b) => b[1] - a[1])
          .map(([file, n]) => (
            <li key={file} className="screen__split">
              <span>{file}</span>
              <span>{n}</span>
            </li>
          ))}
      </ul>
    </section>
  );
}

function ValueRows({
  values,
  current,
  ticked,
  tick,
  nameOf,
  rename,
  wrong,
  setChosen,
}: {
  values: CodeValue[];
  current?: CodeValue;
  ticked(v: CodeValue): boolean;
  tick(v: CodeValue): void;
  nameOf(v: CodeValue): string;
  rename(v: CodeValue, to: string): void;
  wrong: ReadonlyMap<string, string>;
  setChosen(key: string): void;
}) {
  const all = values.every(ticked);
  return (
    <Table
      className="rows rows--values"
      density="compact"
      scroll="page"
      headerRow={
        <>
          <th>
            <span className="ui-table__label">
              <Checkbox
                checked={all}
                indeterminate={!all && values.some(ticked)}
                onChange={() => values.filter((v) => ticked(v) === all).forEach(tick)}
                aria-label="모두 고르기"
              />
            </span>
          </th>
          <TableHead plain>견본</TableHead>
          <TableHead plain>이름</TableHead>
          <TableHead plain>값</TableHead>
          <TableHead plain>쓰임</TableHead>
          <TableHead plain num>
            쓴 곳
          </TableHead>
          <TableHead plain>비슷한 값</TableHead>
        </>
      }
    >
      {values.map((v) => {
        const key = keyOf(v);
        return (
          <TableRow key={key} selected={v === current} onClick={() => setChosen(key)}>
            <TableCell onClick={(e) => e.stopPropagation()}>
              <Checkbox
                checked={ticked(v)}
                onChange={() => tick(v)}
                aria-label={`${v.value} 고르기`}
              />
            </TableCell>
            <TableCell>
              <ValueSwatch kind={v.kind} size="s" value={v.value} />
            </TableCell>
            <TableCell onClick={(e) => e.stopPropagation()}>
              <TextField
                aria-label={`${v.value}의 이름`}
                value={nameOf(v)}
                spellCheck={false}
                disabled={!ticked(v)}
                state={wrong.has(key) ? 'error' : 'default'}
                helperText={wrong.get(key)}
                onFocus={() => setChosen(key)}
                onChange={(e) => rename(v, e.target.value)}
              />
            </TableCell>
            <TableCell header>
              <button
                type="button"
                onClick={() => setChosen(key)}
                {...(v === current ? { 'aria-current': 'true' as const } : {})}
              >
                <code>{v.value}</code>
              </button>
            </TableCell>
            <TableCell wrap>{useWords(v)}</TableCell>
            <TableCell num>{v.where.length}</TableCell>
            <TableCell>
              {!!v.near?.length && (
                <span className="screen__value">
                  {v.kind === 'color'
                    ? v.near.map((n) => (
                        <ValueSwatch key={n.value} kind="color" size="s" value={n.value} />
                      ))
                    : v.near.map((n) => n.value).join(', ')}
                </span>
              )}
            </TableCell>
          </TableRow>
        );
      })}
    </Table>
  );
}

/** A row's name: a press on it, or anywhere on its row, chooses the row. */
const Pick = ({ on, now, children }: { on: () => void; now: boolean; children: string }) => (
  <TableCell header>
    <button type="button" onClick={on} {...(now ? { 'aria-current': 'true' as const } : {})}>
      <code>{children}</code>
    </button>
  </TableCell>
);

const PartRows = ({
  parts,
  current,
  setChosen,
}: {
  parts: CodePart[];
  current?: CodePart;
  setChosen: (file: string) => void;
}) => (
  <Table
    className="rows rows--parts"
    density="compact"
    scroll="page"
    headerRow={
      <>
        <TableHead plain>컴포넌트</TableHead>
        <TableHead plain>파일</TableHead>
        <TableHead num plain>
          쓰는 파일
        </TableHead>
      </>
    }
  >
    {parts.map((c) => (
      <TableRow key={c.file} selected={c === current} onClick={() => setChosen(c.file)}>
        <Pick on={() => setChosen(c.file)} now={c === current}>
          {c.name}
        </Pick>
        <TableCell wrap>
          <code>{c.file}</code>
        </TableCell>
        <TableCell num>{c.used_by.length}</TableCell>
      </TableRow>
    ))}
  </Table>
);
