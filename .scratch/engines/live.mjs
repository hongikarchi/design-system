import { build } from 'esbuild'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium, firefox, webkit } from 'playwright';
const I = (d, n = d.replace(/(^|-)(\w)/g, (_, a, b) => b.toUpperCase()), more = '') => `import { ${n}${more} } from './src/components/${d}/${n}';`;
const src = `
import './src/pages/catalog.css'; import './src/lib/ui/topics';
import { useState } from 'react'; import { createRoot } from 'react-dom/client';
${['modal', 'alert-dialog', 'responsive-modal', 'command-palette', 'photo-viewer', 'column-chart', 'button', 'grouped-list', 'copy-link', 'date-field', 'comment-box', 'color-picker', 'select', 'kanban-board', 'line-chart', 'gauge', 'masked-value', 'text-field', 'number-field', 'otp-input', 'text-area', 'date-range-picker', 'biometric-prompt', 'month-picker'].map((x) => I(x)).join('\n')}
${I('bottom-sheet', 'BottomSheet', ', BottomSheetOption')} ${I('form-sections', 'FormSections', ', FormSection, FormRow')} ${I('table', 'Table', ', TableRow, TableHead, TableCell')} ${I('app-frame')} ${I('sticky-header')} ${I('popover', 'Popover', ', PopoverAnchor')} ${I('dropdown-menu', 'DropdownMenu', ', DropdownMenuItem')} ${I('split-view', 'SplitView', ', SplitPane')}
const body = <><label>이름<input className="ui-input"/></label><Select aria-label="층" options={['1층','2층','3층']}/><DateField label="제출일" calendar="true" defaultValue="2026-12-14"/><input type="date" aria-label="날"/><textarea aria-label="글" className="ui-input"/></>;
const foot = <><Button>취소</Button><Button>저장</Button></>;
const L = {
  modal: (p) => <Modal header="창" footer={foot} {...p}>{body}</Modal>, sheet: (p) => <BottomSheet type="content" closable="true" title="창" footer={foot} {...p}>{body}</BottomSheet>,
  alert: (p) => <AlertDialog title="지울까요" actions={<><Button onClick={p.onClose}>취소</Button><Button>지우기</Button></>} {...p}>글</AlertDialog>, responsive: (p) => <ResponsiveModal title="창" footer={foot} {...p}>{body}</ResponsiveModal>,
  palette: (p) => <CommandPalette groups={[{ label: '도면', items: [{ id: 'a', label: '배치도' }, { id: 'b', label: '평면도' }] }]} {...p}/>, photo: (p) => <PhotoViewer title="사진" count={3} index={0} {...p}><img alt="" width="300" height="200" src="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg'/>"/></PhotoViewer>,
  bio: (p) => <BiometricPrompt {...p}/>,
};
const One = ({ k }) => { const [open, set] = useState(false); return <div style={{ height: 2500, paddingTop: 60 }}><Button id="open" onClick={() => set(true)}>열기</Button><a href="#x">뒤</a>{L[k]({ open, onClose: () => { window.shut = (window.shut ?? 0) + 1; set(false); } })}</div>; };
const Pop = () => { const [open, set] = useState(false); return <PopoverAnchor><Button id="open" aria-haspopup="dialog" onClick={() => set(!open)}>열기</Button><Popover open={open} onClose={() => set(false)}><p id="words">글을 눌러요</p><input className="ui-input"/></Popover></PopoverAnchor>; };
const card = (id) => ({ id, title: '카드 ' + id });
const lanes = [{ id: 'a', title: '할 일', cards: Array.from({ length: 14 }, (_, i) => card('a' + i)) }, { id: 'b', title: '하는 중', cards: [card('b0')] }, { id: 'c', title: '끝', cards: [] }];
const S = { ...Object.fromEntries(Object.keys(L).map((k) => [k, () => <One k={k}/>])), pop: () => <Pop/>,
  copy: () => <CopyLink url="https://example.com/a/b" />, date: () => <DateField label="제출일" calendar="true" defaultValue="2026-12-14"/>, color: () => <ColorPicker/>, comment: (p) => <CommentBox onSend={(t) => { window.sent = t; }} onCancel={() => { window.cancelled = 1; }} {...p}/>,
  kanban: (p) => <div style={p.box}><KanbanBoard defaultLanes={lanes} onMove={(...a) => { window.moved = a; }} {...p}/></div>,
  split: () => <div style={{ height: 500 }}><SplitView resizable="true" form="pc" heading="일" onWidthChange={(w) => { window.w = w; }} start={<SplitPane side="start" aria-label="ㄱ">글</SplitPane>} end={<SplitPane side="end" aria-label="ㄴ">글</SplitPane>}/></div>,
  menu: () => <DropdownMenu trigger="자료">{['하나','둘','셋'].map((x) => <DropdownMenuItem key={x} onClick={() => { window.took = x; }}>{x}</DropdownMenuItem>)}</DropdownMenu>,
  select: () => <Select aria-label="층" options={['1층','2층','3층']}/>, range: () => <DateRangePicker aria-label="기간"/>,
  number: () => <NumberField label="수" defaultValue={3}/>, otp: () => <OtpInput/>,
  masked: () => <MaskedValue name="출입문" onAsk={() => '0427'}/>, several: () => <div style={{ width: 358 }}><ColumnChart label="돈" view="table" series={['묘목', '흙', '호스'].map((name) => ({ name, points: Array.from({ length: 12 }, (_, i) => ({ month: '2026.' + String(i + 1).padStart(2, '0'), value: 1e6 + i * 1e5 })) }))}/></div>,
  fields: () => <ResponsiveModal open title="보기 바꾸기" footer={foot}>{Array.from({ length: 14 }, (_, i) => <label key={i}>칸<input className="ui-input" /></label>)}</ResponsiveModal>,
  grouped: ({ scroll }) => { const g = <GroupedList header="sticky" fold="true" row="button" scroll={scroll} groups={['가', '나', '다'].map((t) => ({ id: t, title: t, rows: Array.from({ length: 15 }, (_, i) => ({ id: t + i, title: t + i })) }))}/>; return scroll === 'page' ? <AppFrame style={{ height: '100vh' }}><StickyHeader>업무</StickyHeader>{g}</AppFrame> : <div style={{ height: 400, display: 'flex', flexDirection: 'column' }}>{g}</div>; },
  long: ({ scroll }) => { const t = <Table scroll={scroll} headerRow={<><TableHead>도면</TableHead><TableHead>값</TableHead></>}>{Array.from({ length: 40 }, (_, i) => <TableRow key={i}><TableCell header><a href="#x">도면 {i}</a></TableCell><TableCell>값</TableCell></TableRow>)}</Table>; return scroll === 'page' ? <AppFrame style={{ height: '100vh' }}><StickyHeader>업무</StickyHeader>{t}</AppFrame> : <><style>{'.ui-table-wrap { height: 400px }'}</style>{t}</>; },
  form: () => <div style={{ height: 500, overflow: 'auto' }}><FormSections actions={<><Button>취소</Button><Button>만들기</Button></>}>{['기본', '일정', '사람'].map((h) => <FormSection key={h} heading={h}><TextField label="이름"/><FormRow><TextField label="시작"/><TextField label="마감"/></FormRow></FormSection>)}</FormSections></div>,
  gauge: () => <Gauge form="ring" value={25} label="진행"/>,
  table: () => <LineChart label="돈" view="table" points={Array.from({ length: 12 }, (_, i) => ({ month: '2026.' + String(i + 1).padStart(2, '0'), value: 1e6 + i * 1e5 }))}/>,
};
const root = createRoot(document.querySelector('#app')); let n = 0; window.show = (k, p = {}) => { n++; window.shut = 0; const C = S[k]; root.render(<div key={n}><C {...p}/></div>); return new Promise((d) => setTimeout(d, 80)); };
window.ready = true;`;
let made; const get = async () => { const o = await build({ stdin: { contents: src, resolveDir: process.cwd(), loader: 'tsx' }, bundle: true, format: 'esm', write: false, outdir: process.cwd(), jsx: 'automatic', external: ['/fonts/*', '/images/*'], loader: { '.png': 'dataurl', '.svg': 'dataurl', '.webp': 'dataurl' }, define: { 'process.env.NODE_ENV': '"production"', 'import.meta.env.BASE_URL': '"/"', 'import.meta.env': '{}' }, plugins: [{ name: 'raw', setup(b) { b.onResolve({ filter: /\?raw$/ }, (a) => ({ path: path.resolve(a.resolveDir, a.path.slice(0, -4)), namespace: 'raw' })); b.onLoad({ filter: /.*/, namespace: 'raw' }, (a) => ({ contents: fs.readFileSync(a.path, 'utf8'), loader: 'text' })); } }] }); return { js: o.outputFiles.find((f) => f.path.endsWith('.js')).text, css: o.outputFiles.find((f) => f.path.endsWith('.css')).text }; };
export async function live(engine, { width = 1440, height = 844, touch = false, look = '', scale = 1 } = {}) {
  const { js, css } = await (made ??= get());
  const srv = http.createServer((q, r) => { const u = q.url.split('?')[0]; const t = { '/a.js': ['text/javascript', js], '/a.css': ['text/css', css], '/': ['text/html', `<!doctype html><html lang="ko" data-theme="${look}"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><link rel="stylesheet" href="/fonts/fonts.css"><link rel="stylesheet" href="/a.css"><body><div id="app" style="padding:16px"></div><script type="module" src="/a.js"></script>`] }[u];
    if (t) return r.writeHead(200, { 'content-type': t[0] + '; charset=utf-8' }).end(t[1]); const f = path.join('public', u); fs.existsSync(f) && fs.statSync(f).isFile() ? r.writeHead(200).end(fs.readFileSync(f)) : r.writeHead(404).end(); });
  await new Promise((d) => srv.listen(0, '127.0.0.1', d));
  const b = await { chrome: chromium, firefox, webkit }[engine].launch();
  const c = await b.newContext({ viewport: { width, height }, hasTouch: touch, deviceScaleFactor: scale, ...(engine === 'firefox' ? {} : { isMobile: touch }) });
  const page = await c.newPage(); page.setDefaultTimeout(4000); page.on('pageerror', (e) => console.log(engine, 'ERROR', e.message));
  await page.goto(`http://127.0.0.1:${srv.address().port}/`); await page.waitForFunction('window.ready', null, { timeout: 15000 });
  return { page, show: (k, p) => page.evaluate(([k, p]) => show(k, p), [k, p ?? {}]), end: async () => { await b.close(); srv.close(); } };
}
