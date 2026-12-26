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
//     its row, and is read out once
//   No value stays in such a row whatever its place: hidden while it is off the page, or become another record's there,
//     it comes back masked; what is said of it there counts
//   Two rows of one name (#579): their buttons and what is said of them are read apart, also where the part asks for the
//     value. What the page puts under a row, the seconds left and a field, is its own: seconds that count down change
//     nothing that is read out, the field keeps its name, what is typed, the focus and its place, and the row neither
//     reads nor marks what stands there
//   A long name goes on in a second line, and the value and the buttons stand where they do beside a short one, opened too
//   A row that is off, whoever decides: 가리기 answers, the others do not, and the focus stays on the pressed button
//   In a plain page an answer put back twice leaves the next try alone, and a page that throws gets its answers back
//   An answer that is the only one stands on the main button's own ground, light and dark, at rest, pointed at and
//     pressed, and its note is read there at 4.5:1 or more (#546)
//   node scripts/check/asked-once.ts
import path from 'node:path';
import { build } from 'esbuild';
import type { Locator } from 'playwright';
import { ROOT, call, launch } from './edge.ts';
import { checks } from './wait.ts';

const LONG = '사무실 뒤쪽 출입문을 여는 번호 (주말과 공휴일)';
/** What a reader calls it. */
const CALLED = '뒷문 번호';
const app = `
import { useState } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import './src/tokens/tokens.css';
import { AnswerGroup } from './src/components/answer-button/AnswerButton';
import { MaskedValue } from './src/components/masked-value/MaskedValue';
import { TextField } from './src/components/text-field/TextField';
import { wireAnswerGroup } from './src/lib/ui/behaviours/form/answer-group';
import { markOff, wireMaskedValue, wireMaskedValueByPage } from './src/lib/ui/behaviours/login/masked-value';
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
/* start: a new row, record A's; become: the same row, another record's; off: it cannot be opened now */
function Row() {
  const [{ whose, row, off }, set] = useState({ whose: 'A', row: 0, off: false });
  window.start = () => flushSync(() => set({ whose: 'A', row: row + 1, off: false }));
  window.become = (whose) => flushSync(() => set({ whose, row, off }));
  window.off = (off) => flushSync(() => set({ whose, row, off }));
  return <MaskedValue key={row} name="출입문 번호" record={whose} onAsk={ask(whose)} disabled={off} />;
}
/* two rows the page opens with one press: the second has no 보기. now(rows) is what each of them shows; take and put: off
   the page and on it again; wire: in a plain page they become other records'; outside: the presses that went on */
window.pressed = [];
window.outside = 0;
document.addEventListener('click', () => outside++);
const NAMES = ['아이디', '비밀번호'];
function Pair() {
  const [rows, set] = useState([{}, {}]);
  const [here, setHere] = useState(true);
  window.now = (next) => flushSync(() => set(next));
  window.take = () => flushSync(() => setHere(false));
  window.put = () => flushSync(() => setHere(true));
  return here && rows.map((row, i) => <MaskedValue key={i} name={NAMES[i]} reveal={i ? 'false' : 'true'} onPress={(what) => pressed.push(what)} {...row} />);
}
window.pair = (way) => {
  const host = document.querySelector('#pair');
  if (way === 'React') return flushSync(() => createRoot(host).render(<Pair />));
  host.innerHTML = NAMES.map((name, i) => UI.items.get('masked-value').render({ reveal: i ? 'false' : 'true', state: 'masked' }).replaceAll('출입문 번호', name)).join('');
  const rows = [...host.children], fresh = rows.map((row) => row.innerHTML);
  window.wire = () => {
    const sets = rows.map((row) => wireMaskedValueByPage(row, { onPress: (what) => pressed.push(what) }));
    window.now = (next) => sets.forEach((set, i) => set(next[i]));
  };
  wire();
  window.take = () => host.replaceChildren();
  window.put = () => host.replaceChildren(...rows);
  window.refill = () => rows.forEach((row, i) => (row.innerHTML = fresh[i]));
};
/* two rows of one name, the seconds under the first and a field under the second, and a third with a long name whose value
   the part asks for. rows(all) is what the first two show; tick writes the seconds; loud counts what a screen reader is
   told by itself. Beside the field stand a button, a status and a wait of the page's own, with the words the part uses */
const LABELS = ['관리자 비밀번호', '손님 비밀번호', '${CALLED}'];
const LONG = '${LONG}';
const HOOKS = { 'data-show': '', 'aria-busy': 'true' };
function Under() {
  const [rows, set] = useState([{}, {}]);
  const [left, setLeft] = useState(20);
  window.rows = (...next) => flushSync(() => set(next));
  window.tick = (left) => flushSync(() => setLeft(left));
  const below = [left + '초 남음', <><TextField label="잠금 번호" /><button type="button" {...HOOKS}>확인</button><span role="status">네 자리</span></>];
  return <>
    {rows.map((row, i) => <MaskedValue key={i} name="비밀번호" label={LABELS[i]} below={below[i]} onPress={(what) => pressed.push(i + what)} {...row} />)}
    <MaskedValue name={LONG} label={LABELS[2]} onAsk={ask('long')} below={below[1]} />
  </>;
}
window.loud = 0;
window.under = (way) => {
  const host = document.querySelector('#under');
  new MutationObserver((all) => (loud += all.filter(({ target }) => (target.closest ? target : target.parentElement).closest('[role=status], [role=alert], [role=timer], [role=log], [aria-live]')).length))
    .observe(host, { subtree: true, childList: true, characterData: true });
  if (way === 'React') return flushSync(() => createRoot(host).render(<Under />));
  const field = '<label class="ui-text-field"><span class="ui-label">잠금 번호</span><input class="ui-input" type="text"></label><button type="button" data-show aria-busy="true">확인</button><span role="status">네 자리</span>';
  host.innerHTML = LABELS.map((label, i) => UI.items.get('masked-value').render({ reveal: 'true', state: 'masked', below: 'true' })
    .replaceAll('ui-vh">출입문 번호', 'ui-vh">' + label).replace('출입문 번호', i < 2 ? '비밀번호' : LONG).replace('어제 바뀐 번호입니다', i ? field : '20초 남음')).join('');
  const all = [...host.children];
  const sets = all.slice(0, 2).map((row, i) => wireMaskedValueByPage(row, { onPress: (what) => pressed.push(i + what) }));
  wireMaskedValue(all[2], { ask: ask('long') });
  window.rows = (...next) => sets.forEach((set, i) => set(next[i]));
  window.tick = (left) => (host.querySelector('.ui-masked-value__below').textContent = left + '초 남음');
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
  window.off = (off) => {
    row.dataset.disabled = off;
    markOff(row);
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
  await page.setContent(
    `<!doctype html><style>${code('.css')}</style><div id="app"></div><div id="pair"></div><div id="under"></div>`,
  );
  await page.addScriptTag({ content: code('.js') });
  await page.evaluate(call('(way) => show(way)', way));

  const row = page.locator('#app .ui-masked-value');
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
  const off = () => row.locator('[aria-disabled=true]').count();
  const focused = (button: Locator) => button.evaluate((b) => b.matches(':focus'));
  await hold(1);
  await page.evaluate('asked.length = 0; off(true)');
  await ok(
    (await state()) === 'shown' && (await off()) === 1,
    `${way}: turned off while the value is seen, 가리기 is not`,
  );
  await hold(1);
  await ok(
    (await state()) === 'masked' && !(await text.textContent()) && (await off()) === 2,
    `${way}: it hides the value, and then the row is off`,
  );
  await hold(1);
  await row.locator('[data-copy]').press('Enter');
  await row.locator('[data-show]').press('Enter');
  await ok(
    !(await asked()) && (await focused(row.locator('[data-show]'))),
    `${way}: its buttons ask nothing then, and keep the focus`,
  );
  await page.evaluate('off(false)');
  await hold(1);
  await ok((await state()) === 'shown' && !(await off()), `${way}: turned on again it opens`);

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
    (await told()) === 'hide' && (await pair.locator('[aria-disabled=true]').count()) === 2,
    `${way}, by the page: turned off and busy, what is seen can still be hidden`,
  );
  await set({ disabled: true }, {});
  const before = await page.evaluate<number>('outside');
  await opener.press('Enter');
  await ok(
    (await told()) === '' &&
      (await page.evaluate<number>('outside')) === before &&
      (await focused(opener)),
    `${way}, by the page: hidden while it is off, 보기 keeps the focus, and a press on it is none`,
  );
  await set({ value: 'hanul' }, { value: 'key-4711' });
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
  const stood = await alert.elementHandle();
  await set({}, { error: '지문을 확인하지 못했습니다', disabled: true });
  await ok(
    (await alert.evaluate((e, was) => e === was, stood)) &&
      (await pair.nth(1).getAttribute('data-error')) === 'true' &&
      (await pair.nth(1).getAttribute('data-disabled')) === 'true',
    `${way}, by the page: the same reason stays as it is, and is not read out again`,
  );
  await set({}, { error: '복사하지 못했습니다' });
  await ok(
    (await alert.allTextContents()).join() === '복사하지 못했습니다',
    `${way}, by the page: another one takes its place`,
  );
  await set({}, {});
  await ok(
    !(await alert.count()) && (await pair.nth(1).boundingBox())!.height === plainHigh,
    `${way}, by the page: and is gone with the next try`,
  );

  /** Both rows are masked, no value is in the page, and the next press asks to open. */
  const fresh = async (): Promise<boolean> => {
    const now = await pair.evaluateAll((all) => all.map((e) => e.getAttribute('data-state')));
    await page.evaluate('pressed.length = 0');
    await opener.press('Enter');
    return (
      String(now) === 'masked,masked' && (await values()) === ', 0' && (await told()) === 'show'
    );
  };
  const seen = [{ value: 'hanul' }, { value: 'key-4711' }];
  await set({ value: '' }, { value: '' });
  await ok(fresh, `${way}, by the page: an empty value is none`);
  await set(...seen);
  await page.evaluate('take()');
  await set({}, {});
  await page.evaluate('put()');
  await ok(
    fresh,
    `${way}, by the page: hidden while the rows are off the page, no value comes back`,
  );
  await page.evaluate('take()');
  await set({ disabled: true, error: '지문을 확인하지 못했습니다' }, {});
  await page.evaluate('put()');
  await ok(
    (await pair.first().locator('[aria-disabled=true]').count()) === 2 &&
      (await pair.first().locator('[role=alert]').count()) === 1,
    `${way}, by the page: what is said of a row before it is on the page counts`,
  );
  if (way === 'React') {
    await set(...seen.map((row) => ({ ...row, record: 'A' })));
    await set({ record: 'B' }, { record: 'B' });
    await ok(fresh, 'React, by the page: another record without a value is masked');
  } else {
    for (const [how, steps] of [
      ['in its place', 'wire()'],
      ['off the page', 'take(); wire(); put()'],
      ['with other content in the row', 'refill(); wire()'],
    ] as const) {
      await set(...seen);
      await page.evaluate(`window.older = now; ${steps}`);
      await ok(fresh, `plain, by the page: another record's ${how}, nothing of the first is left`);
      await page.evaluate(`older(${JSON.stringify(seen)})`);
      await ok(fresh, `plain, by the page: nor does its late answer come (${how})`);
    }
    await page.evaluate('take()');
    await set(...seen);
    await page.evaluate('put()');
    await ok(fresh, 'plain, by the page: a value that comes when the rows are gone is not written');
  }
  await set({}, {});

  await page.evaluate(call('(way) => under(way)', way));
  const under = page.locator('#under .ui-masked-value');
  const named = (name: string, role: 'button' | 'textbox' = 'button') =>
    page.locator('#under').getByRole(role, { name, exact: true });
  const loud = () => page.evaluate<number>('loud');
  const rows = (...all: object[]) => page.evaluate(`rows(...${JSON.stringify(all)})`);
  const names = ['관리자', '손님'].flatMap((who) =>
    ['보기', '복사'].map((w) => `${who} 비밀번호 ${w}`),
  );
  const each = await Promise.all(names.map((name) => named(name).count()));
  await ok(
    String(each) === '1,1,1,1' &&
      (await under.locator('.ui-masked-value__name').allInnerTexts()).slice(0, 2).join() ===
        '비밀번호,비밀번호',
    `${way}, two rows of one name: each button is read apart (${each}), and one name is seen`,
  );
  await named('손님 비밀번호 보기').press('Enter');
  await ok((await told()) === '1show', `${way}, two rows of one name: the pressed one is told`);
  const field = named('잠금 번호', 'textbox').first();
  await field.pressSequentially('47');
  const placed = (await field.boundingBox())!.y;
  await rows({ value: 'key-4711' }, { waiting: true, error: '맞지 않습니다' });
  const first = under.first().locator('[role=status]');
  await ok(
    (await first.textContent()) === '관리자 비밀번호 값이 보입니다' &&
      (await field.inputValue()) === '47' &&
      (await focused(field)) &&
      (await field.boundingBox())!.y === placed &&
      (await under.nth(1).locator('[role=alert]').boundingBox())!.y > placed,
    `${way}, under a row: the field keeps its name, what is typed, the focus and its place when the row says something`,
  );
  const quiet = await loud();
  for (const left of [19, 18, 17]) await page.evaluate(`tick(${left})`);
  await ok(
    (await under.first().innerText()).includes('17초 남음') &&
      quiet > 0 &&
      (await loud()) === quiet,
    `${way}, under a row: the seconds count down, and nothing is read out (${(await loud()) - quiet})`,
  );
  await rows({ disabled: true }, { disabled: true });
  const own = under.nth(1).locator('.ui-masked-value__below');
  await ok(
    (await own.locator('[aria-disabled]').count()) === 0 &&
      (await own.locator('[aria-busy=true]').count()) === 1 &&
      (await own.locator('[role=status]').textContent()) === '네 자리' &&
      (await page.evaluate<string>("document.querySelector('#under').innerHTML")).split('key-4711')
        .length === 1,
    `${way}, under a row: what stands there stays the page's, and the hidden value is nowhere`,
  );
  await rows({}, {});
  await own.locator('button').click();
  await ok((await told()) === '', `${way}, under a row: a press there is none on the row`);
  for (const width of [700, 340]) {
    await page.locator('#under').evaluate((e, w) => (e.style.width = `${w}px`), width);
    /** Where the value and the two buttons stand, across, and whether the buttons are in the middle of the name. */
    const across = (r: Locator) =>
      r.evaluate((e) => {
        const box = (s: string) => e.querySelector(s)!.getBoundingClientRect();
        const [name, value, show, copy] = [
          '__name',
          '__value',
          '__tools > [data-show]',
          '__tools > [data-copy]',
        ].map((s) => box(`.ui-masked-value${s}`));
        const middle = (r: { top: number; bottom: number }) => (r.top + r.bottom) / 2;
        return {
          at: [value, show, copy].map((r) => Math.round(r!.left)).join(),
          high: show!.top - e.getBoundingClientRect().top,
          lines: Math.round(name!.height / 21),
          middle: Math.abs(middle(name!) - middle(show!)) < 1.5,
        };
      });
    const [short, masked] = [await across(under.first()), await across(under.nth(2))];
    await page.evaluate('asked.length = 0');
    await named(`${CALLED} 보기`).click();
    const open = await across(under.nth(2));
    const said = under.nth(2).locator('.ui-vh[role=status]');
    const came = await said.textContent();
    await ok(
      masked.lines >= 2 && masked.middle && short.at === masked.at && (await asked()) === 'long',
      `${way}, ${width} wide: a name of ${masked.lines} lines, the value and the buttons where a short one has them (${masked.at})`,
    );
    await ok(
      open.at === masked.at &&
        open.high === masked.high &&
        (await under.nth(2).getAttribute('data-state')) === 'shown',
      `${way}, ${width} wide: opened, they stay there`,
    );
    await named(`${CALLED} 가리기`).click();
    const went = await said.textContent();
    await ok(
      came === `${CALLED} 값이 보입니다. 20초 뒤 다시 가려집니다` &&
        went === `${CALLED} 값이 가려졌습니다`,
      `${way}, ${width} wide: whose value came and went is said, where the part asks for it (${came}; ${went})`,
    );
  }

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
