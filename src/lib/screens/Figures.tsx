/* 지표: five key figures and how each has moved, over the findings behind them. Every title is a sentence that its figures
   carry; the line under it says of what, of when and in which unit. */
import { Box } from '../../components/box/Box';
import { ColumnChart } from '../../components/column-chart/ColumnChart';
import { LineChart } from '../../components/line-chart/LineChart';
import { MiniChart } from '../../components/mini-chart/MiniChart';
import { PageHeader } from '../../components/page-header/PageHeader';
import { PanelGrid } from '../../components/panel-grid/PanelGrid';
import { RankBars } from '../../components/rank-bars/RankBars';
import { SplitBar } from '../../components/split-bar/SplitBar';
import { StatRow } from '../../components/stat-row/StatRow';
import { StatTile } from '../../components/stat-tile/StatTile';
import { figures } from './content';
import { Shell, type Ground } from './Shell';

const { asked, hours, left, days, drawings, byBuilding, byKind } = figures;

export function Figures({ ground }: { ground?: Ground }) {
  return (
    <Shell at="figures" ground={ground} sheet="none">
      <PageHeader scale="large">지표</PageHeader>
      <StatRow role="group" aria-label="11월의 지표">
        <StatTile
          label="들어온 문의"
          unit="건"
          deltaContent="+6"
          since="10월보다"
          chart={<MiniChart label="달마다 들어온 문의" unit="건" points={asked} />}
        >
          41
        </StatTile>
        <StatTile
          label="답하기까지"
          unit="일"
          delta="down"
          tone="ok"
          deltaContent="−0.1"
          since="10월보다"
          chart={<MiniChart label="답하기까지 걸린 날" unit="일" points={days} />}
        >
          1.8
        </StatTile>
        <StatTile
          label="쓴 시간"
          unit="시간"
          deltaContent="+18"
          since="10월보다"
          chart={<MiniChart form="bars" label="달마다 쓴 시간" unit="시간" points={hours} />}
        >
          548
        </StatTile>
        <StatTile
          label="남은 돈"
          unit="만원"
          tone="ok"
          deltaContent="+110"
          since="10월보다"
          chart={<MiniChart form="bars" label="달마다 남은 돈" unit="만원" points={left} />}
        >
          620
        </StatTile>
        <StatTile
          label="확인받은 도면"
          unit="장"
          deltaContent="+9"
          since="10월보다"
          chart={
            <MiniChart
              form="squares"
              label="확인받은 도면"
              unit="장"
              value={drawings.checked}
              of={drawings.all}
            />
          }
        >
          {String(drawings.checked)}
        </StatTile>
      </StatRow>
      <PanelGrid columns={2}>
        <Box
          content="text"
          rule="none"
          heading="문의가 열두 달 사이 14건에서 41건으로 늘었습니다"
          caption="달마다 들어온 문의 · 2025.12–2026.11 · 건"
        >
          <LineChart label="달마다 들어온 문의" unit="건" height="fill" points={asked} />
        </Box>
        <Box
          content="text"
          rule="none"
          heading="6월부터는 여섯 달 내리 돈이 남았습니다"
          caption="들어온 돈에서 나간 돈을 뺀 값 · 2025.12–2026.11 · 만원"
        >
          <ColumnChart label="달마다 남은 돈" unit="만원" axis height="fill" points={left} />
        </Box>
      </PanelGrid>
      <PanelGrid columns={3}>
        <Box
          content="text"
          rule="none"
          heading="시간의 절반 넘게 모퉁이 책방에 들어갔습니다"
          caption="건물마다 쓴 시간 · 11월 · 시간"
        >
          <RankBars aria-label="건물마다 쓴 시간" unit="시간" height="fill" rows={byBuilding} />
        </Box>
        <Box
          content="text"
          rule="none"
          heading="문의는 마감재와 설비가 열에 일곱입니다"
          caption="무엇을 물었나 · 11월 · 건"
        >
          <SplitBar label="무엇을 물었나" unit="건" height="fill" parts={byKind} />
        </Box>
        <Box
          content="text"
          rule="none"
          heading="답하기까지 3.1일 걸리던 것이 1.8일로 줄었습니다"
          caption="답하기까지 걸린 날 · 2025.12–2026.11 · 일"
        >
          <LineChart label="답하기까지 걸린 날" unit="일" height="fill" points={days} />
        </Box>
      </PanelGrid>
    </Shell>
  );
}
