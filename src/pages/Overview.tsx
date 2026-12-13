/* 개요 (Overview): the project's design system at a glance (docs/SPEC.md, "개요"). States: `no-design-system` (the
   four ways in), `loading`. */
import { Accordion } from '../components/accordion/Accordion';
import { Badge } from '../components/badge/Badge';
import { Button } from '../components/button/Button';
import { GridView, GridViewTile } from '../components/grid-view/GridView';
import { Link } from '../components/link/Link';
import { List, ListItem } from '../components/list/List';
import { LockedState } from '../components/locked-state/LockedState';
import { Skeleton } from '../components/skeleton/Skeleton';
import { StickyHeader } from '../components/sticky-header/StickyHeader';
import { Tag } from '../components/tag/Tag';
import { ValueSwatch } from '../components/value-swatch/ValueSwatch';
import { to, type Place } from '../lib/program/nav';
import {
  fonts,
  groups,
  openProject,
  parts,
  preset,
  valuesOf,
  type Group,
} from '../lib/program/sample';

const count = (g: Group) => valuesOf(g).length;

/** The four ways into a project with no design system (SPEC, "개요"), shared by 개요, 값 and 부품. */
export function WaysIn() {
  return (
    <LockedState
      layout="stack"
      requirement="값과 부품은 디자인 시스템이 생긴 뒤에 바꿀 수 있습니다"
      data-figma="section:ways-in"
      action={
        <>
          <Button variant="primary" data-figma="button:make-map" {...to({ screen: 'map' })}>
            대응 파일 만들기
          </Button>
          <Button
            variant="secondary"
            data-figma="button:from-preset"
            {...to({ screen: 'presets', state: 'apply' })}
          >
            프리셋으로 시작
          </Button>
          <Button
            variant="secondary"
            data-figma="button:empty-system"
            {...to({
              screen: 'overview',
              state: 'no-design-system',
              dialog: 'change',
              dstate: 'create-system',
            })}
          >
            빈 디자인 시스템 만들기
          </Button>
          <Button variant="ghost" data-figma="button:from-code" {...to({ screen: 'from-code' })}>
            코드에서 찾기
          </Button>
        </>
      }
    >
      이 프로젝트에는 아직 디자인 시스템이 없습니다
    </LockedState>
  );
}

export default function Overview({ place }: { place: Place }) {
  const title = (
    <StickyHeader
      scrolled="false"
      data-figma="section:title"
      action={
        place.state !== 'no-design-system' && (
          <>
            <Tag>{openProject.layout}</Tag>
            <Tag>
              프리셋 {preset.name} {preset.version}
            </Tag>
          </>
        )
      }
    >
      개요
    </StickyHeader>
  );
  if (place.state === 'no-design-system')
    return (
      <>
        {title}
        <WaysIn />
      </>
    );
  if (place.state === 'loading')
    return (
      <>
        {title}
        <Skeleton shape="block" data-figma="skeleton:colors" />
        <Skeleton shape="text" />
        <Skeleton shape="text" />
        <Skeleton shape="block" />
      </>
    );
  return (
    <>
      {title}
      <Accordion
        expanded="true"
        header={
          <>
            색 <Badge tone="neutral">{count('color')}</Badge>
          </>
        }
        data-figma="section:color"
      >
        <GridView size="s">
          {valuesOf('color').map((v) => (
            <GridViewTile
              key={v.name}
              thumbnail={<ValueSwatch kind="color" value={`var(${v.name})`} />}
              data-figma={`link:value${v.name}`}
              {...to({ screen: 'values' })}
            >
              <code>{v.name}</code>
            </GridViewTile>
          ))}
        </GridView>
      </Accordion>
      <Accordion
        expanded="true"
        header={
          <>
            글자 <Badge tone="neutral">{count('type')}</Badge>
          </>
        }
        data-figma="section:type"
      >
        <List density="compact" leading="icon">
          {valuesOf('type')
            .filter((v) => /^--type-(display|title|body|label|small)$/.test(v.name))
            .map((v) => (
              <ListItem
                key={v.name}
                leadingContent={<ValueSwatch kind="type" value={`var(${v.name})`} />}
                meta={v.resolved}
                data-figma={`link:value${v.name}`}
                {...to({ screen: 'values', state: 'type' })}
              >
                <code>{v.name}</code>
              </ListItem>
            ))}
        </List>
      </Accordion>
      <Accordion
        expanded="true"
        header={
          <>
            간격 <Badge tone="neutral">{count('space')}</Badge>
          </>
        }
        data-figma="section:space"
      >
        <List density="compact" leading="icon">
          {valuesOf('space').map((v) => (
            <ListItem
              key={v.name}
              leadingContent={<ValueSwatch kind="space" value={`var(${v.name})`} />}
              meta={v.resolved}
              data-figma={`link:value${v.name}`}
              {...to({ screen: 'values', state: 'space' })}
            >
              <code>{v.name}</code>
            </ListItem>
          ))}
        </List>
      </Accordion>
      <Accordion
        expanded="true"
        header={
          <>
            부품 <Badge tone="neutral">{parts.length}</Badge>
          </>
        }
        data-figma="section:parts"
      >
        <List density="compact">
          {parts.slice(0, 6).map((p) => (
            <ListItem
              key={p.name}
              meta={p.ko}
              data-figma={`link:part-${p.name}`}
              {...to({ screen: 'parts' })}
            >
              <code>{p.name}</code>
            </ListItem>
          ))}
        </List>
        <Link
          type="standalone"
          href="/app/parts"
          data-figma="link:all-parts"
          {...to({ screen: 'parts' })}
        >
          부품 {parts.length}개 모두 보기
        </Link>
      </Accordion>
      <Accordion
        expanded="true"
        header={
          <>
            글꼴 <Badge tone="neutral">{fonts.length}</Badge>
          </>
        }
        data-figma="section:fonts"
      >
        <List density="compact">
          {fonts.map((f) => (
            <ListItem key={f.name} meta={<code>{f.path}</code>} trailing={null}>
              {f.name} · {f.use}
            </ListItem>
          ))}
        </List>
      </Accordion>
      <List density="compact" data-figma="list:other-groups">
        {(['radius', 'line', 'other'] as const).map((g) => (
          <ListItem
            key={g}
            meta={<Badge tone="neutral">{count(g)}</Badge>}
            data-figma={`link:group-${g}`}
            {...to({ screen: 'values', state: g })}
          >
            {groups.find((x) => x.id === g)!.ko}
          </ListItem>
        ))}
      </List>
      <p data-figma="text:small-print">
        <small>
          구성 {openProject.layout} · 값은 <code>src/tokens/tokens.css</code>와 그 파일이 불러오는
          파일에 있습니다 · 프리셋 {preset.name} <code>{preset.version}</code>에서 가져옴
        </small>
      </p>
    </>
  );
}
