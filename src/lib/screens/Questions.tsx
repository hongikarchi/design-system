/* 문의: a list, and what is pressed in it opened beside it. Closed, the list has the whole width. */
import { useState } from 'react';
import { BackNavigation } from '../../components/back-navigation/BackNavigation';
import { Avatar } from '../../components/avatar/Avatar';
import { CommentBox } from '../../components/comment-box/CommentBox';
import { CommentItem } from '../../components/comment-item/CommentItem';
import { DetailPanel } from '../../components/detail-panel/DetailPanel';
import { GroupedList } from '../../components/grouped-list/GroupedList';
import { PageHeader } from '../../components/page-header/PageHeader';
import { SplitAlone, SplitPane, SplitView } from '../../components/split-view/SplitView';
import { buildings, questions, type Question } from './content';
import { Shell, type Ground } from './Shell';

const place = (q: Question) => buildings.find((b) => b.id === q.building)!.name;
const row = (q: Question) => ({
  id: q.id,
  title: q.title,
  icon: <Avatar size="s">{q.who[0]}</Avatar>,
  meta: `${q.who}, ${place(q)}`,
  /* the hour is in the opened one: beside it a title is cut in a list of 300 */
  date: q.time.slice(0, 10),
});

export function Questions({ ground }: { ground?: Ground }) {
  const [open, setOpen] = useState<string | undefined>(questions[0]!.id);
  /* on a phone the list comes first; what is pressed in it takes the window */
  const [shown, setShown] = useState(false);
  const one = questions.find((q) => q.id === open);
  return (
    <Shell at="questions" ground={ground} opened={shown}>
      <SplitView
        bar="page"
        leading={
          shown && (
            <SplitAlone>
              <BackNavigation aria-label="문의 목록으로 돌아가기" onClick={() => setShown(false)} />
            </SplitAlone>
          )
        }
        heading="문의"
        headingLevel={1}
        scale="large"
        ground={ground}
        panes={one ? 'two' : 'one'}
        narrow="start"
        show={shown ? 'end' : 'start'}
        form="place"
        resizable="true"
        start={
          <SplitPane side="start" aria-label="문의 목록">
            <GroupedList
              fold="false"
              count="beside"
              lines="two"
              scroll="page"
              ground={ground === 'recessed' && one ? 'recessed' : 'page'}
              selected={open}
              onSelectedChange={(id) => {
                setOpen(id);
                setShown(true);
              }}
              groups={[
                {
                  id: 'new',
                  title: '답할 문의',
                  rows: questions.filter((q) => q.state === 'new').map(row),
                },
                {
                  id: 'answered',
                  title: '답한 문의',
                  rows: questions.filter((q) => q.state === 'answered').map(row),
                },
              ]}
            />
          </SplitPane>
        }
        end={
          one && (
            <SplitPane side="end" aria-label="연 문의">
              <DetailPanel
                key={one.id}
                aria-label={one.title}
                where={place(one)}
                onClose={() => {
                  setOpen(undefined);
                  setShown(false);
                }}
                write={<CommentBox label="답" placeholder="답 쓰기" />}
              >
                <PageHeader size="s">{one.title}</PageHeader>
                {one.messages.map((m) => (
                  <CommentItem key={m.time} author={m.who} time={m.time}>
                    {m.text}
                  </CommentItem>
                ))}
              </DetailPanel>
            </SplitPane>
          )
        }
      />
    </Shell>
  );
}
