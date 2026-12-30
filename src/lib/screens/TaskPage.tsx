/* 할 일 하나: one task on a page of its own; what is done with it at the left, its facts at the right. */
import { BackNavigation } from '../../components/back-navigation/BackNavigation';
import { Button } from '../../components/button/Button';
import { Checklist } from '../../components/checklist/Checklist';
import { CommentBox } from '../../components/comment-box/CommentBox';
import { CommentItem } from '../../components/comment-item/CommentItem';
import { DetailPanelSection } from '../../components/detail-panel/DetailPanel';
import { DueDate } from '../../components/due-date/DueDate';
import { Icon } from '../../components/icon/Icon';
import { KeyValueList } from '../../components/key-value-list/KeyValueList';
import { List, ListItem } from '../../components/list/List';
import { PageHeader } from '../../components/page-header/PageHeader';
import { Person } from '../../components/person/Person';
import { SplitPane, SplitView } from '../../components/split-view/SplitView';
import { StatusTag } from '../../components/status-tag/StatusTag';
import { Tag } from '../../components/tag/Tag';
import { buildings, opened, tasks, today } from './content';
import { Shell, type Ground } from './Shell';

export function TaskPage({ ground, onBack }: { ground?: Ground; onBack?: () => void }) {
  const task = tasks.find((t) => t.id === opened.id)!;
  const place = buildings.find((b) => b.id === task.building)!;
  const next = tasks.filter((t) => t.after?.includes(task.id));
  return (
    <Shell at="tasks" ground={ground} opened>
      <SplitView
        bar="page"
        leading={<BackNavigation aria-label="할 일로 돌아가기" onClick={onBack} />}
        heading="할 일"
        headingLevel={1}
        scale="large"
        ground={ground}
        sheet="start"
        narrow="end"
        width={340}
        actions={
          <>
            <Button size="s" variant="secondary">
              검토 요청
            </Button>
            <Button size="s">완료</Button>
          </>
        }
        start={
          <SplitPane side="start" aria-label={task.title} foot={<CommentBox />}>
            <PageHeader size="s" scale="large">
              {task.title}
            </PageHeader>
            <p>{opened.text}</p>
            <Checklist header="단계" progress="true" items={opened.steps} />
            <DetailPanelSection heading="댓글" count={opened.comments.length}>
              {opened.comments.map((c) => (
                <CommentItem key={c.time} author={c.who} time={c.time}>
                  {c.text}
                </CommentItem>
              ))}
            </DetailPanelSection>
          </SplitPane>
        }
        end={
          <SplitPane side="end" aria-label="정보">
            <KeyValueList
              rules="none"
              items={[
                { label: '상태', value: <StatusTag look="text" status={task.status} /> },
                { label: '건물', value: <Tag category={place.category}>{place.name}</Tag> },
                { label: '담당', value: <Person size="s">{task.who}</Person> },
                { label: '검토', value: <Person size="s">{opened.reviewer}</Person> },
                {
                  label: '마감',
                  value: (
                    <DueDate date={task.due} today={today} soon={1} dates="numbers" align="start" />
                  ),
                },
              ]}
            />
            <DetailPanelSection heading="파일">
              <List leading="icon">
                {opened.files.map((f) => (
                  <ListItem
                    key={f.name}
                    leadingContent={<Icon name="file" />}
                    amount={f.size}
                    trailing={null}
                  >
                    {f.name}
                  </ListItem>
                ))}
              </List>
            </DetailPanelSection>
            <DetailPanelSection heading="다음 할 일">
              <List>
                {next.map((t) => (
                  <ListItem
                    key={t.id}
                    amount={<DueDate date={t.due} today={today} soon={1} dates="numbers" />}
                    trailing={null}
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
