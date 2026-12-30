// What draw.ts draws: the six parts of the second half of issue #749, as they are built. All content is made up.
import { useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { createRoot, type Root } from 'react-dom/client';
import '../../src/tokens/tokens.css';
import { Accordion } from '../../src/components/accordion/Accordion';
import { Button } from '../../src/components/button/Button';
import { ColumnChart } from '../../src/components/column-chart/ColumnChart';
import { DateField } from '../../src/components/date-field/DateField';
import { InfiniteScroll } from '../../src/components/infinite-scroll/InfiniteScroll';
import { List, ListItem } from '../../src/components/list/List';
import { MonthPicker } from '../../src/components/month-picker/MonthPicker';
import { PhotoViewer } from '../../src/components/photo-viewer/PhotoViewer';
import { SegmentedControl } from '../../src/components/segmented-control/SegmentedControl';
import { TextField } from '../../src/components/text-field/TextField';
import '../../src/lib/ui/ui.css';
import '../../src/lib/ui/topics';
import './scenes.css';

const Page = ({ children }: { children: ReactNode }) => <main className="np-page">{children}</main>;
const Dates = () => (
  <Page>
    <h1>새 일정</h1>
    <TextField label="이름" defaultValue="현장 답사" />
    <DateField label="날짜" defaultValue="2027-03-18" />
    <div className="np-pair">
      <DateField label="시작" defaultValue="2027-03-18" />
      <DateField label="끝" defaultValue="2027-03-20" />
    </div>
  </Page>
);
const Ends = () => (
  <Page>
    <h1>책</h1>
    {(['loading', 'failed', 'end'] as const).map((state) => (
      <InfiniteScroll
        key={state}
        frame="none"
        state={state}
        aria-label="책"
        endText="10권을 모두 보았습니다"
      >
        <List>
          {['가을 산책', '나무 의자'].map((t) => (
            <ListItem key={t}>{t}</ListItem>
          ))}
        </List>
      </InfiniteScroll>
    ))}
  </Page>
);
const Folded = () => (
  <Page>
    <h1>새 모임</h1>
    <TextField label="이름" defaultValue="책 읽기" />
    <div>
      {[
        ['장소', '작은 회의실'],
        ['시간', '1시간'],
        ['알림', '30분 전, 그리고 하루 전 아침 아홉 시에 한 번 더 모두에게 알림'],
      ].map(([name, value]) => (
        <Accordion key={name} header={name} value={value}>
          {value}
        </Accordion>
      ))}
      <Accordion header="값이 없는 줄">그대로입니다.</Accordion>
    </div>
    <Button variant="primary">만들기</Button>
  </Page>
);
const Month = () => (
  <Page>
    <h1>쓴 돈</h1>
    <MonthPicker form="row" defaultValue="2027-03" now="2027-04" />
    <List>
      <ListItem amount="12,000원">꽃</ListItem>
      <ListItem amount="8,500원">간식</ListItem>
      <ListItem amount="31,000원">책</ListItem>
    </List>
    <MonthPicker form="row" dates="numbers" defaultValue="2027-12" />
  </Page>
);
const picture = (sky: string) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="1100"><rect width="900" height="1100" fill="${sky}"/><circle cx="660" cy="260" r="90" fill="#f7e3a1"/><path d="M0 640 250 400 470 620 640 480 900 700V1100H0Z" fill="#7f9f8b"/><path d="M0 800Q300 660 560 790T900 780V1100H0Z" fill="#55775f"/><path d="M0 960Q420 840 900 970V1100H0Z" fill="#3b5945"/></svg>`,
  )}`;
const shots = [
  ['뒷산에서', '아침에 찍은 사진', '#bcd9ea'],
  ['해 질 때', '저녁에 찍은 사진', '#eac9a8'],
  ['흐린 날', '비가 오기 전', '#c9ced2'],
] as const;
const Photo = () => {
  const [index, setIndex] = useState(1);
  const [title, caption, sky] = shots[index]!;
  return (
    <PhotoViewer
      open
      title={title}
      caption={caption}
      uploader="김하나"
      time={<time dateTime="2027-03-18">3월 18일</time>}
      count={shots.length}
      index={index}
      onIndexChange={setIndex}
    >
      <img src={picture(sky)} alt="산과 해" />
    </PhotoViewer>
  );
};
const months = [32, 41, 28, 55, 47, 62].map((value, i) => ({ month: `2027-0${i + 1}`, value }));
const Panel = ({ first }: { first: 'chart' | 'table' }) => {
  const [view, setView] = useState<string>(first);
  return (
    <section className="np-panel">
      <header>
        <h2>달마다 온 사람</h2>
        <SegmentedControl
          size="s"
          aria-label="보기"
          options={[
            { value: 'chart', label: '차트' },
            { value: 'table', label: '표' },
          ]}
          value={view}
          onChange={setView}
        />
      </header>
      <ColumnChart
        label="달마다 온 사람"
        points={months}
        unit="명"
        view={view as 'chart' | 'table'}
      />
    </section>
  );
};
const Chart = () => (
  <Page>
    <Panel first="chart" />
    <Panel first="table" />
  </Page>
);

const scenes: Record<string, () => ReactNode> = {
  dates: Dates,
  ends: Ends,
  folded: Folded,
  month: Month,
  photo: Photo,
  chart: Chart,
};
let root: Root | undefined;
Object.assign(window, {
  show(name: string, look: string) {
    root?.unmount();
    document.documentElement.dataset.theme = look;
    root = createRoot(document.querySelector('#app')!);
    const Scene = scenes[name]!;
    flushSync(() => root!.render(<Scene />));
    (document.activeElement as HTMLElement | null)?.blur();
  },
});
