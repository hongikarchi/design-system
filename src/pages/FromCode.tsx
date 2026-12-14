/* 코드에서 찾기 (docs/SPEC.md, "코드에서 찾기"): the literal values and the components in the project's code. The rows
   ticked are kept with 디자인 시스템에 넣기 (KeepValues.tsx); where the chosen one is used stands at the right. */
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Badge } from '../components/badge/Badge';
import { Banner } from '../components/banner/Banner';
import { Button } from '../components/button/Button';
import { Checkbox } from '../components/checkbox/Checkbox';
import { FilterChips } from '../components/filter-chips/FilterChips';
import { FirstUseEmpty } from '../components/first-use-empty/FirstUseEmpty';
import { Link } from '../components/link/Link';
import { NoFilterResults } from '../components/no-filter-results/NoFilterResults';
import { ProgressBar } from '../components/progress-bar/ProgressBar';
import { Table, TableCell, TableHead, TableRow } from '../components/table/Table';
import { TopTabs } from '../components/top-tabs/TopTabs';
import { ValueSwatch } from '../components/value-swatch/ValueSwatch';
import { api, type CodePart, type CodeValue } from '../lib/program/api';
import { useLoad } from '../lib/program/use-load';
import KeepValues from './KeepValues';
import { Failed, ScreenHead, type ScreenProps } from './ProgramScreen';

export const kinds: Record<CodeValue['kind'], string> = {
  color: '색',
  type: '글자 크기',
  space: '간격',
};
export const keyOf = (v: CodeValue) => `${v.kind} ${v.value}`;

export default function FromCode({ open, control, ask, aside }: ScreenProps) {
  const project = open.project.id;
  const found = useLoad(
    () =>
      Promise.all([api.list_code_values({ project }), api.list_code_parts({ project })]).then(
        ([values, parts]) => ({ values, parts }),
      ),
    project,
  );
  const [tab, setTab] = useState('values');
  const [ticked, setTicked] = useState<ReadonlySet<string>>(new Set());
  const [shownKinds, setShownKinds] = useState(Object.keys(kinds));
  const [by, setBy] = useState<'count' | 'value'>('count');
  const [chosen, setChosen] = useState<string>();
  const [keeping, setKeeping] = useState(false);
  const { data } = found;
  const values = (data?.values.values ?? [])
    .filter((v) => shownKinds.includes(v.kind))
    .sort((a, b) =>
      by === 'count' ? b.where.length - a.where.length : a.value.localeCompare(b.value),
    );
  /* what only a script outside its styles has is a guess by its form: listed apart */
  const inStyles = values.filter((v) => !v.in_script);
  const inScripts = values.filter((v) => v.in_script);
  const parts = data?.parts.parts ?? [];
  /* a row the filter hides is not kept */
  const keep = values.filter((v) => ticked.has(keyOf(v)));
  const tick = (key: string) =>
    setTicked((was) => {
      const now = new Set(was);
      if (!now.delete(key)) now.add(key);
      return now;
    });
  const value = values.find((v) => keyOf(v) === chosen) ?? inStyles[0] ?? inScripts[0];
  const part = parts.find((p) => p.file === chosen) ?? parts[0];
  const skipped = (tab === 'values' ? data?.values : data?.parts)?.skipped ?? [];
  const head = (
    <ScreenHead
      action={
        open.state === 'ready' &&
        tab === 'values' &&
        values.length > 0 && (
          <Button
            variant="primary"
            size="s"
            disabled={!keep.length}
            onClick={() => setKeeping(true)}
          >
            디자인 시스템에 넣기{keep.length ? ` (${keep.length})` : ''}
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
  return (
    <>
      {head}
      {open.state === 'locked' && (
        <Banner
          type="info"
          hasAction="true"
          action="시작 방법 보기"
          onAction={() => control.current?.openScreen(null)}
        >
          찾은 값은 디자인 시스템이 생긴 뒤에 넣을 수 있습니다
        </Banner>
      )}
      <TopTabs
        listLabel="찾은 것"
        selected={tab}
        onSelectedChange={setTab}
        tabs={[
          {
            id: 'values',
            label: (
              <>
                값 <Badge tone="neutral">{data.values.values.length}</Badge>
              </>
            ),
          },
          {
            id: 'parts',
            label: (
              <>
                컴포넌트 <Badge tone="neutral">{parts.length}</Badge>
              </>
            ),
          },
        ]}
      >
        <div className="screen__stack">
          {tab === 'values' ? (
            !data.values.values.length ? (
              <FirstUseEmpty>값 파일 밖에서 쓴 색, 글자 크기, 간격이 없습니다.</FirstUseEmpty>
            ) : (
              <>
                <FilterChips
                  aria-label="종류"
                  options={Object.entries(kinds).map(([id, label]) => ({ value: id, label }))}
                  value={shownKinds}
                  onChange={setShownKinds}
                />
                {inStyles.length > 0 && (
                  <ValueRows
                    {...{ values: inStyles, ticked, tick, by, setBy, setChosen }}
                    tickable={open.state === 'ready'}
                    current={value}
                  />
                )}
                {inScripts.length > 0 && (
                  <section className="screen__stack" data-found="scripts">
                    <h3 className="screen__sub">
                      스크립트에서 찾음 <Badge tone="neutral">{inScripts.length}</Badge>
                    </h3>
                    <p className="screen__note">
                      스타일이 아닌 코드에 적힌 값이라 색이나 글자 크기가 아닐 수도 있습니다. 쓴
                      곳을 보고 고르세요.
                    </p>
                    <ValueRows
                      {...{ values: inScripts, ticked, tick, by, setBy, setChosen }}
                      tickable={open.state === 'ready'}
                      current={value}
                    />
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
      {keeping && (
        <KeepValues
          values={keep}
          ask={ask}
          onKept={(v) => tick(keyOf(v))}
          onClose={() => setKeeping(false)}
        />
      )}
      {aside &&
        (tab === 'values' ? value : part) &&
        createPortal(
          <>
            <div className="insp__head">
              <b>쓴 곳</b>
            </div>
            <div className="insp__body">
              {tab === 'values' && value && (
                <Places name={value.value} kind={kinds[value.kind]} files={value.where} />
              )}
              {tab === 'parts' && part && (
                <Places name={part.name} kind={part.file} files={part.used_by} />
              )}
            </div>
          </>,
          aside,
        )}
    </>
  );
}

/** The chosen row's uses, for the right column. */
const Places = ({ name, kind, files }: { name: string; kind: string; files: string[] }) => (
  <>
    <header className="insp__id">
      <h2 className="screen__name">{name}</h2>
      <p className="insp__en">{kind}</p>
    </header>
    <section className="proj__sec">
      <h3>
        쓴 곳 <i className="ui-mono">{files.length}</i>
      </h3>
      <ul className="proj__files ui-mono">
        {/* a line that uses the value twice is in the list twice */}
        {files.map((f, i) => (
          <li key={i}>{f}</li>
        ))}
      </ul>
    </section>
  </>
);

/** A row's name: a press on it, or anywhere on its row, chooses the row. */
const Pick = ({ on, now, children }: { on: () => void; now: boolean; children: string }) => (
  <Link
    href="#"
    onClick={(e) => {
      e.preventDefault();
      on();
    }}
    {...(now ? { 'aria-current': 'true' as const } : {})}
  >
    <code>{children}</code>
  </Link>
);

function ValueRows({
  values,
  current,
  ticked,
  tick,
  tickable,
  by,
  setBy,
  setChosen,
}: {
  values: CodeValue[];
  current?: CodeValue;
  ticked: ReadonlySet<string>;
  tick: (key: string) => void;
  tickable: boolean;
  by: 'count' | 'value';
  setBy: (by: 'count' | 'value') => void;
  setChosen: (key: string) => void;
}) {
  return (
    <Table
      density="compact"
      headerRow={
        <>
          {tickable && (
            <TableHead plain>
              <span className="ui-vh">고르기</span>
            </TableHead>
          )}
          <TableHead plain>견본</TableHead>
          <TableHead sort={by === 'value' ? 'ascending' : undefined} onSort={() => setBy('value')}>
            값
          </TableHead>
          <TableHead plain>종류</TableHead>
          <TableHead
            num
            sort={by === 'count' ? 'descending' : undefined}
            onSort={() => setBy('count')}
          >
            쓴 횟수
          </TableHead>
          <TableHead plain>쓴 곳</TableHead>
        </>
      }
    >
      {values.map((v) => {
        const key = keyOf(v);
        return (
          <TableRow key={key} selected={v === current} onClick={() => setChosen(key)}>
            {tickable && (
              <TableCell onClick={(e) => e.stopPropagation()}>
                <Checkbox
                  checked={ticked.has(key)}
                  onChange={() => tick(key)}
                  aria-label={`${v.value} 고르기`}
                />
              </TableCell>
            )}
            <TableCell>
              <ValueSwatch kind={v.kind} size="s" value={v.value} />
            </TableCell>
            <TableCell>
              <Pick on={() => setChosen(key)} now={v === current}>
                {v.value}
              </Pick>
            </TableCell>
            <TableCell>{kinds[v.kind]}</TableCell>
            <TableCell num>{v.where.length}</TableCell>
            <TableCell>
              <code>{v.where[0]}</code>
            </TableCell>
          </TableRow>
        );
      })}
    </Table>
  );
}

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
    density="compact"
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
        <TableCell>
          <Pick on={() => setChosen(c.file)} now={c === current}>
            {c.name}
          </Pick>
        </TableCell>
        <TableCell>
          <code>{c.file}</code>
        </TableCell>
        <TableCell num>{c.used_by.length}</TableCell>
      </TableRow>
    ))}
  </Table>
);
