// Pictures of a proposal (issue #751): what differs between devices and browsers and who takes care of it, and three
// screens it would add to the program, each drawn inside the program itself on its sample content, with its own parts.
// Nothing of it is built. The products and screens named are made up.
//
// node .scratch/environments/draw.ts [1 2 3 4]        (about 40 s; writes PNGs to .scratch/environments/out/)
import fs from 'node:fs';
import path from 'node:path';
import { createServer } from 'vite';
import { ROOT, launch } from '../../scripts/check/edge.ts';
import { bundled } from '../../scripts/check/bundled.ts';
import { settled } from '../../scripts/check/wait.ts';
import { scene, served } from './scene.ts';

const OUT = path.join(ROOT, '.scratch', 'environments', 'out');
const PORT = 47311;
const asked = process.argv.slice(2);
const wants = (n: string) => !asked.length || asked.includes(n);
fs.mkdirSync(OUT, { recursive: true });

const parts = `
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { Banner } from './src/components/banner/Banner';
import { Box } from './src/components/box/Box';
import { Button } from './src/components/button/Button';
import { Checkbox } from './src/components/checkbox/Checkbox';
import { Icon } from './src/components/icon/Icon';
import { List, ListItem } from './src/components/list/List';
import { SegmentedControl } from './src/components/segmented-control/SegmentedControl';
import { Select } from './src/components/select/Select';
import { Switch } from './src/components/switch/Switch';
import { Table, TableCell, TableHead, TableRow } from './src/components/table/Table';
import { Tag } from './src/components/tag/Tag';
const draw = (at, what) => flushSync(() => createRoot(at).render(what));
`;

/* ---- 1: the overview ---- */
const overview = `${parts}
import './src/tokens/tokens.css';
const P = ['부품', 'ok'], R = ['규칙', 'info'], C = ['자동 확인', 'neutral'], H = ['사람', 'warn'];
const cols = ['아이폰, 아이패드', '안드로이드 폰', '메신저 안에서 연 화면', '홈 화면 앱, 직접 만든 앱', '윈도우 PC', '맥'];
/* [who, already there today] */
const rows = [
  ['글자판', '올라와서 저장 버튼을 가림', [P, 1], [P, 1], [H], [P, 1], [P, 1], null],
  ['위아래 막대, 카메라 자리', '제목과 버튼이 그 밑으로 들어감', [P, 1], [P, 1], [H], [P, 1], null, null],
  ['손가락으로 누르기', '작아서 잘못 누름, 누른 색이 남음', [P, 1], [P, 1], [P, 1], [P, 1], [P, 1], null],
  ['화면 폭, 돌리기, 창 나누기', '글이 좁게 꺾임, 쓰던 글이 사라짐', [C], [C], [C], [C], [C], [C]],
  ['화면을 그리는 엔진', '같은 코드인데 눌림과 높이가 다름', [C], [C], [H], [C], [C], [C]],
  ['날짜, 사진, 파일 넣기', '고르는 창이 기기마다 다름', [R], [R], [H], [R], [R], [R]],
  ['로그인, 지문, 새 창', '앱 안에서는 막히거나 밖으로 나감', [R], [R], [H], [H], [R], [R]],
  ['알림, 내려받기, 공유', '되는 곳과 안 되는 곳이 갈림', [R], [R], [H], [H], [R], [R]],
  ['스크롤 막대, 화면 배율', '쓸 수 있는 폭이 줄어 글이 꺾임', null, null, null, null, [C], null],
];
draw(document.querySelector('#app'), <div className="sheet">
  <h1>기기마다 달라지는 것과 챙기는 쪽</h1>
  <Table density="regular" headerRow={<><TableHead plain>달라지는 것</TableHead>{cols.map((c) => <TableHead plain key={c}>{c}</TableHead>)}</>}>
    {rows.map(([name, line, ...cells]) => <TableRow key={name}><TableCell header wrap><b>{name}</b><small>{line}</small></TableCell>
      {cells.map((c, i) => <TableCell key={i}>{c ? <Tag sign="none" ground="tinted" tone={c[0][1]} className={c[1] ? '' : 'later'}>{c[0][0]}</Tag> : <span className="no">해당 없음</span>}</TableCell>)}</TableRow>)}
  </Table>
  <div className="key">
    <p><Tag sign="none" ground="tinted" tone="ok">부품</Tag>디자인 시스템이 스스로 처리합니다</p>
    <p><Tag sign="none" ground="tinted" tone="info">규칙</Tag>만드는 AI가 읽고 지킵니다</p>
    <p><Tag sign="none" ground="tinted" tone="neutral">자동 확인</Tag>명령 하나로 찾아냅니다</p>
    <p><Tag sign="none" ground="tinted" tone="warn">사람</Tag>진짜 기기로 한 번 봅니다</p>
    <p><Tag sign="none" ground="tinted" tone="neutral" className="later">점선</Tag>이번 제안으로 새로 생깁니다</p>
  </div>
</div>);`;
const OVERVIEW = `
.sheet { box-sizing: border-box; width: 1600px; padding: 48px; background: var(--color-surface, #fff); }
.sheet h1 { margin-bottom: 28px; font-size: 32px; font-weight: 700; }
.sheet table { width: 100%; font-size: 17px; }
.sheet .ui-table :is(th, td) { height: 72px; padding-block: 12px; font-size: 17px; vertical-align: middle; }
.sheet .ui-table thead th { height: 56px; }
.sheet b { display: block; font-weight: 600; }
.sheet small { display: block; margin-top: 2px; font-size: 15px; font-weight: 400; color: var(--color-ink-2); }
.sheet .ui-tag { height: auto; padding: 4px 12px; font-size: 16px; }
.sheet .later { outline: 1.5px dashed currentColor; outline-offset: -1px; }
.sheet .no { font-size: 15px; color: var(--color-ink-3); }
.key { display: flex; flex-wrap: wrap; gap: 14px 36px; margin-top: 28px; font-size: 17px; }
.key p { display: flex; align-items: center; gap: 10px; }
`;

/* ---- 2 to 4: screens of the program ---- */
const screens = `${parts}
const Side = ({ title, children }) => <div className="side751"><h2>{title}</h2>{children}</div>;
const Rows = ({ of }) => <ul>{of.map((t) => <li key={t}>{t}</li>)}</ul>;
const Sec = ({ title, n, children }) => <section className="proj__sec"><h3>{title}<i>{n}</i></h3>{children}</section>;
const places = [
  ['smartphone', '휴대폰 브라우저', '아이폰 사파리, 안드로이드 크롬, 삼성 인터넷', true],
  ['message', '메신저 안에서 연 화면', '카카오톡이나 네이버 앱에서 링크를 눌렀을 때', false],
  ['home', '홈 화면에 추가한 앱', '주소창 없이 앱처럼 열리는 화면', false],
  ['layers', '직접 만든 앱 안의 화면', '스토어에서 받는 앱이 이 웹 화면을 보여 줄 때', true],
  ['tablet', '태블릿', '아이패드 세로와 가로, 창을 나눈 화면', true],
  ['monitor', '윈도우 PC', '크롬과 엣지, 배율 125%와 150%, 터치 노트북', true],
  ['monitor', '맥', '사파리와 크롬', false],
];
const all = {
  2: { title: '쓰는 기기', middle: () => <>
      <header className="screen__head"><p className="screen__note">이 제품을 여는 곳을 고르면 챙길 것이 정해집니다. AI도 같은 목록을 읽습니다.</p><Button size="s">저장</Button></header>
      <Box heading="어디에서 쓰나요"><List row="plain" lines="two" leading="icon">{places.map(([icon, name, line, on]) =>
        <ListItem key={name} leadingContent={<Icon name={icon} />} meta={line} action={<Checkbox defaultChecked={on} aria-label={name} />}>{name}</ListItem>)}</List></Box></>,
    side: () => <Side title="챙길 것">
      <Sec title="부품이 알아서 함" n={3}><Rows of={['글자판 위에 저장 버튼 남기기', '카메라와 홈 막대 피하기', '손가락 크기로 누르기']} /></Sec>
      <Sec title="만들 때 지킬 것" n={4}><Rows of={['화면을 돌려도 쓰던 글을 남기기', '앱 안에서 우리 링크는 같은 창에서 열기', '앱 안의 구글 로그인은 앱이 여는 로그인 창으로', '파일 공유가 안 되면 내려받기로']} /></Sec>
      <Sec title="자동으로 확인" n={2}><Rows of={['네 가지 폭에서 넘치거나 가린 것', '크롬, 사파리, 파이어폭스 계열에서 열기']} /></Sec>
      <Sec title="진짜 기기로 볼 것" n={3}><Rows of={['아이폰에서 글을 쓰고 저장', '앱에서 지문으로 로그인', '아이패드를 돌려 보기']} /></Sec></Side> },
  3: { title: '기기 크기로 보기', middle: () => <>
      <Banner type="info" ground="quiet" closable="false">크기와 가려지는 자리를 그린 그림입니다. 진짜 사파리나 크롬으로 연 것이 아닙니다.</Banner>
      <div className="devices">{window.shots.map((d) => <figure key={d.name}><figcaption><b>{d.name}</b>{d.size}</figcaption>
        <div className="device" data-kind={d.kind} style={{ width: d.w * d.k, height: d.h * d.k }}><div className="glass" style={{ width: d.w, height: d.h, transform: 'scale(' + d.k + ')' }}>
          <div className="clock" style={{ height: d.top }}><span>9:41</span>{d.kind === 'phone' && <i />}<span>100%</span></div>
          <img src={d.png} width={d.w} height={d.seen} />
          <div className="keys" style={{ height: d.keys }}>{['ㅂㅈㄷㄱㅅㅛㅕㅑㅐㅔ', 'ㅁㄴㅇㄹㅎㅗㅓㅏㅣ', 'ㅋㅌㅊㅍㅠㅜㅡ'].map((r) => <div key={r}>{[...r].map((k) => <span key={k}>{k}</span>)}</div>)}<div><span className="space">스페이스</span></div></div>
          <div className="home" style={{ height: d.foot }}><i /></div></div></div></figure>)}</div></>,
    side: () => <Side title="보는 방법">
      <Sec title="화면"><Select aria-label="화면" options={['새 업무 (업무 목록 위)']} defaultValue="새 업무 (업무 목록 위)" /></Sec>
      <Sec title="기기"><div className="ticks"><Checkbox defaultChecked>아이폰</Checkbox><Checkbox>안드로이드 폰</Checkbox><Checkbox defaultChecked>아이패드</Checkbox><Checkbox>윈도우 노트북</Checkbox></div></Sec>
      <Sec title="방향"><SegmentedControl aria-label="방향" size="s" defaultValue="up" options={[{ value: 'up', label: '세로' }, { value: 'side', label: '가로' }]} /></Sec>
      <Sec title="함께 그리기"><div className="ticks"><Switch defaultChecked>글자판</Switch><Switch defaultChecked>시계와 홈 막대 자리</Switch><Switch>브라우저 주소창</Switch></div></Sec></Side> },
  4: { title: '기기 확인', middle: () => { const ok = <Tag tone="ok">괜찮음</Tag>, bad = (t) => <Tag tone="danger">{t}</Tag>; return <>
      <header className="screen__head"><p className="screen__note">확인 명령이 화면 5개를 네 가지 폭으로 열어 본 결과입니다. 오늘 오후 2:10</p></header>
      <Table density="regular" headerRow={<>{['화면', '크롬, 엣지', '사파리 계열', '파이어폭스'].map((h) => <TableHead plain key={h}>{h}</TableHead>)}</>}>
        {[['업무 목록', ok, ok, ok], ['업무 열기', ok, ok, ok], ['새 업무', ok, bad('1곳'), ok], ['일정', bad('1곳'), bad('1곳'), bad('1곳')], ['로그인', ok, ok, ok]].map(([n, ...c]) =>
          <TableRow key={n} selected={n === '새 업무'}><TableCell header>{n}</TableCell>{c.map((x, i) => <TableCell key={i}>{x}</TableCell>)}</TableRow>)}</Table>
      <Box heading="진짜 기기로 볼 것" note="3개 중 1개 봄"><List row="plain" lines="two">
        {[['아이폰에서 새 업무를 쓰고 저장하기', '글자판이 올라온 채로 저장 버튼이 눌리는지', true], ['앱에서 지문으로 로그인하기', '앱 밖으로 나가지 않는지', false], ['아이패드를 돌려 보기', '쓰던 글이 그대로 있는지', false]].map(([t, m, on]) =>
          <ListItem key={t} meta={m} action={<Checkbox defaultChecked={on} aria-label={t} />}>{t}</ListItem>)}</List></Box></>; },
    side: () => <Side title="새 업무">
      <Sec title="사파리 계열" n="아이폰 폭 390"><p>날짜 칸의 글자가 칸 위쪽에 붙습니다. 다른 칸보다 6px 높습니다.</p></Sec>
      <Sec title="고칠 곳"><p>제품이 직접 만든 날짜 칸입니다. 디자인 시스템의 날짜 부품을 쓰면 없어집니다.</p></Sec>
      <Sec title="크롬, 파이어폭스 계열"><p>같은 화면이 괜찮습니다.</p></Sec></Side> },
};
window.draw751 = (n, shots) => {
  window.shots = shots;
  document.querySelector('#crumb').innerHTML = '<b>' + all[n].title + '</b>';
  // a button of its own in the rail
  const map = document.querySelector('[data-screen-go="map"]'), own = map.cloneNode(true);
  for (const a of ['aria-current', 'aria-pressed', 'aria-selected', 'data-on']) map.removeAttribute(a);
  map.classList.remove('is-on', 'on');
  draw(own, <Icon name="smartphone" />);
  map.after(own);
  for (const [host, what, cls] of [['#canvas', all[n].middle, 'screen'], ['.app', all[n].side, 'insp']]) {
    const at = document.createElement(host === '.app' ? 'aside' : 'div');
    at.className = cls + ' mine751';
    document.querySelector(host).append(at);
    draw(at, what());
  }
};`;
const PROGRAM = `
#canvas > :not(.mine751), .app > .insp:not(.mine751), .edge { display: none !important; }
.app.app { grid-template-columns: 48px 256px minmax(0, 1fr) 336px !important; }
.app > .mine751.insp { display: block !important; grid-column: 4; grid-row: 1 / -1; overflow: auto; }
.bar { grid-column: 3 !important; }
#canvas { grid-column: 3 !important; }
.mine751 .screen__head { align-items: center; }
.mine751 .screen__note { font-size: 14px; }
.side751 h2 { padding: 16px; font-size: var(--type-heading, 20px); font-weight: 600; }
.side751 ul { display: grid; gap: 6px; padding: 0; margin: 0; list-style: none; font-size: 14px; }
.side751 li { position: relative; padding-left: 14px; line-height: 1.5; }
.side751 li::before { content: ''; position: absolute; left: 2px; top: .65em; width: 4px; height: 4px; border-radius: 50%; background: var(--color-ink-3); }
.side751 p { font-size: 14px; line-height: 1.6; }
.side751 .ticks { display: grid; gap: 10px; justify-items: start; }
.devices { display: flex; gap: 40px; align-items: flex-start; justify-content: center; padding-top: 8px; }
.devices figure { margin: 0; }
.devices figcaption { margin-bottom: 10px; font-size: 13px; color: var(--color-ink-2); }
.devices figcaption b { margin-right: 8px; font-size: 14px; color: var(--color-ink); }
.device { box-sizing: content-box; overflow: hidden; border: 6px solid #27272a; border-radius: 34px; background: #fff; }
.device[data-kind='tablet'] { border-radius: 22px; }
.glass { display: flex; flex-direction: column; transform-origin: 0 0; }
.glass img { display: block; flex: none; }
.glass .clock { position: relative; display: flex; flex: none; align-items: center; justify-content: space-between; box-sizing: border-box; padding: 0 34px; font-size: 16px; font-weight: 600; background: #d8d8dc; }
.glass .clock i { position: absolute; left: 50%; top: 11px; width: 120px; height: 34px; margin-left: -60px; border-radius: 17px; background: #18181b; }
.glass .keys { display: flex; flex: none; flex-direction: column; justify-content: space-evenly; box-sizing: border-box; padding: 8px 4px; background: #d4d5da; }
.glass .keys div { display: flex; justify-content: center; gap: 6px; height: 19%; }
.glass .keys span { display: grid; flex: 0 1 8.6%; place-items: center; border-radius: 5px; background: #fff; font-size: 20px; }
.glass .keys .space { flex-basis: 52%; font-size: 15px; }
.glass .home { display: grid; flex: none; place-items: center; background: #d4d5da; }
.glass .home i { width: 136px; height: 5px; border-radius: 3px; background: #18181b; }
`;

const b = await launch();
const faults: string[] = [];
let vite: Awaited<ReturnType<typeof createServer>> | undefined;
try {
  if (wants('1')) {
    const file = await bundled(overview);
    const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
    p.on('pageerror', (e) => faults.push(e.message));
    await served(p);
    await p.addStyleTag({ content: file('.css') + OVERVIEW });
    await p.addScriptTag({ content: file('.js') });
    await p.evaluate('document.fonts.ready');
    await p.locator('.sheet').screenshot({ path: path.join(OUT, '1-overview.png') });
    await p.close();
  }
  if (['2', '3', '4'].some(wants)) {
    // the sizes: a phone and a tablet upright. The heights of the clock's room, the keyboard and the home bar are drawn
    // by eye, not taken from a maker's table
    const devices = [
      { name: '아이폰', kind: 'phone', w: 390, h: 844, top: 56, keys: 262, foot: 30, k: 0.84 },
      { name: '아이패드 세로', kind: 'tablet', w: 820, h: 1180, top: 28, keys: 330, foot: 22, k: 0.6 },
    ];
    const shots: object[] = [];
    if (wants('3')) {
      const file = await bundled(scene);
      for (const d of devices) {
        const seen = d.h - d.top - d.keys - d.foot;
        const p = await b.newPage({ viewport: { width: d.w, height: seen }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
        p.on('pageerror', (e) => faults.push(e.message));
        await served(p);
        await p.addStyleTag({ content: file('.css') });
        await p.addScriptTag({ content: file('.js') });
        await p.evaluate('show({ sheet: true })');
        await p.evaluate('document.fonts.ready');
        await settled(p);
        const png = await p.screenshot({ animations: 'disabled' });
        shots.push({ ...d, seen, size: `${d.w} × ${d.h}`, png: `data:image/png;base64,${png.toString('base64')}` });
        await p.close();
      }
    }
    vite = await createServer({ root: ROOT, mode: 'sample', server: { port: PORT, strictPort: true }, logLevel: 'error' });
    await vite.listen();
    const file = await bundled(screens);
    for (const [n, name] of [['2', '2-where-it-runs'], ['3', '3-device-size'], ['4', '4-what-was-found']] as const) {
      if (!wants(n)) continue;
      const p = await b.newPage({ viewport: { width: 1600, height: 960 } });
      p.on('pageerror', (e) => faults.push(e.message));
      await p.goto(`http://localhost:${PORT}/#project=office-site`);
      await p.locator('[data-screen-go="map"]').click({ timeout: 60_000 });
      await p.waitForSelector('#screen .screen__stack');
      await p.addStyleTag({ content: PROGRAM });
      await p.addScriptTag({ content: file('.js') });
      await p.evaluate(`draw751(${n}, ${JSON.stringify(shots)})`);
      await p.evaluate('Promise.all([document.fonts.ready, ...[...document.images].map((i) => i.decode())])');
      await settled(p);
      await p.screenshot({ path: path.join(OUT, `${name}.png`), animations: 'disabled' });
      await p.close();
    }
  }
} finally {
  await b.close();
  await vite?.close();
}
faults.forEach((f) => console.log('FAIL ' + f));
process.exit(faults.length ? 1 : 0);
