import fs from 'node:fs'; const f = '.scratch/engines/live.mjs'; let s = fs.readFileSync(f, 'utf8');
s = s.replace("gauge: () =>", `several: () => <div style={{ width: 358 }}><ColumnChart label="돈" view="table" series={['묘목', '흙', '호스'].map((name) => ({ name, points: Array.from({ length: 12 }, (_, i) => ({ label: '2026.' + (i + 1), value: 1e6 + i * 1e5 })) }))}/></div>,
  fields: () => <ResponsiveModal open title="보기 바꾸기" footer={foot}>{Array.from({ length: 14 }, (_, i) => <label key={i}>칸<input className="ui-input" /></label>)}</ResponsiveModal>,
  gauge: () =>`).replace("'button', 'copy-link'", "'column-chart', 'button', 'copy-link'"); fs.writeFileSync(f, s);
