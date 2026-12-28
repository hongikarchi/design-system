// Look at topics under a theme and report what did not follow it.
// Without a topic named, the page that holds every topic is opened once and read once at the start and once after
// the samples have played; no picture is taken (the user's decision, 2026-12-14, issue #254).
//
//   node scripts/check/theme-shot.ts sample [topic ...]
//   node scripts/check/theme-shot.ts dark [topic ...]
//   (no topic: every topic of the three systems, read once on the page that holds them all, then the template viewer;
//   "templates" alone: the viewer only. A picture of a topic is taken when the topic is named)
//
// The theme file is loaded even if a page does not link it. Per topic it reports:
// - UI elements whose colour is still a default-theme colour the theme re-points (a hard-coded value);
// - page elements (inside .layout-page) still in a document colour under a theme that has a page block
//   (sample), or a light page whose paper is not white under a theme without one (dark);
// - drawing sheets whose paper is not white (paper stays white in every UI theme).
// Passes when every line says 0.
import fs from 'node:fs';
import path from 'node:path';
import type { Page } from 'playwright';
import { ROOT, SHOTS as OUT, call, launch } from './edge.ts';
import { page as served } from './served.ts';
import { drawn, settled } from './wait.ts';

const THEMES = path.join(ROOT, 'src', 'tokens', 'ui', 'themes');

const PROBE = String.raw`
(scope) => {
  const ui = [], page = [], sheets = [], papers = [];
  document.querySelectorAll(scope).forEach(el => {
    if (el.closest('svg') && el.tagName !== 'svg') return;
    if (el.matches('svg.draw-sheet')) { if (!el.dataset.drawTheme || el.dataset.drawTheme === 'paper') sheets.push(getComputedStyle(el).backgroundColor); return; }
    if (el.closest('.draw-sheet')) return;          // drawings keep their own paper and pens
    const cs = getComputedStyle(el), row = [cs.color, cs.backgroundColor, cs.borderTopColor];
    if (el.matches('.layout-page')) papers.push([el.dataset.mode, cs.backgroundColor]);
    (el.closest('.layout-page') ? page : ui).push(row);
  });
  return { ui, page, sheets, papers };
}
`;

interface Probe {
  ui: string[][];
  page: string[][];
  sheets: string[];
  papers: [string | undefined, string][];
}

// colours of the default UI theme that the sample theme re-points
const DEFAULT_ONLY = [
  'rgb(250, 250, 248)',
  'rgb(245, 244, 240)',
  'rgb(238, 237, 234)',
  'rgb(229, 228, 224)',
  'rgb(18, 18, 18)',
  'rgb(85, 85, 85)',
  'rgb(102, 102, 102)',
  'rgb(221, 220, 216)',
  'rgb(232, 231, 227)',
  'rgb(208, 102, 74)',
];
// colours of the document medium (src/tokens/layout/themes/document.css) that a page block re-points
const DOCUMENT_ONLY = [
  'rgb(22, 24, 29)',
  'rgb(59, 64, 73)',
  'rgb(106, 111, 120)',
  'rgb(138, 143, 152)',
  'rgb(214, 217, 222)',
  'rgb(227, 229, 233)',
  'rgb(255, 77, 26)',
  'rgb(246, 246, 244)',
  'rgb(21, 18, 15)',
  'rgb(5, 7, 12)',
];
const WHITE = 'rgb(255, 255, 255)';
const PAGE_BLOCK = new Set(['sample']); // themes that carry a block for .layout-page

function judge(theme: string, r: Probe): [number, number, number] {
  const staleUi =
    theme === 'sample' ? r.ui.filter((x) => x.some((c) => DEFAULT_ONLY.includes(c))).length : 0;
  const stalePage = PAGE_BLOCK.has(theme)
    ? r.page.filter((x) => x.some((c) => DOCUMENT_ONLY.includes(c))).length
    : r.papers.filter(([m, bg]) => m === 'light' && bg !== WHITE).length;
  const greyPaper = r.sheets.filter((bg) => bg !== WHITE && bg !== 'rgba(0, 0, 0, 0)').length;
  return [staleUi, stalePage, greyPaper];
}

async function themed(page: Page, theme: string): Promise<void> {
  // the theme's text as a style element: a served page may not load a stylesheet from file://
  if (!(await page.evaluate("!!document.querySelector('style[data-probe]')"))) {
    const tag = await page.addStyleTag({
      content: fs.readFileSync(path.join(THEMES, `${theme}.css`), 'utf8'),
    });
    await tag.evaluate((s) => {
      s.dataset.probe = '1';
    });
  }
  await page.evaluate(`document.documentElement.dataset.theme = '${theme}'`);
  await settled(page);
}

const args = process.argv.slice(2);
const theme = args[0];
if (!theme) {
  console.log('usage: node scripts/check/theme-shot.ts <theme> [topic ... | templates]');
  process.exit(2);
}
let asked = args.slice(1);
const withTemplates = !asked.length || asked.includes('templates');
asked = asked.filter((a) => a !== 'templates');
const onlyTemplates = args.length === 2 && args[1] === 'templates';
fs.mkdirSync(OUT, { recursive: true });
let bad = 0;
const b = await launch();
const page = await b.newPage({ viewport: { width: 1920, height: 1080 } });
const errs: string[] = [];
page.on('pageerror', (e) => errs.push(e.message));
/** What the theme did to the elements of these topics on the page that is open, a line for each. Read at once, since a
    sample that plays by itself shows parts for a moment only, and again after they have played; the worse counts. */
async function look(topics: string[]): Promise<string[]> {
  const scopes = topics.map((topic) => {
    const stage = `.cell[data-topic="${topic}"] .cell__stage`;
    return `${stage}, ${stage} *`;
  });
  const read = (): Promise<Probe[]> =>
    page.evaluate(`${JSON.stringify(scopes)}.map(${PROBE.trim().replace(/;$/, '')})`);
  const first = await read();
  await new Promise((done) => setTimeout(done, 2000));
  const second = await read();
  return topics.map((topic, i) => {
    const [one, two] = [first[i]!, second[i]!];
    const was = judge(theme!, one);
    const is = judge(theme!, two);
    const [sUi, sPage, sPaper] = was.map((count, k) => Math.max(count, is[k]!));
    bad += sUi! + sPage! + sPaper!;
    const most = (of: 'ui' | 'page'): number => Math.max(one[of].length, two[of].length);
    if (!most('ui') && !most('page') && !one.sheets.length) bad += 1; // nothing was read: no such topic
    return `${topic}: ${most('ui')} ui, ${most('page')} page elements | not following the theme: ui ${sUi}, pages ${sPage}, drawing paper ${sPaper}`;
  });
}
async function open(query: string): Promise<void> {
  await page.goto(await served('catalog', query));
  await drawn(page);
  await themed(page, theme!);
}
const picture = async (name: string): Promise<string> => {
  const shot = `${name}_${theme}_1920.png`;
  await page.screenshot({ path: path.join(OUT, shot) });
  return shot;
};
if (!asked.length && !onlyTemplates) {
  // every topic lies on the one page, so it is opened once (the user's decision, issue #254)
  await open('');
  const topics: string[] = await page.evaluate(
    "[...new Set([...document.querySelectorAll('.cell[data-id]')].map((c) => c.dataset.topic))]",
  );
  if (!topics.length) bad += 1;
  for (const line of await look(topics)) console.log(line);
  console.log(`${topics.length} topics  -> ${await picture('catalog')}`);
}
for (const t of asked) {
  await open(`?topic=${t}`);
  console.log(`${(await look([t]))[0]}  -> ${await picture(t)}`);
}
if (withTemplates) {
  await page.goto(await served('templates'));
  await drawn(page);
  await themed(page, theme);
  const r: Probe = await page.evaluate(call(PROBE, '.layout-page, .layout-page *'));
  const [, sPage, sPaper] = judge(theme, r);
  bad += sPage + sPaper;
  const shot = await picture('template-viewer');
  console.log(
    `templates: ${r.papers.length} pages, ${r.page.length} elements | not following the theme: pages ${sPage}, drawing paper ${sPaper}  -> ${shot}`,
  );
}
if (errs.length) {
  console.log(['script errors:', ...errs].join('\n  '));
  bad += errs.length;
}
await b.close();
console.log(!bad ? 'OK' : `${bad} problem(s)`);
