import { live } from './live.mjs';
await Promise.all(['chrome', 'webkit'].map(async (e) => { const { page, show, end } = await live(e); const L = [];
 for (const how of ['down-move-up', 'slow', 'keys only']) { await show('split'); const d = page.locator('[role=separator]'); const b = await d.boundingBox(); const st = async (n) => L.push(n + ':' + Math.round((await d.boundingBox()).x - b.x) + '/' + await d.getAttribute('aria-valuenow') + '/' + await page.evaluate(() => window.w));
  if (how !== 'keys only') { await page.mouse.move(b.x + b.width / 2, 200); await page.mouse.down(); await page.mouse.move(b.x + 60, 200, { steps: 5 }); await st('moved'); if (how === 'slow') await page.waitForTimeout(300); await page.mouse.up(); await st('up'); await page.waitForTimeout(300); await st('later'); }
  await d.focus(); await st('focus'); await page.keyboard.press('ArrowRight'); await st('key'); await page.keyboard.press('ArrowRight'); await st('key2'); await page.waitForTimeout(300); await st('end'); L.push('|'); }
 console.log(e, L.join(' ')); await end(); }));
