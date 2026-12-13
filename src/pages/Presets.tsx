/* 프리셋 (Presets): the presets and one preset's catalogue (docs/SPEC.md, "프리셋"). The state `target` is the screen
   opened from 부품 or 개요 with the open project as the target, where each item can be added. Each item is shown as it
   looks: the React component itself. */
import type { ReactNode } from 'react';
import { Badge } from '../components/badge/Badge';
import { Banner } from '../components/banner/Banner';
import { Button } from '../components/button/Button';
import { Card } from '../components/card/Card';
import { FirstUseEmpty } from '../components/first-use-empty/FirstUseEmpty';
import { Select } from '../components/select/Select';
import { StatusDot } from '../components/status-dot/StatusDot';
import { StickyHeader } from '../components/sticky-header/StickyHeader';
import { Tag } from '../components/tag/Tag';
import { Table, TableCell, TableHead, TableRow } from '../components/table/Table';
import { TextField } from '../components/text-field/TextField';
import { ValueSwatch } from '../components/value-swatch/ValueSwatch';
import { frameName, go, to, type Place } from '../lib/program/nav';
import { parts, preset, projectOf, projects } from '../lib/program/sample';

/** A few of the preset's items, each drawn by its own component, with the part that brings it. */
const items: { id: string; ko: string; part: string; look: ReactNode }[] = [
  { id: 'button', ko: '버튼', part: 'button', look: <Button variant="primary">저장</Button> },
  { id: 'tag', ko: '태그', part: 'tag', look: <Tag tone="ok">완료</Tag> },
  {
    id: 'text-field',
    ko: '입력 칸',
    part: 'text-field',
    look: <TextField label="이름" placeholder="홍길동" />,
  },
  {
    id: 'status-dot',
    ko: '상태 점',
    part: 'status-dot',
    look: <StatusDot tone="warn">보류</StatusDot>,
  },
  { id: 'badge', ko: '배지', part: 'badge', look: <Badge>3</Badge> },
  {
    id: 'value-swatch',
    ko: '값 견본',
    part: 'value-swatch',
    look: <ValueSwatch kind="color" value="var(--color-accent)" />,
  },
  { id: 'layout-page', ko: '쪽 (레이아웃)', part: '레이아웃 시스템', look: <Tag>layout-page</Tag> },
];

export default function Presets({ place }: { place: Place }) {
  /* `apply`: the target has no design system yet, so the whole preset can be applied */
  const project = projectOf(place);
  const apply = place.state === 'apply';
  const target = place.state === 'target' || apply;
  /* the project chosen as the target: a project with no design system takes the whole preset */
  const choose = (id: string) => {
    const p = projects.find((x) => x.id === id);
    go(
      p
        ? { screen: 'presets', state: p.noDesignSystem ? 'apply' : 'target', project: p.id }
        : { screen: 'presets' },
      'replace',
    );
  };
  const has = new Set(parts.map((p) => p.name));
  return (
    <>
      <StickyHeader
        scrolled="false"
        data-figma="section:title"
        action={
          apply && (
            <Button
              variant="primary"
              data-figma="button:apply-all"
              {...to({ screen: 'presets', state: 'apply', dialog: 'change', dstate: 'apply' })}
            >
              전체 적용
            </Button>
          )
        }
      >
        프리셋
      </StickyHeader>
      {place.state === 'no-projects' ? (
        <FirstUseEmpty
          layout="row"
          data-figma="section:no-projects"
          action={
            <Button
              variant="primary"
              data-figma="button:link-project"
              {...to({ screen: 'projects', dialog: 'link-project' })}
            >
              프로젝트 연결
            </Button>
          }
        >
          부품을 넣을 프로젝트가 없습니다. 먼저 프로젝트를 연결하세요.
        </FirstUseEmpty>
      ) : (
        <Select
          label="대상 프로젝트"
          options={[
            { value: '', label: '고르지 않음' },
            ...projects.filter((p) => !p.missing).map((p) => ({ value: p.id, label: p.name })),
          ]}
          value={target ? project.id : ''}
          onChange={choose}
          {...(target ? {} : { 'data-to': frameName({ screen: 'presets', state: 'target' }) })}
          data-figma="field:target"
        />
      )}
      <Card
        layout="horizontal"
        state="selected"
        meta={
          <>
            버전 <code>{preset.version}</code> · 값 {preset.values} · 부품 {preset.parts}
          </>
        }
        data-figma="card:preset-office"
      >
        {preset.name}
      </Card>
      {target && !apply && (
        <Banner
          type="info"
          hasAction="false"
          detail="전체 적용은 디자인 시스템이 없는 프로젝트에만 쓸 수 있습니다."
          data-figma="banner:add-parts"
        >
          {project.name}에는 디자인 시스템이 있어 부품을 하나씩 추가합니다
        </Banner>
      )}
      <Table
        density="regular"
        data-figma="table:items"
        headerRow={
          <>
            <TableHead>모양</TableHead>
            <TableHead>항목</TableHead>
            <TableHead>가져오는 부품</TableHead>
            <TableHead />
          </>
        }
      >
        {items.map((it) => (
          <TableRow key={it.id} data-figma={`row:${it.id}`}>
            <TableCell>{it.look}</TableCell>
            <TableCell>
              {it.ko} <code>{it.id}</code>
            </TableCell>
            <TableCell>
              <Tag>{it.part}</Tag>
            </TableCell>
            <TableCell>
              {/* a project with no design system takes parts only through 전체 적용 (no_layout) */}
              {target &&
                !apply &&
                (has.has(it.part) ? (
                  <Button
                    variant="ghost"
                    size="s"
                    data-figma={`button:open-${it.id}`}
                    {...to({ screen: 'parts', item: it.part })}
                  >
                    있음 · 부품에서 열기
                  </Button>
                ) : (
                  <Button
                    variant="secondary"
                    size="s"
                    data-figma={`button:add-${it.id}`}
                    {...to({
                      screen: 'presets',
                      state: 'target',
                      dialog: 'change',
                      dstate: 'part',
                      item: it.part,
                    })}
                  >
                    {it.part === '레이아웃 시스템'
                      ? '레이아웃 시스템 전체 추가'
                      : '이 프로젝트에 추가'}
                  </Button>
                ))}
            </TableCell>
          </TableRow>
        ))}
      </Table>
    </>
  );
}
