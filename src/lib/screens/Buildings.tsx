/* 건물: what is known of one, its people, and the values that stay masked until someone asks for them. */
import { useState } from 'react';
import { BackNavigation } from '../../components/back-navigation/BackNavigation';
import { Avatar } from '../../components/avatar/Avatar';
import { Button } from '../../components/button/Button';
import { DetailPanelSection } from '../../components/detail-panel/DetailPanel';
import { KeyValueList } from '../../components/key-value-list/KeyValueList';
import { List, ListItem } from '../../components/list/List';
import { MaskedValue } from '../../components/masked-value/MaskedValue';
import { PageHeader } from '../../components/page-header/PageHeader';
import { SplitAlone, SplitPane, SplitView } from '../../components/split-view/SplitView';
import { buildings } from './content';
import { Shell, type Ground } from './Shell';

export function Buildings({
  ground,
  onAsk,
}: {
  ground?: Ground;
  /** Fetches one masked value of a building, to show or to copy it. The server checks who asks. */
  onAsk: (building: string, name: string) => Promise<string | null>;
}) {
  const [id, setId] = useState(buildings[0]!.id);
  /* where one pane is seen the list comes first, as in 문의 */
  const [shown, setShown] = useState(false);
  const one = buildings.find((b) => b.id === id)!;
  return (
    <Shell at="buildings" ground={ground} opened={shown}>
      <SplitView
        bar="page"
        leading={
          shown && (
            <SplitAlone>
              <BackNavigation aria-label="건물 목록으로 돌아가기" onClick={() => setShown(false)} />
            </SplitAlone>
          )
        }
        heading="건물"
        headingLevel={1}
        scale="large"
        ground={ground}
        form="place"
        show={shown ? 'end' : 'start'}
        narrow="start"
        width={300}
        actions={
          <Button size="s" variant="secondary">
            고치기
          </Button>
        }
        start={
          <SplitPane side="start" aria-label="건물 목록">
            <List leading="avatar">
              {buildings.map((b) => (
                <ListItem
                  key={b.id}
                  leadingContent={<Avatar>{b.name[0]}</Avatar>}
                  trailing={null}
                  selected={b.id === id}
                  onClick={() => {
                    setId(b.id);
                    setShown(true);
                  }}
                >
                  {b.name}
                </ListItem>
              ))}
            </List>
          </SplitPane>
        }
        end={
          <SplitPane side="end" aria-label={one.name}>
            <PageHeader size="s" scale="large">
              {one.name}
            </PageHeader>
            <KeyValueList columns="2" items={one.facts} />
            <DetailPanelSection heading="출입과 계정">
              {one.secrets.map((name) => (
                <MaskedValue
                  key={name}
                  name={name}
                  record={one.id}
                  onAsk={() => onAsk(one.id, name)}
                />
              ))}
            </DetailPanelSection>
            <DetailPanelSection heading="사람">
              <List row="plain" leading="avatar" lines="two">
                {one.people.map((p) => (
                  <ListItem
                    key={p.name}
                    leadingContent={<Avatar>{p.name[0]}</Avatar>}
                    meta={p.role}
                    amount={p.phone}
                  >
                    {p.name}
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
