// The flow between steps (issue #796), in five looks, across and down, alone and in a row of panels:
//   a bar is as thick as its count; a first step that is broken has an open bar and a torn gap, and nothing else has
//   no words are cut or touch one another: names, counts, shares; the shares are clear of the bars beside them
//   it runs across where its words have room, otherwise down, and down where that is asked for; eight steps in 635 (#829),
//   seven with names of their own in 620 (#847)
//   low, in a small card, and with the page's own words in place of a share all is as clear; a step has its hue (#829)
//   ten steps are as clear as four; nothing but words leads to a step that does not follow from the one before (#820)
//   one stop of the Tab key, arrows, Home and End; a step says all it has on hover, on focus and on a tap
//   panels of a row end on one line; high contrast keeps the bars, the pieces and the torn gap
//
// node scripts/check/step-flow.ts        (about 5 s)
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, launch } from './edge.ts';
import { bundled } from './bundled.ts';
import { checks, settled } from './wait.ts';

const file = await bundled(`
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import './src/tokens/tokens.css';
import './src/lib/ui/behaviours';
import { UI } from './src/lib/ui/ui';
import { charts } from './src/lib/ui/topics/charts';
import { Box } from './src/components/box/Box';
import { PanelGrid } from './src/components/panel-grid/PanelGrid';
import { StepFlow } from './src/components/step-flow/StepFlow';
const of = (...values) => values.map((v, i) => ({ name: '단계 ' + (i + 1), value: v }));
const LONG = '시음을 해 본 손님 가운데 이름과 전화번호를 모두 남긴 사람';
const given = {
  even: of(320, 262, 118, 97),
  large: [{ ...of(1234567)[0], atLeast: true }, ...of(0, 1150, 44).slice(1)],
  six: of(1800, 640, 210, 230, 2, 0).map((s, i) => (i === 2 ? { ...s, name: LONG } : s)),
  unknown: of(320, null, 118).map((s) => (s.value === null ? { ...s, reason: '세지 않음' } : s)),
  two: of(320, 90),
  ten: of(1800, 1640, 1210, 1100, 980, 760, 450, 440, 120, 90),
  apart: of(320, 262, 400, 97).map((s, i) => ({ ...s, apart: i === 2 })),
  eight: of(1840, 1210, 980, 610, 540, 320, 301, 184),
  seven: [['신청', 412], ['연락이 닿음', 355], ['자리 배정', 318], ['날짜를 정함', 290], ['수업료를 냄', 176], ['첫 시간에 옴', 168], ['끝까지 들음', 131]].map(([name, value], i) => ({ name, value, unit: i ? undefined : '건', category: i < 4 ? 4 : 2 })),
  words: of(320, 262, 118, 97).map((s, i) => ({ ...s, words: ['', '평균 3일', '', '하루 안에 거의 모두'][i], category: i < 2 ? 5 : undefined })),
};
const base = { label: '손님', unit: '명' };
const pages = {
  alone: (name, more) => <StepFlow {...base} steps={given[name]} markWeakest {...more} />,
  panels: () => <PanelGrid columns={2}>{['six', 'large', 'unknown', 'even'].map((name) => <Box key={name} content="text" heading="가" caption="명"><StepFlow {...base} steps={given[name]} height="fill" /></Box>)}</PanelGrid>,
};
let root;
window.plain = () => { root?.unmount(); root = undefined; const app = document.querySelector('#app'); app.innerHTML = charts.items.find((i) => i.id === 'step-flow').render({}); UI.init(app); };
window.show = (theme, width, name, ...more) => {
  document.documentElement.dataset.theme = theme;
  const app = document.querySelector('#app');
  app.style.cssText = 'width:' + width + 'px;padding:60px 0 0 8px;box-sizing:content-box';
  root?.unmount();
  flushSync(() => (root = createRoot(app)).render(pages[name](...more)));
};
const all = window.all = (s, of = document) => [...of.querySelectorAll(s)];
const box = window.box = (e) => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; };
const meet = (a, b) => a.l < b.r - 0.5 && b.l < a.r - 0.5 && a.t < b.b - 0.5 && b.t < a.b - 0.5;
const pairs = (es) => es.flatMap((a, i) => es.slice(i + 1).map((b) => [box(a), box(b)])).filter(([a, b]) => meet(a, b)).length;
window.flow = (of = document) => {
  const chart = of.querySelector('.ui-step-flow'), c = box(chart);
  const bars = all('.ui-step-flow__bar', chart), shares = all('.ui-step-flow__share', chart), words = all('.ui-step-flow__words', chart);
  const plot = box(chart.querySelector('.ui-step-flow__plot')), steps = all('.ui-step-flow__step', chart).map(box);
  const down = steps[1].t > steps[0].t + 1;
  return {
    down,
    thick: bars.map((e) => Math.round((down ? box(e).w / plot.w : box(e).h / plot.h) * 1000) / 10),
    open: all('.ui-step-flow__bar[data-unmeasured]', chart).length,
    torn: all('.ui-step-flow__tear', chart).length,
    bars: bars.length,
    middle: bars.every((e) => Math.abs(down ? box(e).l + box(e).r - plot.l - plot.r : box(e).t + box(e).b - plot.t - plot.b) < 2),
    meet: pairs([...shares, ...words]) + shares.filter((s) => bars.some((e) => meet(box(s), box(e)))).length,
    out: [...shares, ...words].filter((e) => { const a = box(e); return a.l < c.l - 1 || a.r > c.r + 1 || a.t < c.t - 1 || a.b > c.b + 1; }).length,
    pieces: all('.ui-step-flow__piece', chart).length,
    cut: words.filter((e) => e.scrollWidth > e.clientWidth + 1).length,
    shares: shares.map((e) => e.textContent),
    wide: document.documentElement.scrollWidth > innerWidth,
  };
};
window.tip = () => all('.ui-tooltip').filter((t) => getComputedStyle(t).opacity > 0.9);
`);

const { ok, end } = checks();
const b = await launch();
const errs: string[] = [];
const LOOKS = ['default', 'dark', 'neobrutalism', 'bento', 'sample'];

async function open(width: number, height = 900, more: object = {}) {
  const pg = await b.newPage({ viewport: { width, height }, ...more });
  pg.on('pageerror', (e) => errs.push(`${width}: ${e.message}`));
  await pg.route('http://page.test/**', (r) => {
    const font = path.join(ROOT, 'public', new URL(r.request().url()).pathname);
    if (font.includes('fonts') && fs.existsSync(font)) return r.fulfill({ path: font });
    return r.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><div id="app"></div>',
    });
  });
  await pg.goto('http://page.test/');
  await pg.addStyleTag({ content: file('.css') });
  await pg.addScriptTag({ content: file('.js') });
  const ask = <T>(what: string) => pg.evaluate(what) as Promise<T>;
  const show = async (...args: unknown[]) => {
    await ask(`show(...${JSON.stringify(args)})`);
    await ask('document.fonts.ready');
    await settled(pg);
  };
  return { pg, ask, show };
}
interface Flow {
  down: boolean;
  thick: number[];
  open: number;
  torn: number;
  bars: number;
  middle: boolean;
  meet: number;
  out: number;
  cut: number;
  pieces: number;
  shares: string[];
  wide: boolean;
}
const clear = (f: Flow) => f.middle && !f.meet && !f.out && !f.cut && !f.wide;
const near = (a: number[], b: number[]) =>
  a.length === b.length && a.every((n, i) => Math.abs(n - b[i]!) < 0.6);
/** In percent of the room across the body, as the counts are. */
const THICK: Record<string, number[]> = {
  even: [100, 81.9, 36.9, 30.3],
  large: [100, 60, 2.3],
  six: [100, 35.6, 11.7, 12.8, 2],
  unknown: [100, 36.9],
  two: [100, 28.1],
  ten: [100, 91.1, 67.2, 61.1, 54.4, 42.2, 25, 24.4, 6.7, 5],
  apart: [80, 65.5, 100, 24.3],
  eight: [100, 65.8, 53.3, 33.2, 29.3, 17.4, 16.4, 10],
  words: [100, 81.9, 36.9, 30.3],
  seven: [100, 86.2, 77.2, 70.4, 42.7, 40.8, 31.8],
};

/** Between every two steps but where one begins anew. */
const PIECES: Record<string, number> = { even: 3, large: 2, six: 5, unknown: 2, two: 1, ten: 9, apart: 2, eight: 7, words: 3, seven: 6 }; // prettier-ignore

/** Every flow at one width: true, whole and clear, in the way it is to run. */
async function flows(
  page: Awaited<ReturnType<typeof open>>,
  look: string,
  width: number,
  down: boolean,
  names = Object.keys(THICK),
  more = {},
) {
  const wrong: string[] = [];
  for (const name of names) {
    await page.show(look, width, 'alone', name, more);
    const f = await page.ask<Flow>('flow()');
    const broken = name === 'large' ? 1 : 0;
    const right =
      near(f.thick, THICK[name]!) &&
      f.open === broken &&
      f.torn === broken &&
      f.pieces === PIECES[name];
    if (!right || f.down !== down || !clear(f)) wrong.push(`${name} ${JSON.stringify(f)}`);
  }
  await ok(
    !wrong.length,
    `${look}, ${width}: ${down ? 'down' : 'across'}, true to the counts, all words whole and apart ${wrong}`,
  );
}

async function onPc() {
  const pc = await open(1440, 1100);
  const { pg, ask, show } = pc;
  for (const look of LOOKS) {
    await flows(pc, look, 680, false, ['even', 'large', 'six', 'unknown', 'two', 'apart']);
    await flows(pc, look, 1160, false);
    await flows(pc, look, 450, false, ['even', 'large', 'unknown', 'two', 'apart']);
    await flows(pc, look, 440, true);
    await flows(pc, look, 635, false, ['eight', 'words']);
    await flows(pc, look, 635, false, ['eight', 'even', 'words'], { size: 's' });
    await flows(pc, look, 620, false, ['seven'], { digits: 1 });
    await flows(pc, look, 620, false, ['seven'], { size: 's' });
    await flows(pc, look, 256, true, ['even', 'large', 'eight', 'apart', 'words', 'seven'], {
      size: 's',
    });
    await show(look, 1160, 'panels');
    const row = await ask<{ foot: number[]; inside: boolean; flows: Flow[] }>(
      `(() => { const p = all('.ui-box'); return { foot: p.map((e) => Math.round(box(e).b)), inside: p.every((e) => box(e.querySelector('.ui-step-flow')).b <= box(e).b), flows: p.map((e) => flow(e)) }; })()`,
    );
    await ok(
      row.foot[0] === row.foot[1] &&
        row.foot[2] === row.foot[3] &&
        row.inside &&
        row.flows.every(clear),
      `${look}: panels of a row end on one line, and hold all of it ${JSON.stringify(row)}`,
    );
  }
  const fills = "all('.ui-step-flow__shape').map((e) => getComputedStyle(e).fill)";
  await show('neobrutalism', 680, 'alone', 'large');
  const broken = await ask<string[]>(fills);
  await show('neobrutalism', 680, 'alone', 'unknown');
  const unknown = await ask<string[]>(fills);
  await ok(
    broken.every((f) => f === 'rgb(142, 203, 255)') && unknown.includes('none'),
    `neobrutalism: a flat colour in the body, none where a step is unknown ${broken} / ${unknown}`,
  );
  await show('default', 900, 'alone', 'even', { orientation: 'vertical' });
  await ok((await ask<Flow>('flow()')).down, 'down in a wide place where that is asked for');

  const high = async (...args: unknown[]) => {
    await show('default', ...args);
    return ask<number>("box(document.querySelector('.ui-step-flow')).h");
  };
  const highs = [
    await high(256, 'alone', 'even', { size: 's' }),
    await high(460, 'alone', 'even', { size: 's' }),
  ];
  await ok(Math.max(...highs) <= 165, `low: four steps in ${highs.map(Math.round)}`);
  await show('default', 680, 'alone', 'words');
  await ok(
    await ask<boolean>(
      `(() => { const c = all('.ui-step-flow__bar').map((e) => getComputedStyle(e).backgroundColor); return c[0] === c[1] && c[1] !== c[2] && c[2] === c[3]; })()`,
    ),
    'a bar in the hue of its step',
  );
  await pg.locator('.ui-step-flow__step').nth(1).hover();
  await ok(
    async () =>
      (await ask<string[]>('tip().map((t) => t.textContent)')).join() ===
      '단계 2 262명\n평균 3일\n앞 단계의 82%\n58명 줄어듦',
    "the page's own words, and the share they stand for",
  );
  await pg.mouse.move(0, 0);

  const focus = 'document.activeElement';
  const at = () => ask<string>(`${focus}.getAttribute('aria-label') ?? ''`);
  await show('default', 680, 'alone', 'even');
  await ok(
    (await ask<string[]>('flow().shares')).join() === '82%,가장 낮음45%,82%',
    'the lowest share is marked in words',
  );
  await pg.keyboard.press('Tab');
  await ok(async () => (await at()).startsWith('단계 1 320명'), 'Tab goes to the first step');
  await pg.keyboard.press('ArrowRight');
  await pg.keyboard.press('ArrowDown');
  await ok((await at()).startsWith('단계 3 118명, 앞 단계의 45%'), 'arrows go on');
  await ok(
    async () => (await ask<string[]>('tip().map((t) => t.textContent)')).join() === '단계 3 118명\n앞 단계의 45%\n144명 줄어듦\n처음의 37%\n가장 많이 잃은 곳', // prettier-ignore
    'a step says its count and both shares',
  );
  await pg.keyboard.press('End');
  await ok((await at()).startsWith('단계 4'), 'End to the last');
  await pg.keyboard.press('Home');
  await ok((await at()).startsWith('단계 1'), 'Home to the first');
  await pg.keyboard.press('Tab');
  await ok(await ask<boolean>(`!${focus}.closest('.ui-step-flow')`), 'Tab leaves it');
  const second = (await pg.locator('.ui-step-flow__step').nth(1).boundingBox())!;
  await pg.mouse.move(second.x + 5, second.y + second.height - 5);
  await ok(
    async () =>
      (await ask<string[]>('tip().map((t) => t.textContent)')).join().startsWith('단계 2 262명'),
    'said on hover, over all of the step',
  );
  await show('default', 360, 'alone', 'large', { view: 'table' });
  await ok((await pg.getByRole('row').count()) === 4, 'as a table');
  await ask('plain()');
  await pg.keyboard.press('Tab');
  await pg.keyboard.press('ArrowRight');
  await ok(async () => (await at()).startsWith('자리 배정'), 'in plain HTML the arrows go too');
  await pg.close();
}

async function onPhone() {
  const phone = await open(390, 844, { hasTouch: true, isMobile: true });
  for (const look of LOOKS) await flows(phone, look, 326, true);
  await phone.show('default', 326, 'alone', 'large');
  await phone.pg.locator('.ui-step-flow__step').nth(2).tap();
  await ok(
    async () =>
      phone.ask<boolean>(
        `tip().length === 1 && tip().every((t) => t.textContent.startsWith('단계 3 44명') && box(t).l >= 0 && box(t).r <= innerWidth)`,
      ),
    'said on a tap, on the screen',
  );
  await phone.pg.close();
}

/* the narrowest window in which it runs across: what the outer steps say stays on the screen */
async function inNarrowWindow() {
  const narrow = await open(480, 800);
  await narrow.show('default', 456, 'alone', 'even');
  await narrow.pg.keyboard.press('Tab');
  for (const key of ['Home', 'End']) {
    await narrow.pg.keyboard.press(key);
    await ok(
      async () =>
        narrow.ask<boolean>(
          `tip().length === 1 && tip().every((t) => box(t).l >= 0 && box(t).r <= innerWidth)`,
        ),
      `across in a narrow window, ${key}: its words are on the screen`,
    );
  }
  await narrow.pg.close();
}

async function inHighContrast() {
  const forced = await open(900, 600, { forcedColors: 'active' });
  await forced.show('default', 680, 'alone', 'large');
  const seen = await forced.ask<string[]>(
    `(() => { const s = (q, p) => getComputedStyle(document.querySelector(q))[p]; return [s('.ui-step-flow__bar:not([data-unmeasured])', 'backgroundColor'), s('.ui-step-flow__bar[data-unmeasured]', 'backgroundColor'), s('.ui-step-flow__edge', 'stroke'), s('.ui-step-flow__tear', 'stroke'), s('.ui-step-flow__gap', 'stroke')]; })()`,
  );
  await ok(
    seen[0] === seen[2] && seen[2] === seen[3] && seen[1] === seen[4] && seen[0] !== seen[1],
    `high contrast: bars, edges and the torn gap ${seen}`,
  );
  await forced.show('default', 680, 'alone', 'words');
  await ok(
    await forced.ask<boolean>(
      `new Set(all('.ui-step-flow__bar').map((e) => getComputedStyle(e).backgroundColor)).size === 1`,
    ),
    'high contrast: no hue in a bar',
  );
  await forced.pg.close();
}
await Promise.all([onPc(), onPhone(), inNarrowWindow(), inHighContrast()]);

await ok(!errs.length, `page errors: ${JSON.stringify(errs)}`);
await b.close();
process.exitCode = end() ? 0 : 1;
