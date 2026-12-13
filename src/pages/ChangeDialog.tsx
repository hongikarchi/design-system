/* 변경 미리보기 (Change dialog): every write made on the screen passes through it (docs/SPEC.md, "Change dialog").
   Dialog states: none (the preview of 바꾸기 on --color-cta), `making` (the preview is being made), `writing`,
   `stale` (a file changed since the preview), `expired` (the preview was held past 10 minutes), `in-use` (a delete
   refused: what uses it), and the previews of other writes, which show the same way: `create`, `part`, `map`. */
import { Banner } from '../components/banner/Banner';
import { Button } from '../components/button/Button';
import { ButtonLoading } from '../components/button-loading/ButtonLoading';
import { DiffView } from '../components/diff-view/DiffView';
import { Divider } from '../components/divider/Divider';
import { Link } from '../components/link/Link';
import { List, ListItem } from '../components/list/List';
import { Modal } from '../components/modal/Modal';
import { Skeleton } from '../components/skeleton/Skeleton';
import { Tag } from '../components/tag/Tag';
import type { MouseEvent } from 'react';
import { go, hrefOf, to, type Place } from '../lib/program/nav';
import {
  changeDiff,
  deleteDiff,
  keepDiff,
  suggestedName,
  makeSystem,
  partDiff,
  deletedValue,
  projectOf,
  valuePlace,
  otherDiffs,
  parts,
  preset,
  usersOf,
  type OtherWrite,
} from '../lib/program/sample';
import { uiIcon } from '../lib/ui/react';

const titles: Record<OtherWrite, string> = {
  create: '값 추가: --color-highlight',
  part: '부품 추가',
  map: '대응 파일 저장',
  'create-system': '빈 디자인 시스템 만들기',
  apply: `프리셋 적용: ${preset.name}`,
  keep: '디자인 시스템에 넣기',
  delete: `${deletedValue} 지우기`,
};
const isOther = (st: string | undefined): st is OtherWrite => !!st && st in titles;

export default function ChangeDialog({ place }: { place: Place }) {
  const st = place.dstate;
  /* 취소 goes back to the screen under the dialog, its own dialog closed; 쓰기 to where the write leaves the person */
  const back: Place = {
    screen: place.screen,
    ...(place.state && !['edit', 'add', 'keep'].includes(place.state)
      ? { state: place.state }
      : {}),
  };
  /* a design system made on a project that had none: it shows from now on, and 개요 opens with the notice */
  const madeSystem = st === 'create-system' || st === 'apply';
  const project = projectOf(place);
  const done: Place = madeSystem
    ? { screen: 'overview', state: 'written', project: project.id }
    : place.screen === 'values'
      ? { screen: 'values', state: 'written' }
      : {
          screen: place.screen,
          ...(place.state === 'target' || place.state === 'rows' ? { state: place.state } : {}),
        };
  /* a delete refused: a part (over 부품) or a value (over 값), with what uses it */
  const inUse = st === 'in-use' || st === 'in-use-value';
  const changed = !st && place.item ? place.item : '--color-cta';
  /* the part or value whose 지우기 was pressed; button and --color-cta in the pictures */
  const usedPart = parts.find((p) => p.name === place.item) ?? parts[0]!;
  const usedValue = st === 'in-use-value' && place.item ? place.item : '--color-cta';
  const users = usersOf(usedValue);
  /* the value 바꾸기 or 지우기 was pressed on; the pictures' own when the address names none */
  const files =
    st === 'delete'
      ? deleteDiff(place.item ?? deletedValue)
      : st === 'part'
        ? partDiff(place.item ?? 'select')
        : st === 'keep'
          ? keepDiff(place.item ?? '#ff4d1a')
          : isOther(st)
            ? otherDiffs[st]
            : changeDiff(changed);
  const cancel = (
    <Button variant="secondary" data-figma="button:cancel" {...to(back, 'close')}>
      취소
    </Button>
  );
  const write = (
    <ButtonLoading
      variant={st === 'delete' ? 'danger' : 'primary'}
      state={st === 'writing' ? 'loading' : 'default'}
      busyLabel="쓰는 중"
      disabled={st === 'making' || st === 'stale' || st === 'expired'}
      data-figma="button:write"
      {...to(done, 'replace')}
      {...(madeSystem
        ? {
            onClick: (e: MouseEvent) => {
              e.preventDefault();
              makeSystem(project.id);
              go(done, 'replace');
            },
          }
        : {})}
    >
      쓰기
    </ButtonLoading>
  );
  return (
    <Modal
      open
      size="l"
      onClose={() => go(back, 'close')}
      data-figma="dialog:change"
      header={
        <>
          {inUse
            ? `지울 수 없습니다: ${st === 'in-use' ? usedPart.name : usedValue}`
            : `변경 미리보기 · ${
                st === 'delete'
                  ? `${place.item ?? deletedValue} 지우기`
                  : st === 'part'
                    ? `${titles.part}: ${place.item ?? 'select'}`
                    : st === 'keep'
                      ? `${titles.keep}: ${suggestedName[place.item ?? '#ff4d1a']}`
                      : isOther(st)
                        ? titles[st]
                        : `${changed} 바꾸기`
              }`}{' '}
          <Tag>
            {uiIcon('branch', 's')}
            {project.branch}
          </Tag>
        </>
      }
      footer={
        inUse ? (
          <Button variant="secondary" data-figma="button:close" {...to(back, 'close')}>
            닫기
          </Button>
        ) : (
          <>
            {cancel}
            {st === 'stale' || st === 'expired' ? (
              <Button
                variant="primary"
                data-figma="button:preview-again"
                {...to({ ...place, dstate: undefined }, 'replace')}
              >
                다시 미리보기
              </Button>
            ) : (
              write
            )}
          </>
        )
      }
    >
      {st === 'in-use' ? (
        <>
          <p>이 부품을 쓰는 곳이 있어 지우지 않았습니다. 쓰는 곳을 먼저 바꾸세요.</p>
          <List density="compact" data-figma="list:in-use">
            {usedPart.usedBy.map((f) => (
              <ListItem key={f} trailing={null}>
                <code>{f}</code>
              </ListItem>
            ))}
          </List>
        </>
      ) : st === 'in-use-value' ? (
        <>
          <p>이 값을 쓰는 값과 부품이 있어 지우지 않았습니다. 쓰는 곳을 먼저 바꾸세요.</p>
          <List density="compact" data-figma="list:in-use">
            {users.map((n) => {
              const part = !n.startsWith('--');
              return (
                <ListItem key={n} trailing={null} meta={part ? '부품' : '값'}>
                  <Link
                    href={hrefOf(part ? { screen: 'parts', item: n } : valuePlace(n))}
                    data-figma={`link:${n}`}
                    {...to(part ? { screen: 'parts', item: n } : valuePlace(n))}
                  >
                    {n}
                  </Link>
                </ListItem>
              );
            })}
          </List>
        </>
      ) : st === 'making' ? (
        <>
          <Skeleton shape="text" />
          <Skeleton shape="block" />
          <Skeleton shape="block" />
        </>
      ) : (
        <>
          {(st === 'stale' || st === 'expired') && (
            <Banner
              type="danger"
              hasAction="false"
              detail={
                st === 'stale'
                  ? '바뀐 파일: src/tokens/ui/tokens.semantic.css'
                  : '미리보기는 10분 동안만 쓸 수 있습니다.'
              }
              data-figma="banner:stale"
            >
              {st === 'stale'
                ? '미리본 뒤 파일이 바뀌어 이 내용은 쓸 수 없습니다'
                : '미리보기가 지났습니다'}
            </Banner>
          )}
          {st === 'writing' && (
            <Banner
              type="info"
              hasAction="false"
              detail="에이전트의 쓰기가 끝나면 이어서 씁니다."
              data-figma="banner:waiting"
            >
              같은 프로젝트에 다른 쓰기가 진행 중입니다
            </Banner>
          )}
          {!st && (
            <>
              <Divider type="label">같이 바뀌는 것 {usersOf(changed).length}</Divider>
              <List density="compact" data-figma="list:also-changes">
                {usersOf(changed).map((n) => (
                  <ListItem key={n} trailing={null}>
                    <code>{n}</code>
                  </ListItem>
                ))}
              </List>
            </>
          )}
          <Divider type="label">바뀌는 파일 {files.length}</Divider>
          <DiffView files={files} layout="unified" data-figma="diff:preview" />
        </>
      )}
    </Modal>
  );
}
