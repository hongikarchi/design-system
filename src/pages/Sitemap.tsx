/* 사이트맵 (Sitemap): the program's screens and how they lead on (docs/SPEC.md, "Screens" and "Flow"), one link per place
   and state (src/lib/program/frames.ts). Not a screen of the program. */
import { AppFrame } from '../components/app-frame/AppFrame';
import { Divider } from '../components/divider/Divider';
import { Link } from '../components/link/Link';
import { List, ListItem } from '../components/list/List';
import { StickyHeader } from '../components/sticky-header/StickyHeader';
import { Table, TableCell, TableHead, TableRow } from '../components/table/Table';
import { Tag } from '../components/tag/Tag';
import { allFrames, frameGroups, frameName, hrefOf, type Frame } from '../lib/program/frames';
import './sitemap.css';

const link = (f: Frame, ko = f.ko) => (
  <Link key={ko} href={hrefOf(f)} data-to={frameName(f.id)} data-figma={`link:${frameName(f.id)}`}>
    {ko}
  </Link>
);
const at = (id: string, ko?: string) =>
  link(
    allFrames.find((f) => f.id === id)!,
    ko,
  );

/** SPEC's "Flow", each step a way to the place it names. */
const flows = [
  [
    at('projects', '프로젝트 고르기'),
    at('link-project'),
    at('no-design-system'),
    at('overview', '개요'),
  ],
  [
    at('overview', '개요'),
    at('parts', '부품'),
    at('values', '값'),
    at('from-code', '코드에서 찾기'),
    at('map', '디자인 파일 위치'),
    at('figma', 'Figma 변수'),
    at('activity', '활동'),
  ],
  [at('parts-preset'), at('change-part', '변경 미리보기'), at('parts', '부품')],
  [
    at('values-chosen', '고른 값을 바꿈'),
    at('values', '변경에 모임'),
    at('change-part', '변경 미리보기'),
    at('values', '값'),
  ],
  [
    at('from-code', '코드에서 찾기'),
    at('from-code-keep'),
    at('change-part', '변경 미리보기'),
    at('values', '값'),
  ],
  [at('agent-notice'), at('activity', '활동')],
];

export default function Sitemap() {
  document.title = 'design-system 사이트맵';
  return (
    <AppFrame
      data-figma="frame:sitemap"
      side={
        <>
          <Divider type="label">화면</Divider>
          <List density="compact" row="plain">
            {frameGroups.map((g) => (
              <ListItem key={g.ko} meta={String(g.frames.length)} trailing={null}>
                {g.ko}
              </ListItem>
            ))}
          </List>
        </>
      }
      topBar={
        <StickyHeader scrolled="false" action={<Tag>그림 {allFrames.length}장</Tag>}>
          사이트맵 · 화면과 흐름
        </StickyHeader>
      }
    >
      <StickyHeader scrolled="false">화면과 상태</StickyHeader>
      <Table
        density="compact"
        scroll="page"
        data-figma="table:screens"
        headerRow={
          <>
            <TableHead plain>화면</TableHead>
            <TableHead plain>열면 바로 보이는 것</TableHead>
            <TableHead plain>연 다음 눌러야 보이는 것</TableHead>
          </>
        }
      >
        {frameGroups.map((g) => (
          <TableRow key={g.ko} data-figma={`row:${g.ko}`}>
            <TableCell>{g.ko}</TableCell>
            {[false, true].map((pressed) => (
              <TableCell wrap key={String(pressed)}>
                {g.frames
                  .filter((f) => !!f.press === pressed)
                  .flatMap((f, i) => [i ? ' · ' : null, link(f)])}
              </TableCell>
            ))}
          </TableRow>
        ))}
      </Table>
      <StickyHeader scrolled="false">흐름</StickyHeader>
      <List density="compact" row="plain" data-figma="list:flows">
        {flows.map((steps, i) => (
          <ListItem key={i} trailing={null}>
            {steps.flatMap((s, j) => [j ? ' → ' : null, <span key={j}>{s}</span>])}
          </ListItem>
        ))}
      </List>
    </AppFrame>
  );
}
