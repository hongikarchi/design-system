/* 할 일: the same tasks seen five ways. The tabs in the bar are the one way from one to another. */
import { useState, type ReactNode } from 'react';
import { Avatar } from '../../components/avatar/Avatar';
import { Button } from '../../components/button/Button';
import { DependencyMap } from '../../components/dependency-map/DependencyMap';
import { DetailPanelSection } from '../../components/detail-panel/DetailPanel';
import { DueDate } from '../../components/due-date/DueDate';
import { Icon } from '../../components/icon/Icon';
import { KanbanBoard } from '../../components/kanban-board/KanbanBoard';
import { List, ListItem } from '../../components/list/List';
import { MonthView } from '../../components/month-view/MonthView';
import { PanelGrid } from '../../components/panel-grid/PanelGrid';
import { Person } from '../../components/person/Person';
import { ScheduleBars } from '../../components/schedule-bars/ScheduleBars';
import { SplitPane, SplitView } from '../../components/split-view/SplitView';
import { StatusTag } from '../../components/status-tag/StatusTag';
import { Table, TableCell, TableHead, TableRow } from '../../components/table/Table';
import { Tag } from '../../components/tag/Tag';
import { TaskCard } from '../../components/task-card/TaskCard';
import { TopTabs } from '../../components/top-tabs/TopTabs';
import { buildings, events, holidays, states, tasks, today, type Task } from './content';
import { Shell, type Ground } from './Shell';

export const taskViews = [
  { id: 'list', label: '목록', icon: 'list' },
  { id: 'board', label: '보드', icon: 'kanban' },
  { id: 'schedule', label: '일정', icon: 'align-left' },
  { id: 'calendar', label: '달력', icon: 'calendar' },
  { id: 'map', label: '관계도', icon: 'workflow' },
] as const;
export type TaskView = (typeof taskViews)[number]['id'];

const at = (t: Task) => buildings.find((b) => b.id === t.building)!;
const due = (t: Task) => <DueDate date={t.due} today={today} soon={1} dates="numbers" />;
const byDue = [...tasks].sort((a, b) => a.due.localeCompare(b.due));

function TaskTable({ onOpen }: { onOpen: (id: string) => void }) {
  return (
    <Table
      frame="none"
      scroll="page"
      aria-label="할 일"
      headerRow={
        <>
          <TableHead plain>이름</TableHead>
          <TableHead plain>건물</TableHead>
          <TableHead plain>상태</TableHead>
          <TableHead plain>담당</TableHead>
          <TableHead plain num>
            마감
          </TableHead>
        </>
      }
    >
      {byDue.map((t) => (
        <TableRow key={t.id}>
          <TableCell header>
            <button type="button" onClick={() => onOpen(t.id)}>
              {t.title}
            </button>
          </TableCell>
          <TableCell>
            <Tag category={at(t).category}>{at(t).name}</Tag>
          </TableCell>
          <TableCell>
            <StatusTag look="text" status={t.status} />
          </TableCell>
          <TableCell>
            <Person size="s">{t.who}</Person>
          </TableCell>
          <TableCell num>{due(t)}</TableCell>
        </TableRow>
      ))}
    </Table>
  );
}

const board = (ground: Ground, onOpen: (id: string) => void) => (
  <KanbanBoard
    aria-label="보드"
    height="fill"
    laneWidth="least"
    narrow="tabs"
    look={ground === 'panels' ? 'framed' : 'plain'}
    onOpen={onOpen}
    defaultLanes={states.map((s) => ({
      id: s.id,
      status: s.id,
      label: s.label,
      title: <StatusTag look="quiet" status={s.id} />,
      cards: byDue
        .filter((t) => t.status === s.id)
        .map((t) => ({
          id: t.id,
          'aria-label': t.title,
          title: (
            <TaskCard
              category={at(t).category}
              tag={<Tag category={at(t).category}>{at(t).name}</Tag>}
              done={t.done}
              total={t.total}
              due={due(t)}
              next={t.who}
              nextIcon={<Icon name="user" size="s" />}
            >
              {t.title}
            </TaskCard>
          ),
        })),
    }))}
  />
);

const schedule = (onOpen: (id: string) => void) => (
  <ScheduleBars
    today={today}
    from="2026-12-21"
    to="2027-01-20"
    events={events}
    onOpen={onOpen}
    rows={byDue.map((t) => ({
      id: t.id,
      title: t.title,
      start: t.start,
      end: t.due,
      done: t.done / t.total,
      category: at(t).category,
      lead: <StatusTag look="sign" status={t.status} />,
      note: `${t.done} / ${t.total}`,
    }))}
  />
);

const map = (
  <DependencyMap
    word="할 일"
    nodes={tasks.map((t) => ({
      id: t.id,
      title: t.title,
      category: at(t).category,
      lead: <Tag category={at(t).category}>{at(t).name}</Tag>,
    }))}
    links={tasks.flatMap((t) => (t.after ?? []).map((from) => ({ from, to: t.id })))}
  />
);

/** What each day of the calendar holds. */
const days = Object.fromEntries(
  [
    ...new Set([
      ...events.map((e) => e.date),
      ...tasks.map((t) => t.due),
      ...Object.keys(holidays),
    ]),
  ].map((day) => [
    day,
    {
      rest: holidays[day],
      names: [
        ...events.filter((e) => e.date === day).map((e) => e.label),
        ...tasks.filter((t) => t.due === day).map((t) => t.title),
      ],
    },
  ]),
);

export function Tasks({
  ground,
  view,
  onView,
  onOpen = () => {},
  onNew,
}: {
  ground: Ground;
  view: TaskView;
  onView?: (view: TaskView) => void;
  /** Called with the id of the task pressed: the page goes to it. */
  onOpen?: (id: string) => void;
  /** Goes to the form of a new task. */
  onNew?: () => void;
}) {
  const [day, setDay] = useState('2026-12-30');
  const ofDay = tasks.filter((t) => t.due === day);
  const bodies: Record<TaskView, () => ReactNode> = {
    list: () => <TaskTable onOpen={onOpen} />,
    board: () => board(ground, onOpen),
    schedule: () => schedule(onOpen),
    calendar: () => (
      <PanelGrid height="fill">
        <MonthView
          dates="numbers"
          height="fill"
          namesShown={3}
          days={days}
          today={today}
          value={day}
          onChange={setDay}
        />
        <DetailPanelSection heading={day.replaceAll('-', '.')} level={2}>
          <List lines="two" leading="avatar">
            {ofDay.map((t) => (
              <ListItem
                key={t.id}
                leadingContent={<Avatar size="s">{t.who[0]}</Avatar>}
                meta={at(t).name}
                onClick={() => onOpen(t.id)}
              >
                {t.title}
              </ListItem>
            ))}
          </List>
        </DetailPanelSection>
      </PanelGrid>
    ),
    map: () => map,
  };
  return (
    <Shell at="tasks" ground={ground}>
      <SplitView
        bar="page"
        heading="할 일"
        headingLevel={1}
        scale="large"
        ground={ground}
        sheet="start"
        form="place"
        panes="one"
        tabsPlace="beside"
        tabs={
          <TopTabs
            panel="none"
            listLabel="보기"
            tabs={taskViews.map((v) => ({
              id: v.id,
              label: v.label,
              icon: <Icon name={v.icon} size="s" />,
            }))}
            selected={view}
            onSelectedChange={(id) => onView?.(id as TaskView)}
          />
        }
        actions={
          <Button size="s" icon="start" iconContent={<Icon name="plus" size="s" />} onClick={onNew}>
            새 할 일
          </Button>
        }
        start={
          <SplitPane side="start" aria-label={taskViews.find((v) => v.id === view)!.label}>
            {bodies[view]()}
          </SplitPane>
        }
      />
    </Shell>
  );
}
