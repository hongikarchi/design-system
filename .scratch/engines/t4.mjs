import { lab } from './lab.mjs';
const name = '구조 검토 회신을 기다리는 실시설계 변경 협의 '.repeat(8);
await Promise.all(['chrome', 'firefox', 'webkit'].map(async (e) => {
  const log = (...a) => console.log(e, ...a.map((x) => typeof x === 'string' ? x : JSON.stringify(x)));
  const { page, put, end } = await lab(e, { width: 390, touch: true });
  await put('back-navigation', { type: 'arrow-label' }); const one = await page.evaluate(() => document.querySelector('.ui-back-navigation').outerHTML);
  const L = one.replace(/(ui-back-navigation__name">(?:<span[^>]*>[^<]*<\/span>)?)[^<]*/, '$1' + name);
  const sets = { block: L, flex: `<div style="display:flex">${L}<button class="ui-button">저장</button></div>`, head: `<header class="ui-sticky-header"><div class="ui-sticky-header__title">${L}</div></header>`, beside: `<div style="display:flex">${one}<p>${name}</p></div>` };
  for (const [k, h] of Object.entries(sets)) { await page.evaluate((h) => { document.querySelector('#app').innerHTML = h; }, h); log(k, await page.evaluate(() => { const b = document.querySelector('.ui-back-navigation'), n = b.querySelector('.ui-back-navigation__name'); return [Math.round(b.getBoundingClientRect().width), document.documentElement.scrollWidth, n.scrollWidth, n.clientWidth, getComputedStyle(b).minWidth]; })); }
  await put('sticky-header'); await page.evaluate(() => { document.querySelector('#app').insertAdjacentHTML('beforeend', '<p style="height:3000px">x</p>'); });
  for (const y of [40, 0]) { await page.evaluate((y) => { document.scrollingElement.scrollTop = y; }, y); await page.waitForTimeout(400); log('sticky', y, await page.evaluate(() => document.querySelector('.ui-sticky-header').dataset.scrolled)); }
  await end();
}));
