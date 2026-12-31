import { lab } from './lab.mjs';
for (const e of ['chrome', 'firefox']) {
  const { page, put, end } = await lab(e, { width: 390, height: 600 });
  // Shift+Tab back in a long grouped list with a sticky head
  await page.evaluate(() => { document.querySelector('#app').innerHTML = '<div class="ui-grouped-list" data-header="sticky" id="g" style="height:300px;overflow:auto"><section class="ui-grouped-list__group" style="--_sticky-head:60px"><h3 class="ui-grouped-list__head" style="height:60px">머리</h3><div class="ui-grouped-list__rows">' + Array.from({ length: 30 }, (_, i) => `<button class="ui-grouped-list__row" style="height:44px">줄 ${i}</button>`).join('') + '</div></section></div>'; });
  await page.locator('.ui-grouped-list__row').last().focus();
  const seen = [];
  for (let i = 0; i < 20; i++) { await page.keyboard.press('Shift+Tab'); await page.waitForTimeout(120); seen.push(await page.evaluate(() => Math.round(document.querySelector('h3').getBoundingClientRect().bottom - document.activeElement.getBoundingClientRect().top))); }
  console.log(e, 'under head by', seen.join(' '), await page.evaluate(() => getComputedStyle(document.activeElement).scrollMarginTop));
  await put('gauge'); console.log(e, 'gauge', await page.evaluate(() => [...document.querySelectorAll('.ui-gauge *')].map((x) => x.localName + ' ' + getComputedStyle(x).maskImage.slice(0, 40)).slice(0, 5)));
  await end();
}
