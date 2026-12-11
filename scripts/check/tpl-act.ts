// Drives the template viewer: open by press, frame switch, grid, slots, a press inside a page, keys, close.
//   node scripts/check/tpl-act.ts
import fs from 'node:fs';
import path from 'node:path';
import { SHOTS, launch } from './edge.ts';
import { page as served } from './served.ts';

const url = await served('templates');
const b = await launch();
const pg = await b.newPage({ viewport: { width: 1600, height: 900 } });
const errs: string[] = [];
pg.on('console', (m) => {
  if (m.type() === 'error') errs.push(m.text());
});
pg.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message));
await pg.goto(url);
await pg.waitForTimeout(900);
const st = (): Promise<string> =>
  pg.evaluate(
    "(() => { const o = document.getElementById('open'), pgE = o.querySelector('.layout-page'); return o.hidden ? 'closed' : pgE.dataset.template + '/' + pgE.dataset.frame + ' show=' + (pgE.dataset.show || '-') + ' slots=' + o.querySelectorAll('.layout-overlay__slot').length + ' hash=' + location.hash })()",
  );
console.log(
  'items',
  await pg.locator('.tv-item').count(),
  '| pages in overview',
  await pg.locator('#tv .layout-page').count(),
  '| pages inside their item',
  await pg.locator('.tv-item .layout-page').count(),
);
await pg.click('.tv-item[data-id="picture-row"]');
await pg.waitForTimeout(300);
console.log('press thumbnail ->', await st());
await pg.click('.tv-bar [data-frame="wide"]');
await pg.waitForTimeout(300);
console.log('press 16:9 ->', await st());
await pg.click('.tv-bar [data-show="grid"]');
await pg.click('.tv-bar [data-show="slots"]');
await pg.waitForTimeout(300);
console.log('grid + slots ->', await st());
fs.mkdirSync(SHOTS, { recursive: true });
await pg.screenshot({ path: path.join(SHOTS, 'tpl_1600_picture-row_wide_slots.png') });
await pg.keyboard.press('ArrowRight');
await pg.waitForTimeout(300);
console.log('key right ->', await st());
await pg.keyboard.press('f');
await pg.waitForTimeout(300);
console.log('key f ->', await st());
await pg.keyboard.press('Escape');
await pg.waitForTimeout(200);
console.log('Esc ->', await st());
await pg.click('.tv-item[data-id="stage-card"]');
await pg.waitForTimeout(300);
const tabs = pg.locator('#open .layout-page .layout-tabs button, #open .layout-page [role=tab]');
const n = await tabs.count();
const before: string = await pg.evaluate(
  "document.querySelector('#open .layout-page').innerText.slice(0, 400)",
);
if (n > 1) {
  await tabs.nth(1).click();
  await pg.waitForTimeout(300);
}
const after: string = await pg.evaluate(
  "document.querySelector('#open .layout-page').innerText.slice(0, 400)",
);
console.log(
  'stage-card tabs',
  n,
  '| a press on the second tab changed the card:',
  before !== after,
  '|',
  await st(),
);
await pg.click('.tv-close');
await pg.waitForTimeout(200);
console.log('close ->', await st());
await pg.focus('.tv-item[data-id="cover"]');
await pg.keyboard.press('Enter');
await pg.waitForTimeout(300);
console.log('Enter on thumbnail ->', await st());
console.log('errors:', JSON.stringify(errs));
await b.close();
