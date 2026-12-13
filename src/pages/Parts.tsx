/* 부품 (Parts): the project's parts, and the chosen one's values and users in the column at the right (docs/SPEC.md,
   "부품"). States: `empty` (no parts yet), `no-design-system`. */
import { Badge } from '../components/badge/Badge';
import { Button } from '../components/button/Button';
import { Divider } from '../components/divider/Divider';
import { FirstUseEmpty } from '../components/first-use-empty/FirstUseEmpty';
import { Link } from '../components/link/Link';
import { List, ListItem } from '../components/list/List';
import { StickyHeader } from '../components/sticky-header/StickyHeader';
import { Tag } from '../components/tag/Tag';
import { to, type Place } from '../lib/program/nav';
import { useScrollTo } from '../lib/program/scroll-to';
import { parts, projectOf, valuePlace } from '../lib/program/sample';
import { WaysIn } from './Overview';

/** The part an address names; the first when it names none. */
const chosenOf = (place: Place) => parts.find((p) => p.name === place.item) ?? parts[0]!;

export default function Parts({ place }: { place: Place }) {
  const noSystem = !!projectOf(place).noDesignSystem;
  const chosen = chosenOf(place);
  useScrollTo(place.item && `row:${place.item}`);
  const add = (
    <Button
      variant="primary"
      data-figma="button:add-from-preset"
      {...to({ screen: 'presets', state: 'target' })}
    >
      프리셋에서 추가
    </Button>
  );
  const title = (
    <StickyHeader scrolled="false" action={noSystem ? undefined : add} data-figma="section:title">
      부품
    </StickyHeader>
  );
  if (noSystem)
    return (
      <>
        {title}
        <WaysIn />
      </>
    );
  if (place.state === 'empty')
    return (
      <>
        {title}
        <FirstUseEmpty action={add} data-figma="section:empty">
          아직 부품이 없습니다. 프리셋에서 필요한 부품을 가져오세요.
        </FirstUseEmpty>
      </>
    );
  return (
    <>
      {title}
      <List data-figma="list:parts">
        {parts.map((p) => (
          <ListItem
            key={p.name}
            selected={p === chosen}
            meta={<code>{p.path}</code>}
            trailing={
              <>
                <Tag tone={p.used ? 'ok' : 'neutral'}>{p.used ? '쓰임' : '안 쓰임'}</Tag>
                <Badge tone="neutral">{p.values.length}</Badge>
              </>
            }
            data-figma={`row:${p.name}`}
            {...to({ screen: 'parts', item: p.name }, 'replace')}
          >
            {p.name} · {p.ko}
          </ListItem>
        ))}
      </List>
    </>
  );
}

export function PartsAside({ place }: { place: Place }) {
  if (place.state || projectOf(place).noDesignSystem) return null;
  const chosen = chosenOf(place);
  return (
    <>
      <StickyHeader
        scrolled="false"
        data-figma="section:part"
        action={
          <Button
            variant="danger"
            size="s"
            data-figma="button:delete-part"
            {...to({ screen: 'parts', dialog: 'change', dstate: 'in-use', item: chosen.name })}
          >
            지우기
          </Button>
        }
      >
        {chosen.name}
      </StickyHeader>
      <Divider type="label">쓰는 값 {chosen.values.length}</Divider>
      <List density="compact" data-figma="list:part-values">
        {chosen.values.slice(0, 10).map((v) => (
          <ListItem key={v} data-figma={`link:value${v}`} {...to(valuePlace(v))}>
            <code>{v}</code>
          </ListItem>
        ))}
      </List>
      <Link
        type="standalone"
        href="/app/values"
        data-figma="link:all-values"
        {...to({ screen: 'values' })}
      >
        값 {chosen.values.length}개 모두 값에서 보기
      </Link>
      <Divider type="label">이 부품을 쓰는 파일 {chosen.usedBy.length}</Divider>
      <List density="compact" data-figma="list:used-by">
        {chosen.usedBy.map((f) => (
          <ListItem key={f} trailing={null}>
            <code>{f}</code>
          </ListItem>
        ))}
      </List>
    </>
  );
}
