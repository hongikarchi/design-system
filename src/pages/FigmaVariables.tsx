/* Figma 변수 (Figma): the project's values as Figma variables, one collection per group (docs/SPEC.md, "Figma 변수").
   States: `copied` (the notice after 복사), `empty`. */
import { Accordion } from '../components/accordion/Accordion';
import { Badge } from '../components/badge/Badge';
import { Banner } from '../components/banner/Banner';
import { Button } from '../components/button/Button';
import { FirstUseEmpty } from '../components/first-use-empty/FirstUseEmpty';
import { WaysIn } from './Overview';
import { StickyHeader } from '../components/sticky-header/StickyHeader';
import { Table, TableCell, TableHead, TableRow } from '../components/table/Table';
import { Tag } from '../components/tag/Tag';
import { Toast } from '../components/toast/Toast';
import { ValueSwatch } from '../components/value-swatch/ValueSwatch';
import { to, type Place } from '../lib/program/nav';
import { groups, projectOf, valuesOf } from '../lib/program/sample';
import { uiIcon } from '../lib/ui/react';

const figmaName = (css: string) => css.slice(2).replace('-', '/');
const figmaType = (g: string, v: string) =>
  g === 'color' ? 'COLOR' : /px$|^\d/.test(v) ? 'FLOAT' : 'STRING';

export default function FigmaVariables({ place }: { place: Place }) {
  const noSystem = !!projectOf(place).noDesignSystem;
  const empty = place.state === 'empty' || noSystem;
  return (
    <>
      <StickyHeader
        scrolled="false"
        data-figma="section:title"
        action={
          !empty && (
            <Button
              variant="secondary"
              icon="start"
              iconContent={uiIcon('copy')}
              data-figma="button:copy"
              {...to({ screen: 'figma', state: 'copied' })}
            >
              복사
            </Button>
          )
        }
      >
        Figma 변수
      </StickyHeader>
      <Banner
        type="info"
        hasAction="false"
        detail="이 프로그램은 Figma에 직접 연결하지 않습니다. 복사한 JSON을 에이전트가 씁니다."
        data-figma="banner:agent-writes"
      >
        에이전트가 자기 Figma 연결로 프로젝트의 Figma 파일에 씁니다
      </Banner>
      {noSystem ? (
        <WaysIn />
      ) : empty ? (
        <FirstUseEmpty
          data-figma="section:empty"
          action={
            <Button variant="primary" {...to({ screen: 'values', state: 'add' })}>
              값 추가
            </Button>
          }
        >
          아직 값이 없어 Figma 변수로 바꿀 것이 없습니다.
        </FirstUseEmpty>
      ) : (
        groups.map((g) => (
          <Accordion
            key={g.id}
            expanded={g.id === 'color' ? 'true' : 'false'}
            data-figma={`section:${g.id}`}
            header={
              <>
                모음 <code>{g.id}</code> <Badge tone="neutral">{valuesOf(g.id).length}</Badge>
              </>
            }
          >
            <Table
              density="compact"
              headerRow={
                <>
                  <TableHead>Figma 이름</TableHead>
                  <TableHead>종류</TableHead>
                  <TableHead>값 또는 별칭</TableHead>
                </>
              }
            >
              {valuesOf(g.id)
                .slice(0, 12)
                .map((v) => (
                  <TableRow key={v.name}>
                    <TableCell>
                      <code>{figmaName(v.name)}</code>
                    </TableCell>
                    <TableCell>
                      <Tag>{figmaType(g.id, v.resolved)}</Tag>
                    </TableCell>
                    <TableCell>
                      {g.id === 'color' && (
                        <ValueSwatch kind="color" size="s" value={`var(${v.name})`} />
                      )}{' '}
                      {v.ref && !v.ref.startsWith('--raw') ? (
                        <Tag tone="info">별칭 → {figmaName(v.ref)}</Tag>
                      ) : (
                        <code>{v.resolved}</code>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
            </Table>
          </Accordion>
        ))
      )}
      {place.state === 'copied' && (
        <Toast type="success" data-figma="toast:copied">
          변수 {groups.reduce((n, g) => n + valuesOf(g.id).length, 0)}개를 JSON으로 복사했습니다
        </Toast>
      )}
    </>
  );
}
