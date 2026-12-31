import { lab } from './lab.mjs';
const long = '구조 검토 회신을 기다리는 실시설계 변경 협의 '.repeat(8);
await Promise.all(['chrome', 'firefox', 'webkit'].map(async (e) => {
  const log = (...a) => console.log(e, ...a.map((x) => typeof x === 'string' ? x : JSON.stringify(x)));
  { const { page, put, end } = await lab(e, { width: 390, touch: true });
    await put('back-navigation', { type: 'arrow-label' });
    await page.evaluate((t) => { const b = document.querySelector('.ui-back-navigation'); const l = [...b.querySelectorAll('*')].find((x) => x.children.length === 0 && x.textContent.trim()) ?? b; const n = [...l.childNodes].find((x) => x.nodeType === 3); if (n) n.data = t; }, long);
    log('back', await page.evaluate(() => { const b = document.querySelector('.ui-back-navigation'); return [b.outerHTML.slice(0, 160), b.getBoundingClientRect().width, document.documentElement.scrollWidth, [...b.querySelectorAll('*')].map((x) => x.className + ':' + Math.round(x.getBoundingClientRect().width) + getComputedStyle(x).display + getComputedStyle(x).textOverflow)]; }));
    await put('kanban-board'); const k = page.locator('.ui-kebab').nth(2); await k.scrollIntoViewIfNeeded(); await page.waitForTimeout(400);
    log('kanban', await page.evaluate(() => { const r = document.querySelectorAll('.ui-kebab')[2].getBoundingClientRect(); const x = r.x + r.width / 2, y = r.y + r.height / 2; window.ev = []; for (const t of ['pointerdown', 'pointerup', 'pointercancel', 'click']) document.addEventListener(t, (q) => ev.push(t + ':' + (q.target.className || q.target.localName)), true); return [x, y, document.elementFromPoint(x, y)?.className]; }));
    await k.tap(); await page.waitForTimeout(300); log('kanban tap', await page.evaluate(() => [ev, document.querySelectorAll('.ui-kebab')[2].ariaExpanded])); await end(); }
  { const { page, put, end } = await lab(e, { width: 1000 });
    await page.evaluate(() => { const o = document.execCommand.bind(document); document.execCommand = (c) => { const r = o(c); window.did = [c, r, document.activeElement.value]; return r; }; });
    await put('file-path'); await page.locator('.ui-file-path .ui-button').click(); await page.waitForTimeout(400); log('copy', await page.evaluate(() => [window.did, !!navigator.clipboard, document.querySelector('.ui-toast')?.innerText]));
    await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true })); await page.waitForTimeout(100); await page.locator('.ui-file-path .ui-button').click(); await page.waitForTimeout(400); log('copy without api', await page.evaluate(() => [window.did, [...document.querySelectorAll('.ui-toast')].at(-1)?.innerText]));
    await put('dependency-map'); log('map', await page.evaluate(() => { const f = document.querySelector('.ui-dependency-map').getBoundingClientRect(); return [f.left, f.right, f.bottom, [...document.querySelectorAll('.ui-dependency-map__line')].map((l) => { const r = l.getBoundingClientRect(); return [r.left, r.right, r.bottom].map(Math.round); })]; }));
    await put('sticky-header'); log('sticky', await page.evaluate(() => { const h = document.querySelector('.ui-sticky-header'); return h.outerHTML.slice(0, 150); }));
    await end(); }
}));
