// A page without React that has a look of its own takes one part (#428, #429; docs/ui.md, "Taking one part").
//   Its own elements stay as they are, to the last computed style and pixel, under the values, parts.css and every topic's
//     stylesheet: at rest, under a finger and with reduced motion. With ui.css they would not: that one is for whole pages
//   A select and a dialog in a .ui-page look there as they do under ui.css, each with its topic's stylesheet alone
//   Both are used by press and by keys with the files of their behaviour alone: wireSelect and wireLayers, no UI, no React
//   So are the parts of behaviours/, each by the one thing its file is for
//   node scripts/check/plain-page.ts
import fs from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';
import type { BrowserContextOptions } from 'playwright';
import { ROOT, call, launch } from './edge.ts';
import { checks, settled } from './wait.ts';

const read = (file: string) => fs.readFileSync(path.join(ROOT, file), 'utf8');
const topic = (name: string) => read(`src/lib/ui/topics/${name}`);
const VALUES = read('src/tokens/ui/tokens.raw.css') + read('src/tokens/ui/tokens.semantic.css');
const PARTS = VALUES + read('src/lib/ui/parts.css');
const TOPICS = fs
  .readdirSync(path.join(ROOT, 'src/lib/ui/topics'))
  .filter((f) => /^[a-z-]+\.css$/.test(f));
/* the select; the dialog and the buttons in it */
const TAKEN = ['form.css', 'feedback.css', 'basics.css'].map(topic).join('\n');

/* every element ui.css has a rule for, as a page of another look has them */
const OWN = `
  <header><h1>주문 관리</h1><nav><a href="#a">주문</a> <a href="#b">고객</a></nav></header>
  <h2>오늘 들어온 주문</h2>
  <p>확인할 주문이 <a href="#c">세 건</a> 있습니다. <code>A-102</code> <kbd>Enter</kbd> <samp>ok</samp> <small>방금</small></p>
  <div class="box"><h3>메모</h3><h4>첫째</h4><p>둘째 줄</p></div>
  <ul><li>첫 주문</li></ul><ol><li>확인</li></ol><dl><dt>고객</dt><dd>이름</dd></dl>
  <fieldset><legend>찾기</legend><input type="text" value="주문 번호"><select><option>전체</option></select>
    <button class="btn">찾기</button> <button>지우기</button><textarea>메모</textarea>
    <label><input type="checkbox"> 끝난 것도</label></fieldset>
  <details open><summary>더 보기</summary><span role="button" tabindex="0">펼치기</span></details>
  <table><tr><th>번호</th><td>1</td></tr></table><blockquote>인용한 말</blockquote>
  <figure><svg width="40" height="20"><rect width="40" height="20"/></svg><figcaption>그림</figcaption></figure>
  <p hidden style="display: block">보이게 해 둔 줄</p><p style="transition: opacity 0.4s">끝</p>`;
const LOOK = `
  body { margin: 24px; font: 17px/1.7 Georgia, serif; color: #234; background: #fdf6e8; }
  .box { width: 300px; padding: 20px; border: 2px solid #88a; }
  .btn { padding: 6px 14px; }
  td, th { border: 1px solid #ccc; }`;
const html = (css: string, main: string) =>
  `<!doctype html><html lang="ko"><meta charset="utf-8"><title>주문</title><style>${LOOK}</style><style>${css}</style>
  <main>${main}</main>`;

/* the two parts, as the system's own data has their markup */
const markup = (id: string): string =>
  JSON.parse(read('public/figma/components.json')).components.find(
    (c: { id: string }) => c.id === id,
  ).variants[0].html;
const dialog = markup('modal')
  .replace(/^<div ([^>]*?)data-static role="dialog"/, '<dialog id="new" $1')
  .replace(/<\/div>\s*$/, '</dialog>')
  .replace('aria-label="닫기"', '$& data-close');
const TAKES = `<div class="ui-page" style="width: 320px">${markup('select')}
  <button type="button" class="ui-button" data-variant="secondary" data-size="m" data-open="#new">새 도면</button>${dialog}</div>`;
/* the parts of behaviours/: the file, and what it gives */
const WIRED = {
  'form/checkbox': 'wireCheckbox',
  'form/slider': 'wireSlider',
  'form/number-stepper': 'wireNumberStepper',
  'form/number-field': 'wireNumberField',
  'form/file-upload': 'wireFileUpload',
};
const FIELDS = `<div class="ui-page" style="width: 320px">${Object.keys(WIRED)
  .map((file) => markup(path.basename(file)))
  .join('\n')}</div>`;
/* the rest of them, on a page of their own: the file, what it gives, and what this page hands over beside the element */
const HANDING: Record<string, [wire: string, handed?: string]> = {
  'date/inline-calendar': ['wireInlineCalendar'],
  'date/month-view': ['wireMonthView'],
  'date/month-picker': ['wireMonthPicker'],
  'date/week-strip': ['wireWeekStrip'],
  'date/date-picker': ['wireDatePicker'],
  'date/date-range-picker': ['wireDateRangePicker'],
  'date/date-field': ['wireDateField'],
  'date/time-picker': ['wireTimePicker'],
  'date/wheel-picker': ['wireWheelPicker'],
  'form/color-picker': ['wireColorPicker'],
  'form/answer-group': [
    'wireAnswerGroup',
    '{ onAnswer: (value, done) => { said.push(value); window.putBack = done; } }',
  ],
  'content/comment-box': [
    'wireCommentBox',
    "{ names: [{ name: '김설계', note: '설계' }], onSend: (text) => said.push(text) }",
  ],
  'content/markdown-view': ['wireMarkdownView'],
  'content/file-path': ['wireFilePath'],
  'content/photo-attachment': ['wirePhotoAttachment'],
  'content/photo-viewer': ['wirePhotoViewer'],
  'feedback/banner': ['wireBanner'],
  'feedback/popover': ['wirePopover'],
  'login/login-form': [
    'wireLoginForm',
    '{ onLogin: ({ login, password }) => said.push(login, password) }',
  ],
  'login/social-login': [
    'wireSocialLogin',
    '{ onConnect: (mark, done) => { said.push(mark); window.comeBack = done; } }',
  ],
  'login/password-field': ['wirePasswordField'],
  'login/password-strength': ['wirePasswordStrength'],
  'login/masked-value': [
    'wireMaskedValue',
    '{ seconds: 2, ask: (why) => { said.push(why); return new Promise((give, refuse) => Object.assign(window, { give, refuse })); } }',
  ],
  'login/otp-input': ['wireOtpInput'],
  'login/remember-me': ['wireRememberMe', "{ notes: { false: '오늘만', true: '한 달 동안' } }"],
  'login/terms-consent': ['wireTermsConsent'],
  'login/biometric-prompt': ['wireBiometricPrompt', '{ onScan: (set) => (window.read = set) }'],
};
/* where the element is not the one of the part's name */
const ROOT_OF: Record<string, string> = {
  'social-login': '.ui-social-login-group',
  popover: '.ui-popover-anchor',
};
/* where the part is a piece of the catalogue's item */
const ITEM: Record<string, string> = { 'answer-group': 'answer-button' };
/* where the first specimen is a still one, or lacks what the part works with */
const LIVE: Record<string, (html: string) => string> = {
  'wheel-picker': (html) => html + '<output data-wheel-out></output>',
  'answer-group': (html) =>
    `<div class="ui-answer-group" role="group">${html}${html.replace('"south"', '"keep"')}${html.replace('<button ', '<button disabled ')}<span class="ui-vh" role="status"></span></div>`,
  'markdown-view': () =>
    '<div class="ui-markdown-view"><ul><li><input type="checkbox"> 사진 고르기</li></ul></div>',
  popover: (html) =>
    `<span class="ui-popover-anchor"><button aria-haspopup="dialog">공유</button>${html.replace('data-static', 'hidden')}</span>`,
  'password-strength': (html) =>
    html.replace(
      '<div ',
      `<div data-for="${/<input[^>]* id="([^"]+)/.exec(markup('password-field'))![1]}" `,
    ),
  'biometric-prompt': (html) =>
    html
      .replace(/^<div ([^>]*?)data-static role="dialog"/, '<dialog $1')
      .replace(/<\/div>\s*$/, '</dialog>'),
};
const REST = Object.keys(HANDING)
  .map((file) => {
    const name = path.basename(file);
    const live = LIVE[name] ?? ((html: string) => html);
    return `<section class="ui-page" id="${name}" style="width: 320px">${live(markup(ITEM[name] ?? name))}</section>`;
  })
  .join('\n');
/* sliders of other units and ranges: the input's attributes, what the page wrote beside it, and what is to be seen: the
   words and how far the track is filled (#475) */
const SLIDERS = [
  ['min="0" max="400" value="200"', '200 m²', '200 m²', '50%'],
  ['min="0" max="5000" value="1200" step="100"', '₩1,200', '₩1200', '24%'],
  ['min="0" max="5000" value="1200" step="100"', '1 200 kg', '1200 kg', '24%'],
  ['min="0" max="1000" value="100"', '1:100', '1:100', '10%'],
  ['value="40"', 'm2 40', 'm2 40', '40%'],
  ['value="40"', '약 39.6%', '약 40%', '40%'],
  ['min="-100" max="0" value="-25"', '-25°', '-25°', '75%'],
  ['value="40"', '40', '40', '40%'],
  ['value="40"', '', '40', '40%'],
  ['min="5" max="5" value="5"', '5개', '5개', '0%'],
] as const;
const UNITS = `<div id="units">${SLIDERS.map(
  ([range, words]) =>
    `<div class="ui-slider"><input type="range" ${range} aria-label="크기"><output>${words}</output></div>`,
).join(
  '',
)}</div><form id="filter"><div class="ui-slider"><input type="range" value="40" aria-label="크기"><output>40%</output></div></form>`;

/** Every computed style of the elements a selector finds, and their boxes, each with the element's name. */
const STYLES = `(of) => [...document.querySelectorAll(of)].flatMap((el) => {
  const { x, y, width, height } = el.getBoundingClientRect();
  const name = el.tagName.toLowerCase() + '.' + (el.getAttribute('class') ?? '');
  return [name + ' box: ' + [x, y, width, height],
    ...['', '::before', '::after', '::selection', '::backdrop'].flatMap((pseudo) => {
      const style = getComputedStyle(el, pseudo || undefined);
      return [...style].filter((key) => !key.startsWith('--'))
        .map((key) => name + pseudo + ' ' + key + ': ' + style.getPropertyValue(key));
    })];
})`;
const differ = (a: string[], b: string[]) => a.filter((line, i) => line !== b[i]);

const js = await build({
  stdin: {
    contents: `
      import { wireLayers } from './src/lib/ui/layer';
      import { wireSelect } from './src/lib/ui/select';
      document.querySelectorAll('.ui-select').forEach(wireSelect);
      wireLayers();
      const said = (window.said = []);
      ${Object.entries(HANDING)
        .map(([file, [wire, handed = '{}']]) => {
          const name = path.basename(file);
          return `
      import { ${wire} } from './src/lib/ui/behaviours/${file}';
      document.querySelectorAll('${ROOT_OF[name] ?? `.ui-${name}`}').forEach((el) => ${wire}(el, ${handed}));`;
        })
        .join('')}
      Object.assign(window, { ${Object.values(HANDING).map(([wire]) => wire)} });
      ${Object.entries(WIRED)
        .map(
          ([file, wire]) => `
      import { ${wire} } from './src/lib/ui/behaviours/${file}';
      document.querySelectorAll('.ui-${path.basename(file)}').forEach(${wire});`,
        )
        .join('')}`,
    resolveDir: ROOT,
  },
  bundle: true,
  write: false,
  format: 'iife',
});

const { ok, end } = checks();
const browser = await launch();
const phone = { hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } };
const ways: [string, BrowserContextOptions][] = [
  ['at rest', {}],
  ['under a finger', phone],
  ['with reduced motion', { reducedMotion: 'reduce' }],
];
await Promise.all(
  ways.map(async ([way, options]) => {
    const context = await browser.newContext(options);
    const show = async (page: string, of: string, open = false) => {
      const tab = await context.newPage();
      await tab.setContent(page);
      if (open) await tab.evaluate(`document.querySelector('#new').showModal()`);
      await settled(tab);
      return {
        seen: await tab.evaluate<string[]>(call(STYLES, of)),
        picture: await tab.screenshot({ fullPage: !open }),
      };
    };
    const [own, under] = await Promise.all(
      ['', PARTS + TOPICS.map(topic).join('\n')].map((css) =>
        show(html(css, OWN), 'html, body, body *'),
      ),
    );
    const changed = differ(under!.seen, own!.seen);
    await ok(
      own!.seen.length > 10_000 && !changed.length && under!.picture.equals(own!.picture),
      `the page's own elements, ${way}: nothing changes (${changed.length} styles: ${changed.slice(0, 3)})`,
    );
    const [parts, whole] = await Promise.all(
      [PARTS, VALUES + read('src/lib/ui/ui.css') + 'body { margin: 24px !important }'].map((css) =>
        show(html(css + TAKEN, TAKES), '.ui-page *', true),
      ),
    );
    const other = differ(parts!.seen, whole!.seen);
    await ok(
      parts!.seen.length > 10_000 && !other.length,
      `the select and the open dialog, ${way}: as under ui.css (${other.length} styles: ${other.slice(0, 3)})`,
    );
    await context.close();
  }),
);

const page = await browser.newPage();
const errors: string[] = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.setContent(html(PARTS + TAKEN, OWN + TAKES + FIELDS + UNITS));
await page.addScriptTag({ content: js.outputFiles[0]!.text });
const button = page.locator('.ui-select__button');
const list = page.locator('.ui-select [role=listbox]');
const focused = (selector: string) => () =>
  page.evaluate(`document.activeElement.matches('${selector}')`);
await button.click();
await ok(() => list.isVisible(), 'select: a press opens its list');
await page.locator('.ui-opt', { hasText: 'A1 가로' }).click();
await ok(
  async () => (await button.innerText()) === 'A1 가로' && !(await list.isVisible()),
  'select: a press on an option chooses it and closes the list',
);
await ok(focused('.ui-select__button'), 'select: the focus is back on its button');
await page.keyboard.press('ArrowDown');
await ok(focused('.ui-opt[aria-selected=true]'), 'select: Down opens it at the chosen option');
await page.keyboard.press('ArrowDown');
await page.keyboard.press('Enter');
await ok(
  async () => (await button.innerText()) === 'A1 세로',
  'select: Down and Enter choose the next',
);
await page.keyboard.press('Enter');
await ok(() => list.isVisible(), 'select: Enter opens it');
await page.keyboard.press('Escape');
await ok(
  async () => (await button.innerText()) === 'A1 세로' && !(await list.isVisible()),
  'select: Escape closes it and leaves the choice',
);

const layer = page.locator('#new');
await page.locator('[data-open]').click();
await ok(() => layer.isVisible(), 'dialog: a press on data-open opens it');
await ok(focused('#new *'), 'dialog: the focus is inside');
await page.keyboard.press('Escape');
await ok(async () => !(await layer.isVisible()), 'dialog: Escape closes it');
await ok(focused('[data-open]'), 'dialog: the focus is back on what opened it');
await page.keyboard.press('Enter');
await ok(() => layer.isVisible(), 'dialog: Enter opens it');
await page.locator('[data-close]').click();
await ok(async () => !(await layer.isVisible()), 'dialog: a press on data-close closes it');

const box = page.locator('.ui-checkbox');
await box.click();
await ok(
  async () => (await box.getAttribute('data-checked')) === 'true',
  'checkbox: a press ticks it',
);

const slider = page.locator('.ui-page .ui-slider');
await slider.locator('input').press('ArrowRight');
await ok(
  async () => (await slider.locator('output').innerText()) === '41%',
  'slider: Right moves it by one, and the value beside it follows',
);
for (const [i, [range, words, shown, filled]] of SLIDERS.entries()) {
  const at = page.locator('#units .ui-slider').nth(i);
  const track = (await at.locator('input').getAttribute('style')) ?? '';
  const seen = [await at.locator('output').innerText(), track.replace(/^--_at: |;$/g, '')];
  await ok(
    String(seen) === String([shown, filled]),
    `slider: ${range}, "${words}" beside it: "${shown}", filled to ${filled} (${seen})`,
  );
}
const area = page.locator('#units .ui-slider').first();
await area.locator('input').press('ArrowRight');
await ok(
  async () => (await area.locator('output').innerText()) === '201 m²',
  'slider: moved, the unit beside it stays',
);
const filter = page.locator('#filter .ui-slider');
await filter.locator('input').press('End');
await ok(
  async () => (await filter.locator('output').innerText()) === '100%',
  'slider in a form: moved to the end',
);
await page.evaluate("document.querySelector('#filter').reset()");
await ok(
  async () =>
    (await filter.locator('output').innerText()) === '40%' &&
    (await filter.locator('input').getAttribute('style')) === '--_at: 40%;',
  "slider in a form: after the form's reset the number and the filled part are back too (#480)",
);

const stepper = page.locator('.ui-number-stepper');
await stepper.locator('button').first().click();
await ok(
  async () =>
    (await stepper.locator('input').inputValue()) === '1' &&
    (await stepper.locator('button').first().isDisabled()),
  'number stepper: minus takes one off, and stops at the least',
);

const number = page.locator('.ui-number-field');
await number.locator('input').fill('');
await number.locator('input').pressSequentially('1250000');
await ok(
  async () => (await number.locator('input').inputValue()) === '1,250,000',
  'number field: what is typed is grouped by threes',
);
await number.locator('input').blur();
await ok(
  async () =>
    (await number.locator('input').getAttribute('aria-invalid')) === 'true' &&
    (await number.locator('.ui-help').innerText()).includes('1,000,000'),
  'number field: past the limit it says the limit',
);

const upload = page.locator('.ui-file-upload');
const plan = { name: '평면도.pdf', mimeType: 'application/pdf', buffer: Buffer.alloc(2048) };
await upload.locator('input').setInputFiles(plan);
await ok(
  async () => (await upload.locator('.ui-file-upload__file').innerText()).includes('평면도.pdf'),
  'file upload: a chosen file is shown by its name',
);
await upload.locator('button').click();
await ok(
  () => upload.locator('.ui-file-upload__text').isVisible(),
  'file upload: the cross takes it away',
);

/* the rest of behaviours/ */
const tab = await browser.newPage();
tab.on('pageerror', (e) => errors.push(e.message));
await tab.clock.setFixedTime('2027-01-01T12:00:00'); // not the day the samples call today
await tab.setContent(html(PARTS + TOPICS.map(topic).join('\n'), REST));
/* what is copied stays in the page: the clipboard is the PC's */
await tab.evaluate('document.execCommand = () => !!(window.copied = document.activeElement.value)');
await tab.addScriptTag({ content: js.outputFiles[0]!.text });
const part = (name: string, inside = ROOT_OF[name] ?? `.ui-${name}`) =>
  tab.locator(`#${name}`).locator(inside);
const holds = (selector: string) => () =>
  tab.evaluate(`document.activeElement.matches('${selector}')`);
const said = () => tab.evaluate<string>('said.splice(0).join(" / ")');
const toast = (text: string) => tab.locator('.ui-toast', { hasText: text }).isVisible();

/* before any press the calendars show the page's own today and events, not the samples' */
const marked = (name: string) => part(name, '[data-today]').getAttribute('data-date');
await ok(
  async () =>
    (await marked('inline-calendar')) === '2027-01-01' &&
    (await part('inline-calendar', '[data-dot]').count()) === 0 &&
    (await part('inline-calendar', '[aria-pressed="true"]').count()) === 1,
  "inline calendar: from the start it marks the real today, and none of the sample's events",
);
await ok(
  async () =>
    (await marked('month-view')) === '2027-01-01' &&
    (await part('month-view', '.ui-month-view__names, .ui-month-view__counts').count()) === 0,
  "month view: from the start it marks the real today, and holds nothing of the sample's",
);
await ok(
  async () => (await part('week-strip', '[data-today], [data-dot]').count()) === 0,
  "week strip: from the start the sample's today and events are gone",
);
await ok(
  async () => (await part('month-picker', '[data-now]').count()) === 0,
  "month picker: from the start the sample's month is not marked",
);

await part('inline-calendar', '[data-step="1"]').click();
await ok(
  async () =>
    (await part('inline-calendar', '.ui-inline-calendar__title').innerText()) === '2027년 1월' &&
    (await part('inline-calendar', '[data-today]').getAttribute('data-date')) === '2027-01-01',
  'inline calendar: the arrow turns the month, and today is the real one',
);
await part('inline-calendar', '[data-date="2027-01-15"]').click();
await ok(
  async () => (await part('inline-calendar').getAttribute('data-value')) === '2027-01-15',
  'inline calendar: a press picks a day',
);

await part('month-view', '[data-now]').click();
await ok(
  async () =>
    (await part('month-view').getAttribute('data-value')) === '2027-01-01' &&
    (await part('month-view', '.ui-month-view__title').innerText()) === '2027년 1월',
  'month view: 오늘 goes to the real today',
);

await part('month-picker', '[data-step="1"]').click();
await ok(
  async () => (await part('month-picker', '[data-now]').getAttribute('data-month')) === '2027-01',
  'month picker: the year turns, and the month marked is the real one',
);
await part('month-picker', '[data-month="2027-03"]').click();
await ok(
  async () => (await part('month-picker').getAttribute('data-value')) === '2027-03',
  'month picker: a press picks a month',
);

for (let i = 0; i < 3; i++) await part('week-strip', '[data-step="7"]').click();
await part('week-strip', '[data-today]').click();
await ok(
  async () => (await part('week-strip').getAttribute('data-value')) === '2027-01-01',
  'week strip: three weeks on is the real today, and a press picks it',
);

await part('date-picker', '.ui-date-picker__button').click();
await part('date-picker', '[data-date="2026-12-20"]').click();
await ok(
  async () =>
    (await part('date-picker', '.ui-date-picker__value').innerText()) === '12월 20일 (일)' &&
    !(await part('date-picker', '[popover]').isVisible()),
  'date picker: a day of its month is written on the button, and the panel closes',
);
await ok(holds('#date-picker button'), 'date picker: the focus is back on its button');

await part('date-range-picker', '.ui-date-picker__button').click();
await part('date-range-picker', '[data-date="2026-12-21"]').click();
await part('date-range-picker', '[data-date="2026-12-23"]').click();
await ok(
  async () =>
    (await part('date-range-picker', '.ui-date-range-picker__value').textContent()) ===
      '12.21–12.233일' && !(await part('date-range-picker', '[popover]').isVisible()),
  'date range picker: two presses give the start, the end and the number of days',
);

await part('date-field', '[data-seg="d"]').press('ArrowUp');
await ok(
  async () =>
    (await part('date-field', '[data-seg="d"]').inputValue()) === '15' &&
    (await part('date-field', '.ui-date-field__wd').innerText()) === '(화)',
  'date field: Up adds a day, and the weekday follows',
);

await part('time-picker', '.ui-time-picker__button').click();
await ok(holds('#time-picker [data-time="14:30"]'), 'time picker: it opens at the chosen time');
await tab.keyboard.press('ArrowDown');
await tab.keyboard.press('Enter');
await ok(
  async () =>
    (await part('time-picker', '.ui-time-picker__value').innerText()) === '15:00' &&
    !(await part('time-picker', '[popover]').isVisible()),
  'time picker: Down and Enter choose the next',
);

await part('wheel-picker', '[data-col="hour"]').press('ArrowDown');
await ok(
  async () => /^오후 3:/.test(await part('wheel-picker', '[data-wheel-out]').innerText()),
  'wheel picker: Down turns the hour, and the time in words follows',
);

await part('color-picker', '.ui-color-picker__swatch').click();
await part('color-picker', '[role=option]').last().click();
await ok(
  async () =>
    (await part('color-picker', '.ui-color-picker__value').inputValue()).startsWith('var(--') &&
    !(await part('color-picker', '.ui-color-picker__panel').isVisible()),
  'colour picker: a project colour is written by its name, and the panel closes',
);

const field = part('comment-box', 'textarea');
await field.pressSequentially('@김');
await ok(
  async () => (await part('comment-box', '.ui-opt').innerText()).includes('김설계'),
  "comment box: an @ opens the page's names",
);
await field.press('Enter');
await field.pressSequentially('확인했습니다');
await field.press('Control+Enter');
await ok(
  (await said()) === '@김설계 확인했습니다' && (await field.inputValue()) === '',
  'comment box: Ctrl+Enter hands the text to the page and empties the box',
);

await ok(
  async () => (await part('markdown-view', 'input').getAttribute('aria-label')) === '사진 고르기',
  "markdown view: a bare checkbox has its item's text as its name",
);

await part('file-path', '.ui-button').click();
await ok(
  async () =>
    (await tab.evaluate('copied')) === (await part('file-path').getAttribute('data-path')) &&
    (await toast('경로를 복사했습니다')),
  'file path: the button copies the whole path and says so',
);

await part('photo-attachment', '.ui-button').click();
await ok(
  async () =>
    !(await part('photo-attachment').isVisible()) &&
    (await toast('사진을 뺐습니다: 남쪽 입면.jpg')),
  'photo attachment: the cross takes it away and says so',
);

await part('photo-viewer', '[data-fit-toggle]').click();
await ok(
  async () => (await part('photo-viewer').getAttribute('data-fit')) === 'actual',
  'photo viewer: the fit button shows the actual size',
);

await part('banner', '.ui-banner__close').click();
await ok(async () => !(await part('banner').isVisible()), 'banner: the cross hides it');

await part('popover', '[aria-haspopup]').click();
await ok(holds('#popover .ui-popover *'), 'popover: a press opens it, and the focus is inside');
await tab.keyboard.press('Escape');
await ok(
  async () => !(await part('popover', '.ui-popover').isVisible()),
  'popover: Escape closes it',
);

const enter = part('login-form', '.ui-login-form__submit');
const typed = part('login-form', '.ui-login-form__input');
await enter.click();
await ok(
  async () => (await part('login-form', '.ui-login-form__error:visible').count()) === 2,
  'login form: sent empty, each field says what is missing',
);
await typed.first().fill('name@example.com');
await typed.last().fill('plan-2026');
await enter.click();
await ok(
  async () => (await said()) === 'name@example.com / plan-2026',
  'login form: with nothing wrong the page gets what was typed',
);

const other = part('social-login', '.ui-social-login');
await other.click();
await ok(
  (await said()) === 'a' && (await other.getAttribute('data-state')) === 'connecting',
  'social login: the page is told which account, and the button waits',
);
await tab.evaluate('comeBack()');
await ok(
  async () => (await other.getAttribute('data-state')) === 'default',
  'social login: the page puts the button back',
);

const answers = part('answer-group', '.ui-answer-button');
await answers.nth(1).click();
await answers.nth(1).click();
await ok(
  (await said()) === 'keep' &&
    (await answers.nth(1).getAttribute('data-state')) === 'sending' &&
    (await part('answer-group', '[role="status"]').textContent()) === '보내는 중' &&
    (await answers.first().isDisabled()),
  'answer group: the page is told which answer, once, and no other can be pressed meanwhile',
);
await tab.evaluate('putBack()');
await ok(
  (await answers.nth(1).getAttribute('data-state')) === 'default' &&
    (await part('answer-group', '.ui-spinner').count()) === 0 &&
    (await answers.first().isEnabled()) &&
    (await answers.nth(2).isDisabled()),
  'answer group: the page puts the answers back, one that was off stays off',
);

/* the value is in the page only while it is shown: nowhere in its markup before, after, or while it is copied. The clipboard is the
   page's own here too */
await tab.evaluate(
  "Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (text) => { window.kept = text; } } })",
);
const row = part('masked-value');
const inPage = () => tab.evaluate(`document.documentElement.outerHTML.includes('key-4711')`);
await row.locator('[data-show]').click();
await ok(
  (await said()) === 'show' && (await row.getAttribute('data-state')) === 'waiting',
  'masked value: a press asks the page, and waits',
);
await tab.evaluate(`give('key-4711')`);
await ok(
  async () =>
    (await row.locator('.ui-masked-value__text').textContent()) === 'key-4711' &&
    (await row.locator('.ui-masked-value__left').textContent()) === '2초 남음' &&
    (await row.locator('[data-show]').innerText()).endsWith('가리기'),
  'masked value: it is shown with the seconds left',
);
await tab.clock.setFixedTime('2027-01-01T12:00:02');
await ok(
  async () => (await row.getAttribute('data-state')) === 'masked' && !(await inPage()),
  'masked value: after its seconds it is out of the page',
);
await row.locator('[data-copy]').click();
await tab.evaluate(
  `window.seen = false; new MutationObserver(() => { seen ||= document.documentElement.outerHTML.includes('key-4711'); }).observe(document, { subtree: true, childList: true, attributes: true, characterData: true }); give('key-4711')`,
);
await ok(
  async () =>
    (await said()) === 'copy' &&
    (await row.locator('[role="status"]').textContent()) === '복사했습니다' &&
    (await tab.evaluate('kept')) === 'key-4711' &&
    (await row.getAttribute('data-state')) === 'masked' &&
    !(await tab.evaluate('seen')),
  'masked value: copied, it was never in the page',
);
await row.locator('[data-show]').click();
await tab.evaluate(`refuse(new Error('no'))`);
await ok(
  async () => (await row.locator('.ui-masked-value__text').textContent()) === '가져오지 못했습니다',
  'masked value: a refusal is said in words',
);
await row.locator('[data-show]').click();
await tab.evaluate('give(null)');
await ok(
  async () => (await row.getAttribute('data-state')) === 'masked',
  'masked value: given nothing, it stays masked',
);
await said();

const secret = part('password-field', 'input');
await part('password-field', '.ui-password-field__toggle').click();
await ok(
  async () => (await secret.getAttribute('type')) === 'text',
  'password field: the eye shows what was typed',
);
const digit = part('password-strength', '[data-rule="digit"]');
await ok((await digit.getAttribute('data-met')) === 'true', 'password strength: a digit is there');
await secret.fill('plan');
await ok(
  async () => (await digit.getAttribute('data-met')) === 'false',
  'password strength: it follows the field it is for',
);

await part('otp-input', 'input').first().focus();
await tab.keyboard.type('123456');
await ok(
  async () =>
    (await tab.evaluate(
      `[...document.querySelectorAll('#otp-input input')].map((box) => box.value).join('')`,
    )) === '123456',
  'one-time code: typing goes from box to box',
);

await part('remember-me', '.ui-checkbox').click();
await ok(
  async () => (await part('remember-me', '.ui-remember-me__note').innerText()) === '한 달 동안',
  "remember me: the note under it is the page's own",
);

await part('terms-consent', '.ui-checkbox').first().click();
await ok(
  async () =>
    (await part('terms-consent').getAttribute('data-ok')) === 'true' &&
    (await part('terms-consent', 'input:not(:checked)').count()) === 0,
  'terms: 전체 동의 ticks every row',
);

const prompt = part('biometric-prompt');
const state = async () =>
  `${await prompt.getAttribute('data-state')}: ${await part('biometric-prompt', '.ui-biometric-prompt__text').textContent()}`;
await tab.evaluate("document.querySelector('#biometric-prompt dialog').showModal()");
await part('biometric-prompt', '.ui-biometric-prompt__sensor').click();
await tab.waitForTimeout(1000);
await ok(
  (await state()) === 'scanning: 확인하는 중',
  'biometric prompt: a press on the sensor waits for the page, and claims nothing by itself',
);
await tab.evaluate("read('success')");
await ok((await state()) === 'success: 확인했습니다', 'biometric prompt: it shows what was read');
await tab.evaluate("document.querySelector('#biometric-prompt dialog').close()");
await ok(
  async () => (await prompt.getAttribute('data-state')) === 'waiting',
  'biometric prompt: closed, it waits again',
);
/* a part with nothing but its element, or with less than the page may give: put on the page, looked at, then wired */
const put = async (html: string, wiring: string) => {
  await tab.evaluate(`(() => {
    document.querySelector('#put')?.remove();
    document.body.insertAdjacentHTML('beforeend', ${JSON.stringify(`<section class="ui-page" id="put">${html}</section>`)});
    const el = document.querySelector('#put').firstElementChild;
    ${wiring}
  })()`);
  return tab.locator('#put > *');
};
const text = (selector: string) => tab.locator(`#put ${selector}`).first().textContent();

for (const [name, wire, title, first, shown] of [
  ['inline-calendar', 'wireInlineCalendar', '.ui-inline-calendar__title', '2027년 1월', 42],
  ['month-view', 'wireMonthView', '.ui-month-view__title', '2027년 1월', 42],
  ['week-strip', 'wireWeekStrip', '[data-date] span', '27', 7],
  ['month-picker', 'wireMonthPicker', 'b', '2027', 12],
] as const) {
  const empty = await put(`<div class="ui-${name}"></div>`, `${wire}(el)`);
  await ok(
    async () =>
      (await empty.locator('[data-date], [data-month]').count()) === shown &&
      (await text(title)) === first &&
      (await empty.locator('[data-today], [data-month][data-now]').count()) === 1,
    `${name}: an empty element is drawn when it is wired, at today`,
  );
  const kept = name === 'month-picker' ? '[data-month="2026-05"]' : '[data-date="2026-12-08"]';
  await put(
    markup(name),
    `el.querySelector('${kept}').focus();
    el.firstElementChild.dataset.old = '';
    ${wire}(el);
    el.dataset.drawn = String(!el.querySelector('[data-old]'));`,
  );
  await ok(
    async () =>
      (await tab.locator('#put > [data-drawn="true"]').count()) === 1 &&
      (await holds(`#put ${kept}`)()),
    `${name}: drawn when it is wired, the day that had the focus has it still`,
  );
}

await put(
  '<div class="ui-month-view" data-month="2027-01"></div>',
  `wireMonthView(el, { days: { '2027-01-05': { late: '<i>2</i>', due: '<i>3</i>' } } })`,
);
await ok(
  async () =>
    (await tab.locator('#put i').count()) === 0 &&
    (await text('[data-date="2027-01-05"] [data-kind="late"]'))!.endsWith('<i>2</i>') &&
    (await text('[data-date="2027-01-05"] [data-kind="due"]'))!.endsWith('<i>3</i>'),
  'month view: what the page gives as a count is shown as text, never as markup',
);

/* a page left open past midnight */
const open = `<div>${['inline-calendar', 'month-view', 'week-strip', 'month-picker'].map((name) => `<div class="ui-${name}"></div>`).join('')}</div>`;
await tab.clock.setFixedTime('2027-01-31T23:59:00');
await put(
  open,
  'const [grid, view, strip, months] = el.children; wireInlineCalendar(grid); wireMonthView(view); wireWeekStrip(strip); wireMonthPicker(months);',
);
await tab.clock.setFixedTime('2027-02-01T00:01:00');
const late = (name: string, selector: string) => tab.locator(`#put .ui-${name}${selector}`);
await late('month-view', ' [data-now]').click();
await ok(
  async () => (await late('month-view', '').getAttribute('data-value')) === '2027-02-01',
  'month view: past midnight 오늘 is the new day',
);
await late('inline-calendar', ' [data-step="1"]').click();
await ok(
  async () =>
    (await late('inline-calendar', ' [data-today]').getAttribute('data-date')) === '2027-02-01',
  'inline calendar: past midnight the new day is the marked one',
);
await late('week-strip', ' [data-step="7"]').click();
await late('week-strip', ' [data-step="-7"]').click();
await ok(
  async () =>
    (await late('week-strip', ' [data-today]').getAttribute('data-date')) === '2027-02-01',
  'week strip: past midnight the new day is the marked one',
);
await late('month-picker', ' [data-step="1"]').click();
await late('month-picker', ' [data-step="-1"]').click();
await ok(
  async () => (await late('month-picker', ' [data-now]').getAttribute('data-month')) === '2027-02',
  'month picker: past the last midnight of a month the new one is marked',
);

/* the comment box with no names and nobody to send to, in a dialog */
const alone = await put(
  `<dialog>${markup('comment-box')}</dialog>`,
  "wireCommentBox(el.querySelector('.ui-comment-box')); el.showModal();",
);
const words = alone.locator('textarea');
await words.fill('');
await words.pressSequentially('@김');
await ok(
  (await alone.locator('.ui-opt, .ui-comment-box__none').count()) === 0,
  'comment box without names: an @ opens nothing and says nothing',
);
await words.press('Escape');
await ok(
  async () => !(await alone.isVisible()),
  'comment box without names: after an @ Escape closes the dialog around it',
);
await alone.evaluate((el: any) => el.showModal());
await words.press('Control+Enter');
await alone.locator('.ui-comment-box__answers > .ui-button').click();
await ok(
  (await words.inputValue()) === '@김',
  'comment box without onSend: nothing is sent, and the text stays',
);
await put(
  markup('comment-box'),
  "wireCommentBox(el, { names: [{ name: '김설계' }] }); el.querySelector('textarea').value = '';",
);
await tab.locator('#put textarea').pressSequentially('@김');
await ok(
  async () => (await text('.ui-opt')) === '김김설계',
  'comment box: a name without a note is shown by itself',
);

/* a result that comes when its dialog is closed, or was opened again */
const twice = await put(
  LIVE['biometric-prompt']!(markup('biometric-prompt')),
  'window.reads = []; wireBiometricPrompt(el, { onScan: (set) => reads.push(set) }); el.showModal();',
);
const now = async () =>
  `${await twice.getAttribute('data-state')}: ${await text('.ui-biometric-prompt__text')}`;
const waiting = await now();
const sensor = twice.locator('.ui-biometric-prompt__sensor');
await sensor.click();
await tab.evaluate("document.querySelector('#put > dialog').close()");
await ok(
  async () => (await twice.getAttribute('data-state')) === 'waiting',
  'biometric prompt: closed while it reads, it waits again',
);
await tab.evaluate("reads[0]('success'); document.querySelector('#put > dialog').showModal()");
await ok(
  (await now()) === waiting,
  'biometric prompt: a result that comes after it closed is not shown at the next opening',
);
await sensor.click();
await tab.evaluate("reads[0]('failed')");
await ok(
  (await now()) === 'scanning: 확인하는 중',
  'biometric prompt: the result of an earlier reading does not end this one',
);
await tab.evaluate("reads[1]('success')");
await ok((await now()) === 'success: 확인했습니다', 'biometric prompt: its own result does');

await ok(!errors.length, `no error in the page: ${errors}`);

await browser.close();
process.exit(end() ? 0 : 1);
