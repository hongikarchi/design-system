// The masked value and the answers to a question, as React components and as the same markup in a plain page: what a
// person asks for is asked for once, and reaches nobody else (the review of #523 and #527).
//   A masked value whose row becomes another record's, under the same name: what was shown is gone, and what was asked
//     for the first is thrown away, to be seen or to be copied. The second can be asked for at once. A plain page wires
//     the row again, or has only put other content in it
//   A double click on a shown value takes the value alone, not the seconds beside it
//   Enter held on 보기 asks once, and on an answer that is refused each time sends once; pressed again it counts again
//   Rows whose page decides (#547): the value is nowhere in the page before the page gives it nor after it is hidden, and
//     a screen reader is told of both; one press opens two rows; the part tells what was pressed, once for Enter held and
//     not while the page is busy or the row is off; what is seen can always be hidden; why it did not open stands under
//     its row
//   In a plain page an answer put back twice leaves the next try alone, and a page that throws gets its answers back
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
import { wireMaskedValue, wireMaskedValueByPage } from './src/lib/ui/behaviours/login/masked-value';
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
/* two rows the page opens with one press: the second has no 보기. now(rows) is what each of them shows */
window.pressed = [];
const NAMES = ['아이디', '비밀번호'];
function Pair() {
  const [rows, set] = useState([{}, {}]);
  window.now = (next) => flushSync(() => set(next));
  return rows.map((row, i) => <MaskedValue key={i} name={NAMES[i]} reveal={i ? 'false' : 'true'} onPress={(what) => pressed.push(what)} {...row} />);
}
window.pair = (way) => {
  const host = document.querySelector('#pair');
  if (way === 'React') return flushSync(() => createRoot(host).render(<Pair />));
  host.innerHTML = NAMES.map((name, i) => UI.items.get('masked-value').render({ reveal: i ? 'false' : 'true', state: 'masked' }).replaceAll('출입문 번호', name)).join('');
  const sets = [...host.children].map((row) => wireMaskedValueByPage(row, { onPress: (what) => pressed.push(what) }));
  window.now = (next) => sets.forEach((set, i) => set(next[i]));
};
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
  await page.setContent(
    `<!doctype html><style>${code('.css')}</style><div id="app"></div><div id="pair"></div>`,
  );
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

  await page.evaluate(call('(way) => pair(way)', way));
  const pair = page.locator('#pair .ui-masked-value');
  const opener = pair.first().locator('[data-show]');
  const told = () => page.evaluate<string>('pressed.splice(0).join()');
  const set = (...rows: object[]) => page.evaluate(`now(${JSON.stringify(rows)})`);
  const said = async () => (await pair.locator('[role=status]').allTextContents()).join(', ');
  const values = async () =>
    (await pair.locator('.ui-masked-value__text').allTextContents()).join() +
    ' ' +
    (await page.evaluate<number>(
      'document.documentElement.outerHTML.split(/hanul|key-4711/).length - 1',
    ));
  await opener.focus();
  await hold(10);
  await ok(
    (await told()) === 'show' && (await values()) === ', 0' && !(await said()).trim().slice(1),
    `${way}, by the page: Enter held on 보기 tells it once, and nothing opens by itself`,
  );
  await set({ waiting: true }, { waiting: true });
  await opener.press('Enter');
  await pair.nth(1).locator('[data-copy]').click();
  await ok(
    (await told()) === '' && (await pair.nth(1).getAttribute('data-state')) === 'waiting',
    `${way}, by the page: while it is busy a press tells nothing`,
  );
  await set({ value: 'hanul' }, { value: 'key-4711' });
  await ok(
    (await values()) === 'hanul,key-4711 2' &&
      (await said()) === '아이디 값이 보입니다, 비밀번호 값이 보입니다',
    `${way}, by the page: one press opens both rows, and each says so (${await said()})`,
  );
  await pair.nth(1).locator('[data-copy]').click();
  await opener.press('Enter');
  await ok(
    (await told()) === 'copy,hide' && (await values()) === 'hanul,key-4711 2',
    `${way}, by the page: 복사 and 가리기 are told, and do nothing by themselves`,
  );
  await set({ value: 'hanul', disabled: true, waiting: true }, { disabled: true });
  await opener.press('Enter');
  await ok(
    (await told()) === 'hide' && (await pair.locator('button:disabled').count()) === 2,
    `${way}, by the page: turned off and busy, what is seen can still be hidden`,
  );
  await set({}, {});
  await ok(
    (await values()) === ', 0' &&
      (await said()) === '아이디 값이 가려졌습니다, 비밀번호 값이 가려졌습니다',
    `${way}, by the page: hidden, no value is left in the page, and each says so (${await said()})`,
  );
  const plainHigh = (await pair.nth(1).boundingBox())!.height;
  await set({}, { error: '지문을 확인하지 못했습니다' });
  const alert = pair.nth(1).locator('[role=alert]');
  await ok(
    (await alert.textContent()) === '지문을 확인하지 못했습니다' &&
      (await alert.boundingBox())!.y >
        (await pair.nth(1).locator('[data-copy]').boundingBox())!.y + 20,
    `${way}, by the page: why it did not open stands under its row`,
  );
  await set({}, {});
  await ok(
    !(await alert.count()) && (await pair.nth(1).boundingBox())!.height === plainHigh,
    `${way}, by the page: and is gone with the next try`,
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
  await ok(String(errors) === String(broken), `${way}: no other error in the page: ${errors}`);
  await page.close();
}

await browser.close();
process.exit(end() ? 0 : 1);
