/* 변경 미리보기 (Change dialog): every write made on the screen passes through it (docs/SPEC.md, "Change dialog").
   Dialog states: none (the preview of 바꾸기 on --color-cta), `making` (the preview is being made), `writing`,
   `stale` (a file changed since the preview), `expired` (the preview was held past 10 minutes), `in-use` (a delete
   refused: what uses it), and the previews of other writes, which show the same way: `create`, `part`, `map`. */
import { Banner } from '../components/banner/Banner';
import { Button } from '../components/button/Button';
import { ButtonLoading } from '../components/button-loading/ButtonLoading';
import { DiffView } from '../components/diff-view/DiffView';
import { Divider } from '../components/divider/Divider';
import { List, ListItem } from '../components/list/List';
import { Modal } from '../components/modal/Modal';
import { Skeleton } from '../components/skeleton/Skeleton';
import { Tag } from '../components/tag/Tag';
import { go, to, type Place } from '../lib/program/nav';
import { alsoChanges, openProject, otherDiffs, parts, sampleDiff } from '../lib/program/sample';
import { uiIcon } from '../lib/ui/react';

const titles: Record<string, string> = {
  create: '값 추가: --color-highlight',
  part: '부품 추가: select',
  map: '대응 파일 저장',
};

export default function ChangeDialog({ place }: { place: Place }) {
  const st = place.dstate;
  const back = {
    screen: place.screen,
    state: place.state === 'edit' || place.state === 'add' ? undefined : place.state,
  };
  const inUse = st === 'in-use';
  const files = st === 'create' || st === 'part' || st === 'map' ? otherDiffs[st] : sampleDiff;
  const cancel = (
    <Button variant="secondary" data-figma="button:cancel" {...to(back)}>
      취소
    </Button>
  );
  const write = (
    <ButtonLoading
      variant="primary"
      state={st === 'writing' ? 'loading' : 'default'}
      busyLabel="쓰는 중"
      disabled={st === 'making' || st === 'stale' || st === 'expired'}
      data-figma="button:write"
      {...to(back)}
    >
      쓰기
    </ButtonLoading>
  );
  return (
    <Modal
      open
      size="l"
      onClose={() => go(back)}
      data-figma="dialog:change"
      header={
        <>
          {inUse
            ? '지울 수 없습니다: button'
            : `변경 미리보기 · ${titles[st || ''] || '--color-cta 바꾸기'}`}{' '}
          <Tag>
            {uiIcon('branch', 's')}
            {openProject.branch}
          </Tag>
        </>
      }
      footer={
        inUse ? (
          <Button variant="secondary" data-figma="button:close" {...to(back)}>
            닫기
          </Button>
        ) : (
          <>
            {cancel}
            {st === 'stale' || st === 'expired' ? (
              <Button
                variant="primary"
                data-figma="button:preview-again"
                {...to({ ...place, dstate: undefined })}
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
      {inUse ? (
        <>
          <p>이 부품을 쓰는 곳이 있어 지우지 않았습니다. 쓰는 곳을 먼저 바꾸세요.</p>
          <List density="compact" data-figma="list:in-use">
            {parts[0]!.usedBy.map((f) => (
              <ListItem key={f} trailing={null}>
                <code>{f}</code>
              </ListItem>
            ))}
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
              <Divider type="label">같이 바뀌는 것 {alsoChanges.length}</Divider>
              <List density="compact" data-figma="list:also-changes">
                {alsoChanges.map((n) => (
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
