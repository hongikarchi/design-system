// The masked value and the answers to a question, as React components and as the same markup in a plain page: what a
// person asks for is asked for once, and reaches nobody else (the review of #523 and #527).
//   A masked value whose row becomes another record's, under the same name: what was shown is gone, and what was asked
//     for the first is thrown away, to be seen or to be copied. The second can be asked for at once. A plain page wires
//     the row again, or has only put other content in it
//   A double click on a shown value takes the value alone, not the seconds beside it
//   Enter held on 보기 asks once, and on an answer that is refused each time sends once; pressed again it counts again
//   In a plain page an answer put back twice leaves the next try alone, and a page that throws gets its answers back
//   An answer that is the only one stands on the main button's own ground, light and dark, at rest, pointed at and
//     pressed, and its note is read there at 4.5:1 or more (#546)
//   node scripts/check/asked-once.ts
import path from 'node:path';
import { build } from 'esbuild';
import { ROOT, call, launch } from './edge.ts';
import { checks } from './wait.ts';

const app = `
import { useState } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import './src/tokens/tokens.css';
import { AnswerGroup } from './src/components/answer-button/AnswerButton';
import { MaskedValue } from './src/components/masked-value/MaskedValue';
import { wireAnswerGroup } from './src/lib/ui/behaviours/form/answer-group';
import { wireMaskedValue } from './src/lib/ui/behaviours/login/masked-value';
import { UI } from './src/lib/ui/ui';
import './src/lib/ui/topics';

window.asked = []; // every question for a value: whose, and what gives it
window.sent = []; // every answer sent, and in a plain page what puts it back
window.copies = [];
Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (text) => { copies.push(text); } } });
const ask = (whose) => () => new Promise((give) => {
  asked.push({ whose, give });
  if (window.quick) give('0427');
});
/* start: a new row, record A's; become: the same row, another record's */
function Row() {
  const [{ whose, row }, set] = useState({ whose: 'A', row: 0 });
  window.start = () => flushSync(() => set({ whose: 'A', row: row + 1 }));
  window.become = (whose) => flushSync(() => set({ whose, row }));
  return <MaskedValue key={row} name="출입문 번호" record={whose} onAsk={ask(whose)} />;
}
window.show = (way) => {
  const host = document.querySelector('#app');
  if (way === 'React') {
    const answers = [{ value: 'south', title: '남쪽에 둔다' }, { value: 'keep', title: '그대로 둔다' }];
    return flushSync(() => createRoot(host).render(
      <><Row /><AnswerGroup answers={answers} onAnswer={(value) => sent.push({ value })} /></>));
  }
  const html = (id, p) => UI.items.get(id).render(p);
  const answer = html('answer-button', { recommended: 'true', state: 'default' });
  host.innerHTML = html('masked-value', { reveal: 'true', state: 'masked' }) + '<div class="ui-answer-group" role="group">'
    + answer + answer.replace('"south"', '"keep"') + '<span class="ui-vh" role="status"></span></div>';
  let row = host.querySelector('.ui-masked-value');
  const { innerHTML: fresh, outerHTML: whole } = row;
  window.start = () => {
    row.outerHTML = whole;
    row = host.querySelector('.ui-masked-value');
    wireMaskedValue(row, { ask: ask('A') });
  };
  start();
  window.become = (next, wired = true) => {
    row.innerHTML = fresh;
    if (wired) wireMaskedValue(row, { ask: ask(next) });
  };
  window.refuse = true;
  wireAnswerGroup(host.querySelector('.ui-answer-group'), { onAnswer: (value, done) => {
    sent.push({ value, done });
    if (window.broken) throw new Error('broken');
    if (refuse) done();
  } });
};
/* the filled answer beside the main button, in one state: whether they stand on one ground, and the note's contrast on it */
const paint = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
const over = (...colours) => {
  for (const c of colours) { paint.fillStyle = c; paint.fillRect(0, 0, 1, 1); }
  const [r, g, b] = [...paint.getImageData(0, 0, 1, 1).data].map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
window.filled = (theme, state) => {
  document.documentElement.dataset.theme = theme;
  const box = document.body.appendChild(document.createElement('div'));
  box.innerHTML = UI.items.get('answer-button').render({ recommended: 'false', filled: 'true', state })
    + UI.items.get('button').render({ ...UI.defaults(UI.items.get('button')), variant: 'primary', state });
  for (const b of box.children) b.style.transition = 'none';
  const [answer, main] = [...box.children].map((b) => getComputedStyle(b).backgroundColor);
  const note = getComputedStyle(box.querySelector('.ui-answer-button__note')).color;
  const [a, b] = [over(answer), over(answer, note)];
  box.remove();
  return { same: answer === main, ratio: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) };
};
`;

const built = await build({
  stdin: { contents: app, resolveDir: ROOT, loader: 'tsx' },
  bundle: true,
  write: false,
  outdir: ROOT,
  jsx: 'automatic',
  external: ['/fonts/*'],
  define: { 'process.env.NODE_ENV': '"production"' },
  logLevel: 'error',
});
const code = (ext: string) => built.outputFiles.find((f) => path.extname(f.path) === ext)!.text;

const { ok, end } = checks();
const browser = await launch();
for (const way of ['plain', 'React']) {
  const page = await browser.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setContent(`<!doctype html><style>${code('.css')}</style><div id="app"></div>`);
  await page.addScriptTag({ content: code('.js') });
  await page.evaluate(call('(way) => show(way)', way));

  const row = page.locator('.ui-masked-value');
  const text = row.locator('.ui-masked-value__text');
  const state = () => row.getAttribute('data-state');
  const asked = () => page.evaluate<string>('asked.map((one) => one.whose).join()');
  /** The last question but `back` is answered, and what comes of it has come. */
  const give = async (value: string, back = 0): Promise<void> => {
    await page.evaluate(`asked.at(${-1 - back}).give('${value}')`);
    await page.waitForTimeout(50);
  };
  const hold = async (times: number): Promise<void> => {
    for (let i = 0; i < times; i++) await page.keyboard.down('Enter');
    await page.keyboard.up('Enter');
  };

  await row.locator('[data-show]').click();
  await give('0427');
  await ok(async () => (await text.textContent()) === '0427', `${way}: 보기 shows the value`);
  await text.dblclick();
  const taken = await page.evaluate<string>('getSelection().toString()');
  await ok(taken === '0427', `${way}: a double click on it takes it alone (${taken})`);
  await page.evaluate("become('B')");
  await ok(
    (await state()) === 'masked' && !(await row.innerText()).includes('0427'),
    `${way}: the row is another record's: the first one's value is gone`,
  );
  await page.evaluate('start()');
  await row.locator('[data-show]').click();
  await page.evaluate("become('B')");
  await give('0427');
  await ok(
    (await state()) === 'masked' && !(await text.textContent()),
    `${way}: what was asked to be seen for the first is not shown in the second's row`,
  );
  await page.evaluate('start()');
  await row.locator('[data-show]').click();
  await page.evaluate("become('B')");
  await row.locator('[data-show]').click();
  await ok((await asked()) === 'A,A,A,B', `${way}: the second record can be asked for at once`);
  await give('0427', 1);
  await row.locator('[data-show]').click();
  await ok(
    (await asked()) === 'A,A,A,B' && (await state()) === 'waiting',
    `${way}: and waits for its own answer`,
  );
  await give('3310');
  await ok((await text.textContent()) === '3310', `${way}: the second one's value comes`);
  await page.evaluate('start()');
  await row.locator('[data-copy]').click();
  await page.evaluate("become('B')");
  await give('0427');
  await ok(
    await page.evaluate('copies.length === 0'),
    `${way}: what was asked to be copied for the first is not copied from the second's row`,
  );
  if (way === 'plain') {
    for (const button of ['[data-show]', '[data-copy]']) {
      await page.evaluate('start()');
      await row.locator(button).click();
      await page.evaluate("become('B', false)");
      await give('0427');
      await ok(
        (await state()) !== 'shown' && (await page.evaluate('copies.length === 0')),
        `plain: nor where the page only put other content in the row (${button})`,
      );
    }
  }

  await page.evaluate("become('C'); asked.length = 0; window.quick = true");
  await row.locator('[data-show]').focus();
  await hold(10);
  await ok((await asked()) === 'C', `${way}: Enter held on 보기 asks once (${await asked()})`);
  await hold(10);
  await ok(
    (await state()) === 'masked' && (await asked()) === 'C',
    `${way}: held on 가리기 it hides, and asks nothing`,
  );

  const answers = page.locator('.ui-answer-button');
  const sent = () => page.evaluate<number>('sent.length');
  await answers.first().focus();
  await hold(10);
  await ok((await sent()) === 1, `${way}: Enter held on an answer sends it once (${await sent()})`);
  await hold(1);
  await ok((await sent()) === 2, `${way}: pressed again it is sent again`);

  const broken: string[] = [];
  if (way === 'plain') {
    const sending = async () =>
      (await answers.first().getAttribute('data-state')) === 'sending' &&
      (await answers.nth(1).isDisabled());
    const back = async () =>
      (await answers.first().getAttribute('data-state')) === 'default' &&
      (await answers.nth(1).isEnabled()) &&
      !(await answers.first().innerText()).includes('보내는 중');
    await page.evaluate('refuse = false');
    await answers.first().click();
    await page.evaluate('sent.at(-1).done()');
    await answers.first().click();
    await page.evaluate('sent.at(-2).done()');
    await ok(sending, 'plain: an answer put back twice leaves the next try alone');
    await page.evaluate('sent.at(-1).done()');
    await ok(back, 'plain: which is put back in its turn');
    await page.evaluate('window.broken = true');
    await answers.first().click();
    await ok(back, 'plain: a page that throws gets its answers back');
    broken.push('broken');
  }
  if (way === 'plain')
    for (const theme of ['light', 'dark'])
      for (const state of ['default', 'hover', 'pressed']) {
        const { same, ratio } = await page.evaluate<{ same: boolean; ratio: number }>(
          `filled('${theme}', '${state}')`,
        );
        await ok(
          same && ratio >= 4.5,
          `the only answer, ${theme}, ${state}: on the main button's ground (${same}), its note at ${ratio.toFixed(1)}:1`,
        );
      }
  await ok(String(errors) === String(broken), `${way}: no other error in the page: ${errors}`);
  await page.close();
}

await browser.close();
process.exit(end() ? 0 : 1);
