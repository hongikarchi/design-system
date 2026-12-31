import { chromium, firefox, webkit } from 'playwright';
await Promise.all(Object.entries({ chromium, firefox, webkit }).map(async ([n, t]) => { const b = await t.launch(), p = await b.newPage({ viewport: { width: 700, height: 160 } });
 const arcs = ['var(--a) 100', 'calc(var(--a)*1.0004) 100', 'calc(var(--a)*1.0004px) 100px', 'calc(var(--a)*1.0004px) 100', 'calc(25px * 1.0004) 100'];
 await p.setContent(`<style>svg{width:100px;--a:25}path{fill:none;stroke:red;stroke-width:11}</style>${arcs.map((a) => `<svg viewBox="0 0 100 100"><path d="M50 6a44 44 0 0 1 0 88a44 44 0 0 1 0-88" pathLength="100" style="stroke-dasharray:${a}"/></svg>`).join('')}`);
 console.log(n, JSON.stringify(await p.evaluate(() => [...document.querySelectorAll('path')].map((x) => getComputedStyle(x).strokeDasharray)))); await p.screenshot({ path: `.scratch/engines/out/p/arc-${n}.png` }); await b.close(); }));
