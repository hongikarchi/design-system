/* The program's screens (docs/SPEC.md, "Screens"; docs/DESIGN.md, "The program's screens") with sample data and no
   back end (issue #60): the frame (side column, top bar) around the screen the address names, and a dialog over it.
   Every screen and state opens by its own address (src/lib/program/nav.ts), which is also how each is put on the
   Figma canvas (scripts/figma-screens.ts). */
import type { ReactNode } from 'react';
import './app.css';
import { AppFrame } from '../components/app-frame/AppFrame';
import { Banner } from '../components/banner/Banner';
import { Divider } from '../components/divider/Divider';
import { List, ListItem } from '../components/list/List';
import { StatusDot } from '../components/status-dot/StatusDot';
import { StickyHeader } from '../components/sticky-header/StickyHeader';
import { Tag } from '../components/tag/Tag';
import { Toast } from '../components/toast/Toast';
import { Tooltip, TooltipAnchor } from '../components/tooltip/Tooltip';
import { TreeView, type TreeNode } from '../components/tree-view/TreeView';
import {
  projectScreens,
  screens,
  to,
  usePlace,
  type Place,
  type ScreenId,
} from '../lib/program/nav';
import { missingProject, openProject, projects, type SampleProject } from '../lib/program/sample';
import { uiIcon } from '../lib/ui/react';
import Activity, { ActivityAside } from './Activity';
import ChangeDialog from './ChangeDialog';
import FigmaVariables from './FigmaVariables';
import FromCode from './FromCode';
import LinkProject from './LinkProject';
import Overview from './Overview';
import Parts, { PartsAside } from './Parts';
import Presets from './Presets';
import ProjectMap from './ProjectMap';
import Projects from './Projects';
import { ErrorNotice, RootMissing, Unreadable } from './Notices';
import Values from './Values';

const ko = (id: ScreenId) => screens.find((s) => s.id === id)!.ko;

type Page = (p: { place: Place }) => ReactNode;
/** Each screen, and its own column at the right where it has one. */
const pages: Record<ScreenId, { Screen: Page; Aside?: Page }> = {
  projects: { Screen: Projects },
  overview: { Screen: Overview },
  values: { Screen: Values },
  parts: { Screen: Parts, Aside: PartsAside },
  'from-code': { Screen: FromCode },
  map: { Screen: ProjectMap },
  figma: { Screen: FigmaVariables },
  presets: { Screen: Presets },
  activity: { Screen: Activity, Aside: ActivityAside },
};

function Side({ place }: { place: Place }) {
  const inProject = (projectScreens as string[]).includes(place.screen);
  const tree: TreeNode[] = projects.map((p) => ({
    id: p.id,
    label: p.missing ? `${p.name} (폴더 없음)` : p.name,
    icon: p.missing ? <StatusDot tone="danger" aria-label="폴더 없음" /> : undefined,
    expanded: p === openProject,
    selected: false,
    rowProps: {
      'data-figma': `link:project-${p.id}`,
      ...(p === openProject
        ? to({ screen: 'overview' })
        : p.missing
          ? to({ screen: 'overview', state: 'root-missing' })
          : {}),
    },
    children:
      p === openProject
        ? projectScreens.map((s) => ({
            id: s,
            label: ko(s),
            icon: null,
            selected: inProject && place.screen === s,
            rowProps: { 'data-figma': `link:${s}`, ...to({ screen: s }) },
          }))
        : undefined,
  }));
  return (
    <>
      <Divider type="label">프로젝트</Divider>
      <TreeView items={tree} aria-label="프로젝트" data-figma="nav:projects" />
      <Divider type="label">프로그램</Divider>
      <List density="compact" data-figma="nav:program">
        {(['projects', 'presets', 'activity'] as const).map((s) => (
          <ListItem
            key={s}
            selected={place.screen === s}
            trailing={null}
            data-figma={`link:${s}`}
            {...to({ screen: s })}
          >
            {s === 'projects' ? '모든 프로젝트' : ko(s)}
          </ListItem>
        ))}
      </List>
    </>
  );
}

/** The top bar: the open project, its root, layout and branch, and AI access. `layout` overrides the project's
    (none, on a project with no design system yet). */
function Top({
  aiOff,
  project,
  layout = project.layout,
}: {
  aiOff: boolean;
  project: SampleProject;
  layout?: string;
}) {
  return (
    <>
      <StickyHeader scrolled="false" data-figma="section:project">
        {project.name} <code>{project.root}</code>
      </StickyHeader>
      <Tag data-figma="tag:layout">구성: {layout}</Tag>
      <Tag data-figma="tag:branch">
        {uiIcon('branch', 's')}
        {project.branch}
      </Tag>
      <TooltipAnchor>
        <StatusDot
          tone={aiOff ? 'danger' : 'ok'}
          tabIndex={0}
          aria-describedby="ai-tip"
          data-figma="status:ai"
        >
          {aiOff ? 'AI 연결 꺼짐' : 'AI 연결 켜짐'}
        </StatusDot>
        <Tooltip id="ai-tip" side="bottom">
          Claude와 Codex가 이 프로그램을 쓸 수 있는지
        </Tooltip>
      </TooltipAnchor>
    </>
  );
}

export default function App() {
  const place = usePlace();
  document.title = 'design-system';
  const aiOff = place.state === 'ai-off';
  /* a notice that replaces every screen of the project */
  const notice = {
    'root-missing': RootMissing,
    unreadable: Unreadable,
    error: ErrorNotice,
  }[place.state ?? ''];
  const { Screen, Aside } = notice ? { Screen: notice, Aside: undefined } : pages[place.screen];
  const aside = Aside && <Aside place={place} />;
  return (
    <>
      <AppFrame
        side={<Side place={place} />}
        topBar={
          <Top
            aiOff={aiOff}
            project={place.state === 'root-missing' ? missingProject : openProject}
            {...(place.state === 'no-design-system' ? { layout: '없음' } : {})}
          />
        }
        aside={aside ? 'right' : 'none'}
        asideContent={aside}
        data-figma="app-frame:window"
      >
        {aiOff && (
          <Banner
            type="danger"
            hasAction="false"
            detail="포트 4174를 다른 프로그램이 쓰고 있습니다. 그 프로그램을 끄고 이 프로그램을 다시 켜면 AI가 다시 쓸 수 있습니다."
            data-figma="banner:ai-off"
          >
            AI 연결이 꺼져 있습니다
          </Banner>
        )}
        <Screen place={place} />
      </AppFrame>
      {place.state === 'agent-notice' && (
        <Toast data-figma="toast:agent" {...to({ screen: 'activity' })}>
          에이전트가 사무실 웹사이트의 --color-cta 바꾸기를 미리 봤습니다 · 활동에서 보기
        </Toast>
      )}
      {place.state === 'written' && (
        <Toast data-figma="toast:written" {...to({ screen: 'activity' })}>
          파일 2개를 썼습니다 · 활동에서 보기
        </Toast>
      )}
      {place.dialog === 'link-project' && <LinkProject place={place} />}
      {place.dialog === 'change' && <ChangeDialog place={place} />}
    </>
  );
}
