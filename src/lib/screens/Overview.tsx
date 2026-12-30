/* 개요: what waits for me, how far each building is, and how the hours went. */
import { Avatar } from '../../components/avatar/Avatar';
import { ColumnChart } from '../../components/column-chart/ColumnChart';
import { DetailPanelSection } from '../../components/detail-panel/DetailPanel';
import { DueDate } from '../../components/due-date/DueDate';
import { List, ListItem } from '../../components/list/List';
import { ScheduleBars } from '../../components/schedule-bars/ScheduleBars';
import { SplitPane, SplitView } from '../../components/split-view/SplitView';
import { StatTile } from '../../components/stat-tile/StatTile';
import { buildings, hours, product, tasks, today } from './content';
import { Shell, type Ground } from './Shell';

const nameOf = (id: string) => buildings.find((b) => b.id === id)!.name;

export function Overview({
  ground,
  onOpen,
}: {
  ground?: Ground;
  /** Called with the id of the task pressed: the page goes to it. */
  onOpen?: (id: string) => void;
}) {
  const last = hours.at(-1)!;
  const soon = [...tasks].sort((a, b) => a.due.localeCompare(b.due)).slice(0, 8);
  return (
    <Shell at="overview" ground={ground}>
      <SplitView
        bar="page"
        heading="개요"
        headingLevel={1}
        scale="large"
        ground={ground}
        sheet="start"
        narrow="end"
        width={380}
        start={
          <SplitPane side="start" aria-label="시간과 건물">
            <StatTile size="l" frame="flush" label="이번 달 쓴 시간" unit="시간">
              {String(last.value)}
            </StatTile>
            <ColumnChart label="달마다 쓴 시간" unit="시간" axis height="fill" points={hours} />
            <ScheduleBars
              heading="건물"
              today={today}
              from="2026-12-01"
              to="2027-01-31"
              rows={buildings.map((b) => ({
                id: b.id,
                title: b.name,
                start: b.start,
                end: b.end,
                done: b.done / b.total,
                category: b.category,
                note: `${b.done} / ${b.total}`,
                href: product.places.find((p) => p.id === 'buildings')!.href,
              }))}
            />
          </SplitPane>
        }
        end={
          <SplitPane side="end" aria-label="마감이 가까운 할 일">
            <DetailPanelSection heading="마감이 가까운 할 일" level={2}>
              <List lines="two" leading="avatar">
                {soon.map((t) => (
                  <ListItem
                    key={t.id}
                    leadingContent={<Avatar size="s">{t.who[0]}</Avatar>}
                    meta={nameOf(t.building)}
                    amount={<DueDate date={t.due} today={today} soon={1} dates="numbers" />}
                    trailing={null}
                    onClick={() => onOpen?.(t.id)}
                  >
                    {t.title}
                  </ListItem>
                ))}
              </List>
            </DetailPanelSection>
          </SplitPane>
        }
      />
    </Shell>
  );
}
