/* 대응 파일 (Map): the project's design-system.map.json as rows by kind (docs/SPEC.md, "대응 파일"). The open sample
   project keeps its values in the web template's places and has no map, so the screen opens empty; the state `rows`
   shows a mapped project's rows being edited. */
import { useState } from 'react';
import { Accordion } from '../components/accordion/Accordion';
import { Badge } from '../components/badge/Badge';
import { Button } from '../components/button/Button';
import { FirstUseEmpty } from '../components/first-use-empty/FirstUseEmpty';
import { StickyHeader } from '../components/sticky-header/StickyHeader';
import { Table, TableCell, TableHead, TableRow } from '../components/table/Table';
import { TextField } from '../components/text-field/TextField';
import { uiIcon } from '../lib/ui/react';
import { to, type Place } from '../lib/program/nav';
import { mapKinds, mapRows, projectOf } from '../lib/program/sample';

interface Row {
  id: string;
  from: string;
  dest: string;
}
let next = 0;

export default function ProjectMap({ place }: { place: Place }) {
  /* a project that keeps a map shows its rows; the web template's places need none */
  const rows = place.state === 'rows' || projectOf(place).layout === '대응 파일';
  /* rows added and removed on the screen, kept until 저장 (no back end: nothing is written) */
  const start = () =>
    Object.fromEntries(
      mapKinds.map((k) => [
        k.id,
        (rows ? mapRows[k.id] || [] : []).map(([from, dest]) => ({ id: from, from, dest })),
      ]),
    );
  const [edit, setEdit] = useState({ rows, list: start() });
  const lists = edit.rows === rows ? edit.list : start();
  const change = (kind: string, next: Row[]) => setEdit({ rows, list: { ...lists, [kind]: next } });
  return (
    <>
      <StickyHeader
        scrolled="false"
        data-figma="section:title"
        action={
          <Button
            variant="primary"
            data-figma="button:save"
            {...to({ screen: 'map', dialog: 'change', dstate: 'map' })}
          >
            저장
          </Button>
        }
      >
        대응 파일 <code>design-system.map.json</code>
      </StickyHeader>
      {!rows && (
        <FirstUseEmpty layout="row" data-figma="section:no-map">
          {projectOf(place).noDesignSystem
            ? '이 프로젝트에는 대응 파일이 없습니다. 값이 이미 다른 파일에 있다면, 대응 파일로 그 자리를 알려 주면 디자인 시스템으로 다룹니다.'
            : '이 프로젝트에는 대응 파일이 없습니다. 값과 부품이 web 틀의 자리에 있기 때문입니다. 값이 이미 다른 파일에 있는 프로젝트는 대응 파일로 그 자리를 알려 줍니다.'}
        </FirstUseEmpty>
      )}
      {mapKinds.map((k) => {
        const list = lists[k.id] || [];
        return (
          <Accordion
            key={k.id}
            expanded="true"
            data-figma={`section:${k.id}`}
            header={
              <>
                {k.ko} <code>{k.id}</code> <Badge tone="neutral">{list.length}</Badge>
              </>
            }
          >
            <small>{k.note}</small>
            <Table
              density="compact"
              headerRow={
                <>
                  <TableHead>프로젝트의 경로</TableHead>
                  <TableHead>가는 곳</TableHead>
                  <TableHead />
                </>
              }
            >
              {list.map((r) => (
                <TableRow key={r.id}>
                  <TableCell>
                    <TextField
                      defaultValue={r.from}
                      placeholder="src/…"
                      aria-label="프로젝트의 경로"
                    />
                  </TableCell>
                  <TableCell>
                    <TextField defaultValue={r.dest} aria-label="가는 곳" />
                  </TableCell>
                  <TableCell>
                    <Button
                      variant="ghost"
                      size="s"
                      icon="only"
                      iconContent={uiIcon('trash')}
                      aria-label="줄 지우기"
                      onClick={() =>
                        change(
                          k.id,
                          list.filter((x) => x !== r),
                        )
                      }
                    />
                  </TableCell>
                </TableRow>
              ))}
            </Table>
            <Button
              variant="ghost"
              size="s"
              icon="start"
              iconContent={uiIcon('plus')}
              data-figma={`button:add-${k.id}`}
              onClick={() =>
                change(k.id, [...list, { id: `new-${(next += 1)}`, from: '', dest: '' }])
              }
            >
              줄 추가
            </Button>
          </Accordion>
        );
      })}
    </>
  );
}
