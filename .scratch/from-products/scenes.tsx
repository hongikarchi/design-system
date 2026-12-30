// What draw.ts draws: each candidate as it is now and as it would be. The parts are the system's own; what is new stands
// in after.css and in the small stand-ins here. All content is made up.
import type { ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { createRoot, type Root } from 'react-dom/client';
import '../../src/tokens/tokens.css';
import { Accordion } from '../../src/components/accordion/Accordion';
import { BackNavigation } from '../../src/components/back-navigation/BackNavigation';
import { BottomSheet } from '../../src/components/bottom-sheet/BottomSheet';
import { Button } from '../../src/components/button/Button';
import { ColumnChart } from '../../src/components/column-chart/ColumnChart';
import { DateField } from '../../src/components/date-field/DateField';
import { Icon } from '../../src/components/icon/Icon';
import { InlineCalendar } from '../../src/components/inline-calendar/InlineCalendar';
import { InlineError } from '../../src/components/inline-error/InlineError';
import { Kebab } from '../../src/components/kebab/Kebab';
import { List, ListItem } from '../../src/components/list/List';
import { Modal } from '../../src/components/modal/Modal';
import { MonthPicker } from '../../src/components/month-picker/MonthPicker';
import { PhotoViewer } from '../../src/components/photo-viewer/PhotoViewer';
import { SegmentedControl } from '../../src/components/segmented-control/SegmentedControl';
import { Spinner } from '../../src/components/spinner/Spinner';
import { StickyHeader } from '../../src/components/sticky-header/StickyHeader';
import { Table, TableCell, TableHead, TableRow } from '../../src/components/table/Table';
import { TextArea } from '../../src/components/text-area/TextArea';
import { TextField } from '../../src/components/text-field/TextField';
import '../../src/lib/ui/ui.css';
import '../../src/lib/ui/topics';
import './after.css';

const none = () => {};
const Page = ({ children }: { children: ReactNode }) => <main className="np-page">{children}</main>;
const answers = (
  <>
    <Button variant="secondary">취소</Button>
    <Button variant="primary">저장</Button>
  </>
);

/* 1, 2: the same short form */
const form = (
  <div className="np-fields">
    <TextField label="이름" defaultValue="여름 전시 준비" />
    <TextArea label="메모" defaultValue="포스터는 세 가지 안으로 준비합니다." />
  </div>
);
const behind = (
  <Page>
    <h1>할 일</h1>
    <List>
      {['여름 전시 준비', '안내문 고치기', '의자 스무 개 빌리기', '초대장 보내기'].map((t) => (
        <ListItem key={t}>{t}</ListItem>
      ))}
    </List>
  </Page>
);
const sheet = (
  <BottomSheet
    type="content"
    open
    closable="true"
    title="할 일 고치기"
    footer={answers}
    onClose={none}
  >
    {form}
  </BottomSheet>
);
const Layer = ({ after, wide }: Scene) => (
  <>
    {behind}
    {after && wide ? (
      <Modal open header="할 일 고치기" footer={answers} onClose={none}>
        {form}
      </Modal>
    ) : (
      sheet
    )}
  </>
);

/* 3 */
const calendarButton = (
  <span className="np-date__end">
    <Button
      variant="ghost"
      size="s"
      icon="only"
      iconContent={<Icon name="calendar" />}
      aria-label="달력 열기"
    />
  </span>
);
const Dates = ({ after }: Scene) => (
  <>
    <Page>
      <h1>새 일정</h1>
      <TextField label="이름" defaultValue="현장 답사" />
      <div className="np-date">
        <DateField label="날짜" defaultValue="2027-03-18" />
        {after && calendarButton}
      </div>
    </Page>
    {after && (
      <BottomSheet type="content" open closable="true" title="날짜" onClose={none}>
        <InlineCalendar className="np-days" dots="false" value="2027-03-18" today="2027-03-10" />
      </BottomSheet>
    )}
  </>
);

/* 4 */
const Edges = () => (
  <Page>
    <BackNavigation type="arrow-label" className="np-edge">
      모임
    </BackNavigation>
    <h1>봄 소풍</h1>
    <p>토요일 아침 열 시에 정문에서 만납니다.</p>
    <Button variant="ghost" className="np-edge">
      약도 보기
    </Button>
    <h2>준비할 것</h2>
    <List className="np-edge">
      {['도시락', '돗자리', '물 두 병'].map((t) => (
        <ListItem key={t}>{t}</ListItem>
      ))}
    </List>
    <Button variant="ghost" className="np-edge">
      모두 보기
    </Button>
    <i className="np-guide" />
  </Page>
);

/* 5 */
const Title = () => (
  <>
    <div className="np-bar">
      <StickyHeader action={<Kebab aria-label="더 보기" />}>모임</StickyHeader>
    </div>
    <Page>
      <h2>이번 주</h2>
      <List lines="two">
        <ListItem meta="토요일 10:00">봄 소풍</ListItem>
        <ListItem meta="일요일 14:00">책 읽기</ListItem>
      </List>
      <h2>다음 주</h2>
      <List lines="two">
        <ListItem meta="화요일 19:00">사진 정리</ListItem>
      </List>
    </Page>
  </>
);

/* 6 */
const books = [
  '가을 산책',
  '나무 의자',
  '다락방',
  '라디오',
  '마당',
  '바람',
  '사과',
  '아침',
  '자전거',
  '창문',
];
const End = ({ state }: { state: 'loading' | 'failed' | 'end' }) => (
  <div className="np-end">
    {state === 'loading' && (
      <>
        <Spinner size="s" /> 불러오는 중
      </>
    )}
    {state === 'failed' && (
      <>
        <InlineError>더 불러오지 못했습니다.</InlineError>
        <Button variant="secondary" size="s">
          다시 시도
        </Button>
      </>
    )}
    {state === 'end' && '10권을 모두 보았습니다'}
  </div>
);
const Ends = ({ after }: Scene) => (
  <Page>
    <h1>책</h1>
    {after ? (
      <>
        <List>
          {books.slice(0, 5).map((t) => (
            <ListItem key={t}>{t}</ListItem>
          ))}
        </List>
        {(
          [
            ['loading', '끝에 닿았을 때'],
            ['failed', '못 불러왔을 때'],
            ['end', '더 없을 때'],
          ] as const
        ).map(([state, when]) => (
          <section className="np-when" key={state}>
            <small>{when}</small>
            <End state={state} />
          </section>
        ))}
      </>
    ) : (
      <div className="ui-infinite-scroll" data-state="loading" role="region" aria-label="책">
        <ul className="ui-infinite-scroll__list">
          {books.slice(0, 2).map((t, i) => (
            <li className="ui-infinite-scroll__row" key={t}>
              <span>{t}</span>
              <span>{i + 1}</span>
            </li>
          ))}
        </ul>
        <p className="ui-infinite-scroll__status">
          <span data-when="loading">
            <i className="ui-infinite-scroll__spin" />
            불러오는 중
          </span>
        </p>
      </div>
    )}
  </Page>
);

/* 7 */
const facts = [
  ['장소', '작은 회의실'],
  ['시간', '1시간'],
  ['알림', '30분 전'],
] as const;
const Folded = ({ after }: Scene) => (
  <Page>
    <h1>새 모임</h1>
    <TextField label="이름" defaultValue="책 읽기" />
    <div>
      {facts.map(([name, value]) => (
        <Accordion
          key={name}
          className={after ? 'np-value' : undefined}
          header={
            after ? (
              <>
                <span>{name}</span>
                <b>{value}</b>
              </>
            ) : (
              name
            )
          }
        >
          {value}
        </Accordion>
      ))}
    </div>
    <Button variant="primary">만들기</Button>
  </Page>
);

/* 8 */
const Month = ({ after }: Scene) => (
  <Page>
    <h1>쓴 돈</h1>
    {after ? (
      <div className="np-turn">
        <Button
          variant="ghost"
          icon="only"
          iconContent={<Icon name="chevron-left" />}
          aria-label="이전 달"
        />
        <h2>2027년 3월</h2>
        <Button
          variant="ghost"
          icon="only"
          iconContent={<Icon name="chevron-right" />}
          aria-label="다음 달"
        />
        <Button variant="secondary" size="s">
          이번 달
        </Button>
      </div>
    ) : (
      <MonthPicker value="2027-03" now="2027-04" />
    )}
    <List>
      <ListItem amount="12,000원">꽃</ListItem>
      <ListItem amount="8,500원">간식</ListItem>
      <ListItem amount="31,000원">책</ListItem>
    </List>
  </Page>
);

/* 9: a drawn picture, so nothing outside this file is needed */
const picture = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="900" height="1100"><rect width="900" height="1100" fill="#bcd9ea"/><circle cx="660" cy="260" r="90" fill="#f7e3a1"/><path d="M0 640 250 400 470 620 640 480 900 700V1100H0Z" fill="#7f9f8b"/><path d="M0 800Q300 660 560 790T900 780V1100H0Z" fill="#55775f"/><path d="M0 960Q420 840 900 970V1100H0Z" fill="#3b5945"/></svg>',
)}`;
const Photo = ({ after }: Scene) => (
  <PhotoViewer
    open
    title="뒷산에서"
    caption="아침에 찍은 사진"
    uploader="김하나"
    time={after ? '3월 18일 · 3 / 8' : '3월 18일'}
    onClose={none}
  >
    <img src={picture} alt="산과 해" />
    {after && (
      <>
        <button
          type="button"
          className="ui-carousel__step np-step"
          data-step="-1"
          aria-label="이전 사진"
        >
          <Icon name="chevron-left" />
        </button>
        <button
          type="button"
          className="ui-carousel__step np-step"
          data-step="1"
          aria-label="다음 사진"
        >
          <Icon name="chevron-right" />
        </button>
      </>
    )}
  </PhotoViewer>
);

/* 10 */
const months = [32, 41, 28, 55, 47, 62].map((value, i) => ({ month: `2027-0${i + 1}`, value }));
const chart = <ColumnChart label="달마다 온 사람" points={months} unit="명" />;
const Panel = ({ view }: { view?: 'chart' | 'table' }) => (
  <section className="np-panel">
    <header>
      <h2>달마다 온 사람</h2>
      {view && (
        <SegmentedControl
          size="s"
          aria-label="보기"
          options={[
            { value: 'chart', label: '차트' },
            { value: 'table', label: '표' },
          ]}
          value={view}
        />
      )}
    </header>
    {view === 'table' ? (
      <Table
        density="compact"
        headerRow={
          <>
            <TableHead plain>달</TableHead>
            <TableHead plain num>
              사람
            </TableHead>
          </>
        }
      >
        {months.map(({ month, value }) => (
          <TableRow key={month}>
            <TableCell header>{Number(month.slice(5))}월</TableCell>
            <TableCell num>{value}명</TableCell>
          </TableRow>
        ))}
      </Table>
    ) : (
      chart
    )}
  </section>
);
const Chart = ({ after }: Scene) => (
  <Page>
    <Panel view={after ? 'chart' : undefined} />
    {after && (
      <>
        <small>"표"를 누르면</small>
        <Panel view="table" />
      </>
    )}
  </Page>
);

interface Scene {
  after: boolean;
  wide: boolean;
}
const scenes: Record<string, (p: Scene) => ReactNode> = {
  layer: Layer,
  sheet: (p) => <Layer {...p} wide={false} />,
  dates: Dates,
  edges: Edges,
  title: Title,
  ends: Ends,
  folded: Folded,
  month: Month,
  photo: Photo,
  chart: Chart,
};

let root: Root | undefined;
Object.assign(window, {
  show(name: string, look: string, p: Scene) {
    root?.unmount();
    document.documentElement.dataset.theme = look;
    document.body.className = p.after ? `np-after np-${name}` : `np-${name}`;
    root = createRoot(document.querySelector('#app')!);
    flushSync(() => root!.render(scenes[name]!(p)));
    (document.activeElement as HTMLElement | null)?.blur();
  },
});
