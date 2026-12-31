import { lab } from './lab.mjs';
const foc = (p) => p.evaluate(() => { const a = document.activeElement; return a.localName + '.' + a.className; });
await Promise.all(['chrome', 'firefox'].map(async (e) => {
  for (const touch of [true, false]) {
    const { page, put, end } = await lab(e, { width: touch ? 390 : 1440, touch }); const log = (...a) => console.log(e, touch ? 'touch' : 'mouse', ...a);
    const hit = (l) => touch ? l.tap() : l.click();
    for (const r of [null, 0]) {
      await put('search-row', {}, r); const n = await page.evaluate(() => document.querySelector('.ui-search-row')?.dataset.expanded);
      if (n !== 'true') await hit(page.locator('.ui-search-row__open')); await page.keyboard.type('평면');
      log('search-row', r, 'typed', await page.locator('.ui-search-row input').inputValue()); await hit(page.locator('.ui-search-bar__clear')); await page.waitForTimeout(500);
      log('search-row', r, 'cleared ->', await foc(page), await page.evaluate(() => document.querySelector('.ui-search-row').dataset.expanded));
      await put('kanban-board', {}, r); await page.waitForTimeout(100);
      const k = page.locator('.ui-kebab'); const c = await k.count(); const out = [];
      for (let i = 0; i < Math.min(c, 3); i++) { await hit(k.nth(i)); await page.waitForTimeout(300); out.push(await page.evaluate(() => [...document.querySelectorAll('.ui-float')].filter((x) => x.checkVisibility()).length + '/' + document.querySelectorAll('.ui-kebab[aria-expanded=true]').length)); await page.keyboard.press('Escape'); }
      log('kanban', r, c, 'open after press', out.join(' '), await foc(page));
      await put('walkthrough', {}, r === null ? null : null); await hit(page.locator('.ui-walkthrough__skip')); await page.waitForTimeout(600); log('walkthrough', await page.evaluate(() => document.querySelector('.ui-walkthrough').innerText.replace(/\n/g, ' ').slice(0, 60)));
      await put('permission-priming', {}, null); const bs = page.locator('.ui-permission-priming button:visible'); log('priming', await bs.count()); await hit(bs.first()); await page.waitForTimeout(500); log('priming', await page.evaluate(() => document.querySelector('.ui-permission-priming').innerText.replace(/\n/g, ' ').slice(0, 90)));
    }
    if (!touch) for (const v of await page.evaluate(() => Object.entries(UI.items.get('line-chart').props).flatMap(([k, x]) => x.map((y) => [k, y])))) { await put('line-chart', { [v[0]]: v[1] }); log('line-chart', v.join('='), await page.evaluate(() => document.querySelector('.ui-line-chart').offsetHeight)); }
    await end();
  }
}));
