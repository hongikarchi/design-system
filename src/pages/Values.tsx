/* 값 (Values): the values of one group at a time (docs/SPEC.md, "값"). The state is the group shown (`type`, `space`,
   `radius`, `line`, `other`; colour without one), or `no-results` (a search with no match), `edit` (바꾸기 with the
   colour field open), `add` (값 추가), `no-design-system`. */
import { useState } from 'react';
import { Badge } from '../components/badge/Badge';
import { Button } from '../components/button/Button';
import { Chip } from '../components/chip/Chip';
import { ColorPicker } from '../components/color-picker/ColorPicker';
import { DropdownMenu, DropdownMenuItem } from '../components/dropdown-menu/DropdownMenu';
import { FirstUseEmpty } from '../components/first-use-empty/FirstUseEmpty';
import { Kebab } from '../components/kebab/Kebab';
import { Modal } from '../components/modal/Modal';
import { NoSearchResults } from '../components/no-search-results/NoSearchResults';
import { SearchBar } from '../components/search-bar/SearchBar';
import { Select } from '../components/select/Select';
import { StickyHeader } from '../components/sticky-header/StickyHeader';
import { Table, TableCell, TableHead, TableRow } from '../components/table/Table';
import { Tag } from '../components/tag/Tag';
import { TextField } from '../components/text-field/TextField';
import { TopTabs } from '../components/top-tabs/TopTabs';
import { ValueSwatch } from '../components/value-swatch/ValueSwatch';
import { frameName, go, to, type Place } from '../lib/program/nav';
import {
  groups,
  projectOf,
  usersOf,
  valuePlace,
  values,
  valuesOf,
  type Group,
} from '../lib/program/sample';
import { useScrollTo } from '../lib/program/scroll-to';
import { WaysIn } from './Overview';

const swatchKind = (g: Group) => (g === 'other' ? undefined : g);

/** A value as written; a colour mixed from another value shows that value's name, as a reference does, and the share. */
function Raw({ text }: { text: string }) {
  const mix = /^color-mix\(in srgb, var\((--[\w-]+)\) (\d+%), transparent\)$/.exec(text);
  if (!mix) return <code>{text}</code>;
  return (
    <>
      <Chip type="input" {...to(valuePlace(mix[1]!))} data-figma={`link:ref${mix[1]}`}>
        {mix[1]}
      </Chip>{' '}
      <code>{mix[2]}</code>
    </>
  );
}

export default function Values({ place }: { place: Place }) {
  const state = place.state;
  const noSystem = !!projectOf(place).noDesignSystem;
  /* the value an address names (from 개요, a reference, 부품): its group opens with its row marked */
  const at = values.find((v) => v.name === place.item);
  /* `empty`: a group with no values, drawn on the line group as if its values were gone */
  const empty = state === 'empty';
  const group: Group = empty
    ? 'line'
    : groups.some((g) => g.id === state)
      ? (state as Group)
      : (at?.group ?? 'color');
  useScrollTo(at && `row:${at.name}`);
  /* the search filters every group by name; `no-results` is a search for a name no value has */
  /* what was typed holds across the group tabs; another state (from 예시 상태 or an address) starts from its own */
  const along = !state || groups.some((g) => g.id === state) ? 'groups' : state;
  const [search, setSearch] = useState<{ along: string; text: string }>();
  const typed = search?.along === along ? search.text : undefined;
  const setTyped = (text: string) => setSearch({ along, text });
  const query = typed ?? (state === 'no-results' ? '--colour-brand' : '');
  const found = (g: Group) =>
    valuesOf(g).filter((v) => v.name.toLowerCase().includes(query.trim().toLowerCase()));
  const count = (g: Group) => (empty && g === group ? 0 : found(g).length);
  const rows = empty ? [] : found(group);
  /* the other groups where the search finds values, named when this one has none */
  const elsewhere = groups.filter((g) => g.id !== group && count(g.id) > 0);
  const clear = () => {
    setTyped('');
    if (state === 'no-results') go({ screen: 'values' }, 'replace');
  };
  /* `add-exists`: 값 추가 refused before the preview, the name being taken (value_exists) */
  const adding = state === 'add' || state === 'add-exists';
  /* the row that changed outside the program while this screen was open (SPEC, "The frame") */
  const changed =
    group === 'color' ? rows.find((v) => v.name === '--color-accent')?.name : undefined;
  /* 바꾸기 opens on the row it was pressed on; --color-cta in the picture */
  const edited = at ?? values.find((v) => v.name === '--color-cta')!;
  const add = (
    <Button
      variant="primary"
      data-figma="button:add-value"
      {...to({ screen: 'values', state: 'add' })}
    >
      값 추가
    </Button>
  );
  const title = (
    <StickyHeader
      scrolled="false"
      data-figma="section:title"
      action={
        <>
          <SearchBar
            shape="box"
            placeholder="이름으로 찾기"
            value={query}
            onChange={(e) => setTyped(e.target.value)}
            onClear={clear}
            aria-label="값 이름으로 찾기"
            data-figma="field:search"
          />
          {!noSystem && add}
        </>
      }
    >
      값
    </StickyHeader>
  );
  if (noSystem)
    return (
      <>
        {title}
        <WaysIn />
      </>
    );
  return (
    <>
      {title}
      <TopTabs
        tabs={groups.map((g) => ({
          id: g.id,
          tabProps: {
            'data-to': frameName({
              screen: 'values',
              ...(g.id === 'color' ? {} : { state: g.id }),
            }),
          },
          label: (
            <>
              {g.ko} <Badge tone="neutral">{count(g.id)}</Badge>
            </>
          ),
        }))}
        selected={group}
        onSelectedChange={(id) => go({ screen: 'values', state: id === 'color' ? undefined : id })}
        listLabel="값 묶음"
        data-figma="tabs:groups"
      >
        {empty ? (
          <FirstUseEmpty action={add} data-figma="section:empty">
            이 묶음에는 값이 없습니다.
          </FirstUseEmpty>
        ) : query && !rows.length ? (
          <NoSearchResults
            query={query}
            data-figma="section:no-results"
            action={
              <Button
                variant="secondary"
                data-figma="button:clear-search"
                data-to={frameName({ screen: 'values' })}
                onClick={clear}
              >
                검색 지우기
              </Button>
            }
          >
            {elsewhere.length
              ? `이 묶음에는 이 이름의 값이 없습니다. ${elsewhere
                  .map((g) => `${g.ko} ${count(g.id)}개`)
                  .join(', ')}에 있습니다`
              : '이 이름의 값이 없습니다'}
          </NoSearchResults>
        ) : (
          <Table
            density="compact"
            data-figma="table:values"
            headerRow={
              <>
                <TableHead>견본</TableHead>
                <TableHead>이름</TableHead>
                <TableHead>값</TableHead>
                <TableHead>dark</TableHead>
                <TableHead>선언된 곳</TableHead>
                <TableHead />
              </>
            }
          >
            {rows.map((v) => (
              <TableRow key={v.name} selected={v === at} data-figma={`row:${v.name}`}>
                <TableCell>
                  {swatchKind(group) && (
                    <ValueSwatch kind={swatchKind(group)} size="s" value={`var(${v.name})`} />
                  )}
                </TableCell>
                <TableCell>
                  <code>{v.name}</code> {v.name === changed && <Tag tone="info">밖에서 바뀜</Tag>}
                </TableCell>
                <TableCell>
                  {v.ref ? (
                    <Chip type="input" {...to(valuePlace(v.ref))} data-figma={`link:ref${v.ref}`}>
                      {v.ref}
                    </Chip>
                  ) : (
                    <Raw text={v.value} />
                  )}{' '}
                  {v.ref && <code>{v.resolved}</code>}
                </TableCell>
                <TableCell>
                  {v.dark && <Raw text={v.dark.replace(/^var\((--[\w-]+)\)$/, '$1')} />}
                </TableCell>
                <TableCell>
                  <small>
                    <code>
                      {v.file.split('/').pop()}:{v.line}
                    </code>
                  </small>
                </TableCell>
                <TableCell>
                  <DropdownMenu
                    trigger={
                      <Kebab
                        size="s"
                        aria-label={`${v.name} 메뉴`}
                        data-to={frameName({ screen: 'values', state: 'edit' })}
                      />
                    }
                    align="end"
                  >
                    <DropdownMenuItem
                      onClick={() => go({ screen: 'values', state: 'edit', item: v.name })}
                    >
                      바꾸기
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      tone="danger"
                      onClick={() =>
                        go({
                          screen: 'values',
                          dialog: 'change',
                          dstate: usersOf(v.name).length ? 'in-use-value' : 'delete',
                          item: v.name,
                        })
                      }
                    >
                      지우기
                    </DropdownMenuItem>
                  </DropdownMenu>
                </TableCell>
              </TableRow>
            ))}
          </Table>
        )}
      </TopTabs>
      <Modal
        open={state === 'edit'}
        size="m"
        onClose={() => go({ screen: 'values' }, 'close')}
        header={
          <>
            바꾸기: <code>{edited.name}</code>
          </>
        }
        data-figma="dialog:edit-value"
        footer={
          <>
            <Button
              variant="secondary"
              data-figma="button:cancel"
              {...to({ screen: 'values' }, 'close')}
            >
              취소
            </Button>
            <Button
              variant="primary"
              data-figma="button:preview"
              {...to({ screen: 'values', dialog: 'change', item: edited.name }, 'replace')}
            >
              미리보기
            </Button>
          </>
        }
      >
        {edited.group === 'color' ? (
          <ColorPicker
            label="새 값"
            expanded="true"
            defaultValue="var(--color-accent)"
            colors={valuesOf('color')
              .filter((v) => /^--color-(ink|accent|cta|ok|warn|danger|info)$/.test(v.name))
              .map((v) => ({ name: v.name, value: v.resolved }))}
            helperText="직접 값(#1d1d1b)이나 다른 값의 이름(var(--color-accent))"
            data-figma="field:new-value"
          />
        ) : (
          <TextField
            label="새 값"
            defaultValue={edited.value}
            helperText={`직접 값이나 다른 값의 이름(var(--…)). 지금: ${edited.resolved}`}
            data-figma="field:new-value"
          />
        )}
      </Modal>
      <Modal
        open={adding}
        size="m"
        onClose={() => go({ screen: 'values' }, 'close')}
        header="값 추가"
        data-figma="dialog:add-value"
        footer={
          <>
            <Button
              variant="secondary"
              data-figma="button:cancel"
              {...to({ screen: 'values' }, 'close')}
            >
              취소
            </Button>
            <Button
              variant="primary"
              data-figma="button:preview"
              {...to({ screen: 'values', dialog: 'change', dstate: 'create' }, 'replace')}
            >
              미리보기
            </Button>
          </>
        }
      >
        {state === 'add-exists' ? (
          <TextField
            label="이름"
            defaultValue="--color-accent"
            state="error"
            helperText="이미 있는 이름입니다. 다른 이름을 쓰세요."
            data-figma="field:name"
          />
        ) : (
          <TextField
            label="이름"
            defaultValue="--color-highlight"
            helperText="--로 시작하고, 묶음 이름이 앞에 옵니다"
            data-figma="field:name"
          />
        )}
        <Select
          label="묶음"
          options={groups.map((g) => ({ value: g.id, label: g.ko }))}
          defaultValue="color"
        />
        <ColorPicker label="값" defaultValue="#ffd84a" />
      </Modal>
    </>
  );
}
