// Checks a page packed by pack.ts: packs it, copies the one file alone into an empty folder elsewhere, opens it from
// there and presses through it.
// usage: node scripts/pack/check-packed.ts <page.html> [W H] [--media <folder>] [--small-only]
// Without a page it checks sample-deck.html beside this file (no pictures of a project, so it runs on any PC).
// Passes when: no script error; no request that is not a data: address (nothing outside the file is asked for); every
// page shown with every picture loaded; the next button turns the page; a picture with others opens, pages to the next
// on the arrow key and closes on Escape. Ends with OK; the packed file and a shot of each page go to _check_shots/.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { launch, SHOTS } from '../check/edge.ts';

const here = path.dirname(fileURLToPath(import.meta.url));
const out = SHOTS;
fs.mkdirSync(out, { recursive: true });
let args = process.argv.slice(2);
const nums = args.filter((x) => /^\d+$/.test(x));
const [w, h] = nums.length > 1 ? [Number(nums[0]), Number(nums[1])] : [1920, 1080];
args = args.filter((x) => !/^\d+$/.test(x));
const first = args[0];
const given = first !== undefined && !first.startsWith('--');
const page = given ? path.normalize(first) : path.join(here, 'sample-deck.html');
const opts = given ? args.filter((x) => x !== page && x !== first) : args;
const parent = path.dirname(page);
const parentName = parent === '.' ? '' : path.basename(parent);
const packed = path.join(out, `packed_${parentName}_${path.parse(page).name}.html`);
const r = spawnSync(
  process.execPath,
  [path.join(here, 'pack.ts'), page, '--out', packed, ...opts],
  { encoding: 'utf8', maxBuffer: 1 << 28 },
);
console.log((r.stdout ?? '').trim());
if (r.status !== 0) {
  console.log((r.stderr ?? '').trim());
  console.log('FAIL: pack.ts stopped');
  process.exit(1);
}

const bad: string[] = [];
const errs: string[] = [];
const asked: string[] = [];
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tmp'));
try {
  const alone = path.join(tmp, 'packed.html');
  fs.copyFileSync(packed, alone);
  const aloneUri = pathToFileURL(alone).href;
  const b = await launch();
  const pg = await b.newPage({ viewport: { width: w, height: h } });
  pg.on('pageerror', (e) => errs.push(String(e.message ?? e)));
  pg.on('console', (m) => {
    if (m.type() === 'error') errs.push(m.text());
  });
  pg.on('request', (q) => {
    const u = q.url();
    if (!u.startsWith('data:') && u !== aloneUri && !u.startsWith(aloneUri + '#')) asked.push(u);
  });
  await pg.goto(aloneUri);
  await pg.waitForTimeout(1500);
  const ids = (await pg.evaluate(
    "[...document.querySelectorAll('.layout-deck__cell')].map(c => c.id)",
  )) as string[];
  if (!ids.length) bad.push('no page of a deck');
  for (const [i, cid] of ids.entries()) {
    await pg.evaluate(`location.hash = '${cid}'`);
    await pg.waitForTimeout(200);
    const broken = (await pg.evaluate(
      "[...document.querySelectorAll('.layout-deck__cell[data-state=current] img')].filter(i => !i.complete || !i.naturalWidth).length",
    )) as number;
    if (broken) bad.push(`page ${cid}: ${broken} pictures not loaded`);
    await pg.screenshot({
      path: path.join(out, `packed_${w}_${String(i + 1).padStart(2, '0')}_${cid}.png`),
    });
  }
  const fonts = (await pg.evaluate(
    "[...new Set([...document.fonts].filter(f => f.status === 'loaded').map(f => f.family))]",
  )) as string[];
  console.log(`${ids.length} pages, fonts loaded: ${fonts.join(', ') || 'none'}`);
  if (!fonts.length) bad.push('no font loaded');
  if (ids.length) {
    await pg.evaluate(`location.hash = '${ids[0]}'`);
    await pg.waitForTimeout(150);
    const nxt = await pg.$('.layout-deck__cell[data-state=current] .layout-nav[data-dir=next]');
    if (nxt && ids.length > 1) {
      await nxt.click();
      await pg.waitForTimeout(150);
      const ok = (await pg.evaluate('location.hash')) === '#' + ids[1];
      console.log((ok ? 'ok  ' : 'BAD ') + ' the next button turns the page');
      if (!ok) bad.push('next button');
    }
    for (const cid of ids) {
      await pg.evaluate(`location.hash = '${cid}'`);
      await pg.waitForTimeout(150);
      const pic = await pg.$(
        '.layout-deck__cell[data-state=current] .layout-picture[data-more] img, .layout-deck__cell[data-state=current] .layout-picture[data-set] img',
      );
      if (!pic) continue;
      await pic.click();
      await pg.waitForTimeout(250);
      const one = (await pg.evaluate(
        "[document.querySelector('.layout-viewer img').src.slice(0, 40), document.querySelector('.layout-viewer__count').textContent, document.querySelector('.layout-viewer img').naturalWidth]",
      )) as [string, string, number];
      await pg.keyboard.press('ArrowRight');
      await pg.waitForTimeout(250);
      const two = (await pg.evaluate(
        "[document.querySelector('.layout-viewer__count').textContent, document.querySelector('.layout-viewer img').naturalWidth]",
      )) as [string, number];
      const ok =
        one[0].startsWith('data:') &&
        one[2] > 0 &&
        two[1] > 0 &&
        one[1].startsWith('1 /') &&
        two[0].startsWith('2 /');
      console.log(
        (ok ? 'ok  ' : 'BAD ') +
          ` on page ${cid} a picture opens from the file and pages (${one[1]} -> ${two[0]})`,
      );
      if (!ok) bad.push('opened picture');
      await pg.screenshot({ path: path.join(out, `packed_${w}_viewer.png`) });
      await pg.keyboard.press('Escape');
      await pg.waitForTimeout(150);
      if (!(await pg.evaluate("document.querySelector('.layout-viewer').hidden"))) bad.push('Escape');
      break;
    }
  }
  await b.close();
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
if (asked.length)
  bad.push(
    `${asked.length} requests outside the file: ` +
      [...new Set(asked.map((u) => u.split('/').pop()!))]
        .sort()
        .join(', ')
        .slice(0, 300),
  );
console.log(
  `packed file: ${(fs.statSync(packed).size / 1e6).toFixed(1)} MB, requests outside it: ${asked.length}`,
);
console.log('errors:', JSON.stringify(errs));
console.log(!errs.length && !bad.length ? 'OK' : 'FAIL: ' + bad.join('; '));
process.exit(!errs.length && !bad.length ? 0 : 1);
