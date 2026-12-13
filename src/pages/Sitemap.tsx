/* 사이트맵 (Sitemap): the program's screens and how they lead on (docs/SPEC.md, "Screens" and "Flow"), drawn as one
   picture for the Figma canvas next to the screens themselves. Every name on it leads to that screen's frame. Not a
   screen of the program. */
import { AppFrame } from '../components/app-frame/AppFrame';
import { Divider } from '../components/divider/Divider';
import { Link } from '../components/link/Link';
import { List, ListItem } from '../components/list/List';
import { StickyHeader } from '../components/sticky-header/StickyHeader';
import { Table, TableCell, TableHead, TableRow } from '../components/table/Table';
import { Tag } from '../components/tag/Tag';
import { allFrames, frameGroups, type FramePlace } from '../lib/program/frames';
import { frameName, hrefOf, type Place } from '../lib/program/nav';
import './app.css';

const link = (f: FramePlace, i: number) => (
  <Link
    key={i}
    href={hrefOf(f.place)}
    data-to={frameName(f.place)}
    data-figma={`link:${frameName(f.place)}`}
  >
    {f.ko}
  </Link>
);
const at = (ko: string, place: Place) => link({ ko, place }, 0);

/** SPEC's "Flow", each step a way to the frame it names. */
const flows = [
  [
    at('프로젝트', { screen: 'projects' }),
    at('프로젝트 연결', { screen: 'projects', dialog: 'link-project' }),
    at('개요', { screen: 'overview' }),
  ],
  [
    at('개요', { screen: 'overview' }),
    at('값', { screen: 'values' }),
    at('부품', { screen: 'parts' }),
    at('코드에서 찾기', { screen: 'from-code' }),
    at('대응 파일', { screen: 'map' }),
    at('Figma 변수', { screen: 'figma' }),
  ],
  [
    at('디자인 시스템 없음', { screen: 'overview', state: 'no-design-system' }),
    at('대응 파일', { screen: 'map' }),
    at('프리셋 (대상)', { screen: 'presets', state: 'apply' }),
    at('빈 디자인 시스템 만들기', {
      screen: 'overview',
      state: 'no-design-system',
      dialog: 'change',
      dstate: 'create-system',
    }),
    at('코드에서 찾기', { screen: 'from-code' }),
  ],
  [
    at('부품', { screen: 'parts' }),
    at('프리셋 (대상)', { screen: 'presets', state: 'target' }),
    at('변경 미리보기', { screen: 'presets', state: 'target', dialog: 'change', dstate: 'part' }),
    at('프리셋', { screen: 'presets', state: 'target' }),
  ],
  [
    at('쓰는 모든 동작', { screen: 'values', state: 'edit' }),
    at('변경 미리보기', { screen: 'values', dialog: 'change' }),
    at('온 화면', { screen: 'values' }),
  ],
  [
    at('에이전트 알림', { screen: 'overview', state: 'agent-notice' }),
    at('활동', { screen: 'activity' }),
  ],
];

export default function Sitemap() {
  document.title = 'design-system 사이트맵';
  return (
    <AppFrame
      data-figma="frame:sitemap"
      side={
        <>
          <Divider type="label">화면</Divider>
          <List density="compact">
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
        data-figma="table:screens"
        headerRow={
          <>
            <TableHead>화면</TableHead>
            <TableHead>상태와 대화상자</TableHead>
          </>
        }
      >
        {frameGroups.map((g) => {
          /* a group that opens on a screen of its own links its name there; the shared notices have none */
          const first = g.frames[0]!.place;
          const own = !(first.dialog ? first.dstate : first.state);
          const rest = own ? g.frames.slice(1) : g.frames;
          return (
            <TableRow key={g.ko} data-figma={`row:${g.ko}`}>
              <TableCell>{own ? link({ ko: g.ko, place: first }, 0) : g.ko}</TableCell>
              <TableCell>{rest.flatMap((f, i) => [i ? ' · ' : null, link(f, i + 1)])}</TableCell>
            </TableRow>
          );
        })}
      </Table>
      <StickyHeader scrolled="false">흐름</StickyHeader>
      <List density="compact" data-figma="list:flows">
        {flows.map((steps, i) => (
          <ListItem key={i} trailing={null}>
            {steps.flatMap((s, j) => [j ? ' → ' : null, <span key={j}>{s}</span>])}
          </ListItem>
        ))}
      </List>
    </AppFrame>
  );
}
