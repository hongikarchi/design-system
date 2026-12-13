/* 코드에서 찾기 (From code): the literal values and the components found in the project's code (docs/SPEC.md,
   "코드에서 찾기"). States: `components` (the second tab), `reading` (the code is being read), `keep` (디자인 시스템에
   넣기 with a name and group per chosen entry), `empty`. */
import { useState } from 'react';
import { Accordion } from '../components/accordion/Accordion';
import { Badge } from '../components/badge/Badge';
import { Banner } from '../components/banner/Banner';
import { Button } from '../components/button/Button';
import { Checkbox } from '../components/checkbox/Checkbox';
import { FilterChips } from '../components/filter-chips/FilterChips';
import { NoFilterResults } from '../components/no-filter-results/NoFilterResults';
import { FirstUseEmpty } from '../components/first-use-empty/FirstUseEmpty';
import { List, ListItem } from '../components/list/List';
import { Modal } from '../components/modal/Modal';
import { ProgressBar } from '../components/progress-bar/ProgressBar';
import { Select } from '../components/select/Select';
import { SortControl } from '../components/sort-control/SortControl';
import { StickyHeader } from '../components/sticky-header/StickyHeader';
import { Table, TableCell, TableHead, TableRow } from '../components/table/Table';
import { Tag } from '../components/tag/Tag';
import { TextField } from '../components/text-field/TextField';
import { TopTabs } from '../components/top-tabs/TopTabs';
import { ValueSwatch } from '../components/value-swatch/ValueSwatch';
import { frameName, go, to, type Place } from '../lib/program/nav';
import {
  codeKinds,
  codeParts,
  codeValues,
  groups,
  projectOf,
  skippedFiles,
  suggestedName,
} from '../lib/program/sample';

/* the entries chosen at first: the two colours used most */
const firstChosen = ['#1a1a1a', '#ff4d1a'];
const groupOfKind: Record<string, string> = { color: 'color', type: 'type', space: 'space' };

export default function FromCode({ place }: { place: Place }) {
  const state = place.state;
  const tab = state === 'components' || state === 'components-empty' ? 'components' : 'values';
  /* with no design system the code can be read, not kept: the ways in replace 디자인 시스템에 넣기 */
  const noSystem = !!projectOf(place).noDesignSystem;
  /* the entries ticked, kept while the screen is open */
  const [chosen, setChosen] = useState(() => new Set<string>(firstChosen));
  const tick = (v: string) =>
    setChosen((was) => {
      const now = new Set(was);
      if (now.has(v)) now.delete(v);
      else now.add(v);
      return now;
    });
  /* the kinds shown and the order */
  const [kinds, setKinds] = useState(['color', 'type', 'space']);
  const [order, setOrder] = useState('많이 쓴 순');
  const shown = codeValues
    .filter((v) => kinds.includes(v.kind))
    .sort((a, b) => (order === '많이 쓴 순' ? b.count - a.count : a.value.localeCompare(b.value)));
  /* what is kept: the ticked entries the kind filter shows (a hidden one is not kept) */
  const keeping = shown.filter((v) => chosen.has(v.value));
  return (
    <>
      <StickyHeader
        scrolled="false"
        data-figma="section:title"
        action={
          tab === 'values' &&
          state !== 'empty' &&
          !noSystem && (
            <Button
              variant="primary"
              disabled={!keeping.length}
              data-figma="button:keep"
              {...to({ screen: 'from-code', state: 'keep' })}
            >
              디자인 시스템에 넣기 ({keeping.length})
            </Button>
          )
        }
      >
        코드에서 찾기
      </StickyHeader>
      {noSystem && (
        <Banner
          type="info"
          hasAction="true"
          action="시작 방법 보기"
          onAction={() => go({ screen: 'overview' })}
          data-to={frameName({ screen: 'overview', state: 'no-design-system' })}
          data-figma="banner:no-design-system"
        >
          이 프로젝트에는 아직 디자인 시스템이 없습니다
        </Banner>
      )}
      {state === 'reading' && (
        <ProgressBar type="indeterminate" data-figma="progress:reading">
          코드를 읽는 중입니다. 코드가 클수록 오래 걸리고, 그동안 다른 화면으로 가도 됩니다.
        </ProgressBar>
      )}
      <TopTabs
        tabs={[
          {
            id: 'values',
            tabProps: { 'data-to': frameName({ screen: 'from-code' }) },
            label: (
              <>
                값 <Badge tone="neutral">{codeValues.length}</Badge>
              </>
            ),
          },
          {
            id: 'components',
            tabProps: { 'data-to': frameName({ screen: 'from-code', state: 'components' }) },
            label: (
              <>
                컴포넌트 <Badge tone="neutral">{codeParts.length}</Badge>
              </>
            ),
          },
        ]}
        selected={tab}
        onSelectedChange={(id) =>
          go({ screen: 'from-code', state: id === 'values' ? undefined : id })
        }
        listLabel="찾은 것"
        data-figma="tabs:found"
      >
        {state === 'empty' ? (
          <FirstUseEmpty data-figma="section:empty">
            값 파일 밖에서 쓴 색, 글자 크기, 간격이 없습니다.
          </FirstUseEmpty>
        ) : state === 'components-empty' ? (
          <FirstUseEmpty data-figma="section:empty">
            부품으로 옮길 만큼 되풀이되는 컴포넌트가 없습니다.
          </FirstUseEmpty>
        ) : tab === 'values' ? (
          <>
            <FilterChips
              aria-label="종류"
              options={Object.entries(codeKinds).map(([value, label]) => ({ value, label }))}
              value={kinds}
              onChange={setKinds}
              data-figma="filter:kind"
            />
            <SortControl
              options={['많이 쓴 순', '값 순']}
              value={order}
              onChange={setOrder}
              align="end"
              data-figma="sort:use"
            />
            {shown.length ? (
              <Table
                density="compact"
                data-figma="table:code-values"
                headerRow={
                  <>
                    <TableHead />
                    <TableHead>종류</TableHead>
                    <TableHead>견본</TableHead>
                    <TableHead>값</TableHead>
                    <TableHead num sort="descending">
                      쓴 횟수
                    </TableHead>
                    <TableHead>쓴 곳</TableHead>
                  </>
                }
              >
                {shown.map((v) => (
                  <TableRow
                    key={v.kind + v.value}
                    selected={chosen.has(v.value)}
                    data-figma={`row:${v.value}`}
                  >
                    <TableCell>
                      <Checkbox
                        checked={chosen.has(v.value)}
                        onChange={() => tick(v.value)}
                        aria-label={`${v.value} 고르기`}
                      />
                    </TableCell>
                    <TableCell>
                      <Tag>{codeKinds[v.kind]}</Tag>
                    </TableCell>
                    <TableCell>
                      <ValueSwatch kind={v.kind} size="s" value={v.value} />
                    </TableCell>
                    <TableCell>
                      <code>{v.value}</code>
                    </TableCell>
                    <TableCell num>{v.count}</TableCell>
                    <TableCell>
                      <Accordion
                        header={<code>{v.where[0]}</code>}
                        expanded={v.value === '#1a1a1a' ? 'true' : undefined}
                      >
                        <List density="compact">
                          {v.where.map((w) => (
                            <ListItem key={w} trailing={null}>
                              <code>{w}</code>
                            </ListItem>
                          ))}
                        </List>
                      </Accordion>
                    </TableCell>
                  </TableRow>
                ))}
              </Table>
            ) : (
              <NoFilterResults
                activeFilters={[]}
                data-figma="section:no-filter"
                action={
                  <Button
                    variant="secondary"
                    size="s"
                    onClick={() => setKinds(Object.keys(codeKinds))}
                  >
                    종류 모두 보기
                  </Button>
                }
              >
                고른 종류가 없습니다
              </NoFilterResults>
            )}
            <p data-figma="text:skipped">
              <small>
                너무 커서(1 MB 넘음) 읽지 않은 파일: <code>{skippedFiles.join(', ')}</code>
              </small>
            </p>
          </>
        ) : (
          <>
            <Banner
              type="info"
              hasAction="false"
              detail="코드를 부품으로 옮기면 그 부품이 부품 화면에 나타납니다."
              data-figma="banner:agent-work"
            >
              컴포넌트를 부품으로 만드는 일은 에이전트가 프로젝트의 코드에서 합니다
            </Banner>
            <Table
              density="compact"
              data-figma="table:code-parts"
              headerRow={
                <>
                  <TableHead>컴포넌트</TableHead>
                  <TableHead>파일</TableHead>
                  <TableHead>쓰는 파일</TableHead>
                </>
              }
            >
              {codeParts.map((c) => (
                <TableRow key={c.name}>
                  <TableCell>{c.name}</TableCell>
                  <TableCell>
                    <code>{c.file}</code>
                  </TableCell>
                  <TableCell>
                    <code>{c.usedBy.join(', ')}</code>
                  </TableCell>
                </TableRow>
              ))}
            </Table>
          </>
        )}
      </TopTabs>
      <Modal
        open={state === 'keep'}
        size="m"
        onClose={() => go({ screen: 'from-code' }, 'close')}
        header="디자인 시스템에 넣기"
        data-figma="dialog:keep"
        footer={
          <>
            <Button
              variant="secondary"
              data-figma="button:cancel"
              {...to({ screen: 'from-code' }, 'close')}
            >
              취소
            </Button>
            <Button
              variant="primary"
              data-figma="button:preview"
              disabled={!keeping.length}
              {...to(
                { screen: 'from-code', dialog: 'change', dstate: 'keep', item: keeping[0]?.value },
                'replace',
              )}
            >
              미리보기 (1/{keeping.length})
            </Button>
          </>
        }
      >
        {!keeping.length && <p>고른 값이 없습니다. 목록에서 넣을 값을 고르세요.</p>}
        {keeping.map((v) => (
          <Accordion
            key={v.value}
            expanded="true"
            header={
              <>
                <ValueSwatch kind={v.kind} size="s" value={v.value} /> <code>{v.value}</code>
              </>
            }
          >
            <TextField label="이름" defaultValue={suggestedName[v.value]} />
            <Select
              label="묶음"
              options={groups.map((g) => ({ value: g.id, label: g.ko }))}
              defaultValue={groupOfKind[v.kind]}
            />
          </Accordion>
        ))}
      </Modal>
    </>
  );
}
