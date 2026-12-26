/* 디자인 파일 위치 (docs/SPEC.md, "디자인 파일 위치"): the project's design-system.map.json as rows by kind, changed on the screen and
   written with 저장. */
import { useRef, useState } from 'react';
import { Banner } from '../components/banner/Banner';
import { Button } from '../components/button/Button';
import { Table, TableCell, TableHead, TableRow } from '../components/table/Table';
import { TextField } from '../components/text-field/TextField';
import { steps } from '../lib/catalog/project-view';
import { api, mapKinds, type MapEntries, type MapKind } from '../lib/program/api';
import { asApiError } from '../lib/program/session';
import { useUnsaved } from '../lib/program/unsaved';
import { uiIcon } from '../lib/ui/react';
import { ScreenHead, type ScreenProps } from './ProgramScreen';

const names: Record<MapKind, [string, string]> = {
  tokens: ['값', '색과 크기를 모아 둔 CSS 파일'],
  components: ['부품', '부품 하나가 폴더 하나'],
  lib: ['시스템', '통째로 가져온 시스템 폴더'],
  fonts: ['글꼴', '글꼴 파일이 있는 폴더'],
  images: ['그림', '페이지가 그대로 불러오는 그림'],
  public: ['공개 파일', '그 밖에 그대로 내보내는 파일'],
};
interface Row {
  id: number;
  kind: MapKind;
  from: string;
  to: string;
}

export default function ProjectMap({ open, ask }: ScreenProps) {
  const map = open.details?.map ?? null;
  const next = useRef(0);
  const rowsOf = (m: MapEntries | null): Row[] =>
    mapKinds.flatMap((kind) =>
      Object.entries(m?.[kind] ?? {}).map(([from, to]) => ({
        id: (next.current += 1),
        kind,
        from,
        to,
      })),
    );
  const [rows, setRows] = useState<Row[]>(() =>
    map ? rowsOf(map) : [{ id: 0, kind: 'tokens', from: '', to: '' }],
  );
  const [error, setError] = useState<string>();
  const filled = rows.filter((r) => r.from.trim() || r.to.trim());
  const half = filled.find((r) => !r.from.trim() || !r.to.trim());
  /* the order of the rows says nothing */
  const text = (list: Pick<Row, 'kind' | 'from' | 'to'>[]) =>
    list
      .map((r) => `${r.kind} ${r.from.trim()} ${r.to.trim()}`)
      .sort()
      .join('\n');
  const mine = text(filled);
  const now = text(rowsOf(map));
  const changed = mine !== now;
  /* the map these rows were made from: rows nobody has changed follow one written elsewhere */
  const [base, setBase] = useState(now);
  if (base !== now && (mine === base || !changed)) {
    setBase(now);
    if (changed) setRows(rowsOf(map));
  }
  useUnsaved(changed);
  const put = (id: number, more: Partial<Row>) => {
    setError(undefined);
    setRows((all) => all.map((r) => (r.id === id ? { ...r, ...more } : r)));
  };
  const save = async () => {
    if (half) return setError('빈 칸이 있는 줄이 있습니다. 두 칸을 모두 채우거나 줄을 지우세요.');
    const entries = Object.fromEntries(
      mapKinds.map((kind) => [
        kind,
        Object.fromEntries(
          filled.filter((r) => r.kind === kind).map((r) => [r.from.trim(), r.to.trim()]),
        ),
      ]),
    ) as MapEntries;
    try {
      await ask({
        kind: 'write',
        title: '디자인 파일 위치 저장',
        ...steps(api.update_project_map, { project: open.project.id, map: entries }),
      });
    } catch (e) {
      setError(asApiError(e).message);
    }
  };
  return (
    <>
      <ScreenHead
        note={
          <>
            현재 파일과 기본 구조에서의 위치를 <code>design-system.map.json</code>에 짝지어
            기록합니다. 파일은 옮기지 않습니다.
          </>
        }
        action={
          <Button variant="primary" size="s" disabled={!changed} onClick={() => void save()}>
            저장
          </Button>
        }
      >
        디자인 파일 위치
      </ScreenHead>
      {error && (
        <Banner type="danger" ground="tinted" hasAction="false">
          {error}
        </Banner>
      )}
      {mapKinds.map((kind) => {
        const list = rows.filter((r) => r.kind === kind);
        const [ko, note] = names[kind];
        return (
          <section key={kind} className="screen__stack">
            <h3 className="screen__kind">
              {ko} <code>{kind}</code> <small>{note}</small>
            </h3>
            {list.length > 0 && (
              <Table
                className="rows rows--map"
                density="compact"
                headerRow={
                  <>
                    <TableHead plain>프로젝트의 경로</TableHead>
                    <TableHead plain>기준 위치</TableHead>
                    <TableHead plain>
                      <span className="ui-vh">줄 지우기</span>
                    </TableHead>
                  </>
                }
              >
                {list.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell data-label="프로젝트의 경로">
                      <TextField
                        value={r.from}
                        placeholder={kind === 'tokens' ? 'src/styles/colors.css' : 'src/…'}
                        spellCheck={false}
                        aria-label={`${ko}: 프로젝트의 경로`}
                        onChange={(e) => put(r.id, { from: e.target.value })}
                      />
                    </TableCell>
                    <TableCell data-label="기준 위치">
                      <TextField
                        value={r.to}
                        placeholder={kind === 'tokens' ? 'tokens.css' : undefined}
                        spellCheck={false}
                        aria-label={`${ko}: 기준 위치`}
                        onChange={(e) => put(r.id, { to: e.target.value })}
                      />
                    </TableCell>
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="s"
                        icon="only"
                        iconContent={uiIcon('trash')}
                        aria-label={`${r.from || '빈 줄'} 지우기`}
                        onClick={() => setRows((all) => all.filter((x) => x !== r))}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </Table>
            )}
            <div>
              <Button
                variant="ghost"
                size="s"
                icon="start"
                iconContent={uiIcon('plus')}
                onClick={() =>
                  setRows((all) => [...all, { id: (next.current += 1), kind, from: '', to: '' }])
                }
              >
                {ko} 줄 추가
              </Button>
            </div>
          </section>
        );
      })}
    </>
  );
}
