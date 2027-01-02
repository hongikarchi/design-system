// The file upload in a form, as the React component and as the same markup in a plain page, wired by UI.init (#474).
//   What is shown is what the form sends: chosen, dropped, dropped in the place of another, several, and none after the
//     cross, the form's reset or on going back to the page. Without `multiple`, one. In a plain page also one chosen
//     before the script was there (#480)
//   After the cross the focus is on the file input. In React with `files` from outside also where the page takes the file
//     away a moment later, but not once a person has gone on to something else (#480)
//   A dropped file is told as a chosen one is: one `change` from the file input, in React one onFiles
//   While a file is shown, the input is seen by nobody and out of the Tab order, and a press on the box opens nothing
//   A folder in a drop is left out: with one a form cannot be sent
//   With `folder` (plain: webkitdirectory) all files of a chosen folder are sent, and a drop is the page's own (#824)
//   React with `files` from outside: those that are real files are sent, one the page did not take is not
//   React: a reset that empties the box is told by onRemove; without `name` the file stays, as the page holds it. A box
//     drawn anew leaves its input alone
//   In a browser that makes no DataTransfer (Safari before 14.1, played here) a chosen file is sent, and nothing breaks
//   node scripts/check/file-upload.ts
import path from 'node:path';
import { ROOT, call, launch } from './edge.ts';
import { bundled } from './bundled.ts';
import { checks, until } from './wait.ts';

const app = `
import { useState } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import './src/tokens/tokens.css';
import { FileUpload } from './src/components/file-upload/FileUpload';
import { UI } from './src/lib/ui/ui';
import './src/lib/ui/topics';

const file = (name) => new File([name], name);
window.UI = UI;
window.told = []; // what was told since it was last emptied: a change by its input's name, onFiles by its files
document.addEventListener('change', (e) => told.push('change ' + e.target.name));
const onFiles = (files) => told.push('onFiles ' + files.map((f) => f.name));
const onRemove = () => told.push('onRemove');
/* a file by this name plays a folder: no script can put a real one in a drop */
DataTransferItem.prototype.webkitGetAsEntry = function () { return { isDirectory: this.getAsFile().name === '폴더' }; };
const Transfer = DataTransfer;
window.old = () => { window.DataTransfer = function () { throw new TypeError('Illegal constructor'); }; };
window.puts = 0; // how often files were put in an input
const { set } = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'files');
Object.defineProperty(HTMLInputElement.prototype, 'files', { set(files) { puts += 1; set.call(this, files); } });
function Given({ first, keep }) {
  const [files, setFiles] = useState(first);
  return <FileUpload name="files" files={files} onFiles={(got) => { onFiles(got); if (keep) setFiles(got); }}
    onRemove={() => setTimeout(() => setFiles([]), 50)} />;
}
function Saved() {
  const [times, setTimes] = useState(0);
  window.again = () => flushSync(() => setTimes((n) => n + 1));
  return <form id="saved" onSubmit={(e) => { e.preventDefault(); e.currentTarget.reset(); setTimes(times + 1); }}>
    <FileUpload name="files" onFiles={onFiles} /><button id="save">저장 {times}</button></form>;
}
const plain = window.plain = (more, disabled = 'false') => UI.items.get('file-upload').render({ state: 'default', disabled })
  .replace(' multiple', ' name="files"' + more);
window.show = (way) => {
  const host = document.querySelector('#app');
  if (way === 'plain') {
    host.innerHTML = '<form id="many">' + plain(' multiple') + '</form><form id="one">' + plain('') + '</form><form id="off">'
      + plain(' multiple', 'true') + '</form><form id="folder">' + plain(' multiple webkitdirectory') + '</form>';
    return UI.init(host);
  }
  const root = createRoot(host);
  flushSync(() => root.render(<>
    <form id="many"><FileUpload name="files" onFiles={onFiles} onRemove={onRemove} /></form>
    <form id="kept" action={() => told.push('action')}><FileUpload onFiles={onFiles} onRemove={onRemove} /><button id="send">보내기</button></form>
    <form id="one"><FileUpload name="files" multiple={false} onFiles={onFiles} /></form>
    <form id="off"><FileUpload name="files" disabled onFiles={onFiles} /></form>
    <form id="folder"><FileUpload name="files" folder onFiles={onFiles} onDrop={(e) => told.push('own ' + e.dataTransfer.files[0].name)} /></form>
    <form id="given"><Given first={[file('받은 도면.pdf')]} keep /></form>
    <form id="record"><Given first={[{ name: '올린 도면.pdf', size: '2.4MB' }]} keep /></form>
    <form id="refused"><Given first={[]} /></form>
    <form id="firm"><Firm /></form>
    <Saved />
  </>));
};
/* a page that does not take the cross, and takes the file away later by itself */
function Firm() {
  const [files, setFiles] = useState([file('정한 도면.pdf')]);
  window.takeAway = () => flushSync(() => setFiles([]));
  return <FileUpload files={files} />;
}
window.sent = (form) => new FormData(document.querySelector(form)).getAll('files').map((f) => f.name).filter(Boolean);
window.drop = (form, names) => {
  const dataTransfer = new Transfer();
  if (names) names.forEach((name) => dataTransfer.items.add(file(name)));
  else dataTransfer.setData('text/plain', '글');
  const at = document.querySelector(form + ' .ui-file-upload').lastElementChild;
  for (const type of ['dragover', 'drop']) at.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer }));
};
`;

const code = await bundled(app);

const { ok, end } = checks();
const browser = await launch();
for (const way of ['plain', 'React']) {
  const page = await browser.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  let choosers = 0;
  page.on('filechooser', () => (choosers += 1));
  await page.setContent(
    `<!doctype html><style>${code('.css')}</style><button id="start">시작</button><div id="app"></div>`,
  );
  await page.addScriptTag({ content: code('.js') });
  await page.evaluate(call('(way) => show(way)', way));

  const box = (form: string) => page.locator(`${form} .ui-file-upload`);
  const cross = (form: string) => box(form).locator('button');
  const choose = (form: string, ...names: string[]) =>
    box(form)
      .locator('input')
      .setInputFiles(
        names.map((name) => ({ name, mimeType: 'application/pdf', buffer: Buffer.from(name) })),
        { timeout: 2000 },
      )
      .catch((e: Error) => console.log(`     ${e.message.split('\n')[0]}`));
  const focused = (what: string) => () =>
    page.evaluate(`document.activeElement.matches('${what}')`);
  const drop = (form: string, ...names: string[]) =>
    page.evaluate(call('([form, names]) => drop(form, names)', [form, names]));
  /** What is shown, what the form sends and what was told since the last look: the file's name in the box, or none. */
  const holds = async (
    form: string,
    shown: string,
    files: string[],
    told: number,
    what: string,
  ): Promise<void> => {
    let seen = '';
    const wanted = JSON.stringify([shown, files, told]);
    const good = await until(async () => {
      const [name = ''] = await box(form).locator('.ui-file-upload__file > span').allInnerTexts();
      const [sent, all] = await page.evaluate<[string[], string[]]>(
        call('(form) => [sent(form), told]', form),
      );
      const changes = all.filter((one) => one.startsWith('change'));
      const calls = all.filter((one) => one.startsWith('onFiles'));
      seen = JSON.stringify([name, sent, changes, calls]);
      return (
        name === shown &&
        String(sent) === String(files) &&
        changes.length === told &&
        (way === 'plain' || calls.length === told)
      );
    }, 1500);
    await page.evaluate('told.length = 0');
    await ok(good, `${way}: ${what}${good ? '' : `: ${seen}, not ${wanted}`}`);
  };

  await box('#many').click();
  await ok(() => choosers === 1, `${way}: a press on the empty box opens the file chooser`);
  await choose('#many', '가.pdf');
  await holds('#many', '가.pdf', ['가.pdf'], 1, 'a chosen file is sent');
  await page.locator('#start').focus();
  await page.keyboard.press('Tab');
  await ok(
    focused('#many button'),
    `${way}: with a file shown, Tab goes to the cross, not to the input`,
  );
  await ok(
    async () =>
      (await box('#many').locator('input').count()) === 1 &&
      !(await box('#many').locator('input').isVisible()),
    `${way}: with a file shown, the input is there and seen by nobody`,
  );
  await box('#many').click({ position: { x: 40, y: 40 } });
  await page.waitForTimeout(200);
  await ok(choosers === 1, `${way}: a press on the filled box opens nothing`);
  await drop('#many', '나.pdf');
  await holds('#many', '나.pdf', ['나.pdf'], 1, 'a file dropped in the place of another is sent');
  await page.evaluate(`drop('#many')`);
  await holds('#many', '나.pdf', ['나.pdf'], 0, 'a dropped text changes nothing');
  await ok(
    async () => (await box('#many').getAttribute('data-state')) === 'filled',
    `${way}: after it the box is still the filled one`,
  );
  await cross('#many').click();
  await holds('#many', '', [], 0, 'after the cross none is sent');
  await ok(focused('#many input'), `${way}: and the focus is on the file input (#480)`);
  await choose('#many', '나.pdf');
  await holds('#many', '나.pdf', ['나.pdf'], 1, 'the same file can be chosen again');
  await cross('#many').click();
  await drop('#many', '다.pdf');
  await holds('#many', '다.pdf', ['다.pdf'], 1, 'a dropped file is sent');
  await drop('#many', '라.pdf', '마.pdf');
  await holds('#many', '라.pdf 외 1개', ['라.pdf', '마.pdf'], 1, 'several dropped are all sent');
  await drop('#many', '폴더');
  await holds(
    '#many',
    '라.pdf 외 1개',
    ['라.pdf', '마.pdf'],
    0,
    'a dropped folder changes nothing',
  );
  await page.evaluate(`{
    const form = document.querySelector('#many');
    form.addEventListener('reset', (e) => e.preventDefault(), { once: true });
    form.reset();
  }`);
  await page.waitForTimeout(100);
  await holds('#many', '라.pdf 외 1개', ['라.pdf', '마.pdf'], 0, 'a reset that is held back');
  await page.evaluate(`document.querySelector('#many').reset()`);
  if (way === 'React')
    await ok(
      () => page.evaluate(`told.join() === 'onRemove'`),
      'React: a reset that takes the files away is told, once',
    );
  await holds('#many', '', [], 0, 'after a reset none is shown and none is sent');
  await page.evaluate(`document.querySelector('#many').reset()`);
  await page.waitForTimeout(100);
  await ok(await page.evaluate(`!told.length`), `${way}: a reset of an empty box tells nothing`);
  await drop('#many', '폴더', '하.pdf');
  await holds('#many', '하.pdf', ['하.pdf'], 1, 'of a folder and a file dropped, the file');
  await drop('#one', '바.pdf', '사.pdf');
  await holds('#one', '바.pdf', ['바.pdf'], 1, 'several dropped where one is allowed: the first');
  await drop('#off', '아.pdf');
  await holds('#off', '', [], 0, 'turned off, a drop is refused');

  await drop('#folder', '폴더');
  await ok(
    async () => (await box('#folder').getAttribute('data-state')) === 'default',
    `${way}: a drop on a box for folders is not drawn as dragged over any more`,
  );
  if (way === 'React')
    await ok(
      () => page.evaluate(`told.join() === 'own 폴더'`),
      'React: it is the page that hears it',
    );
  await holds('#folder', '', [], 0, 'and nothing else is taken of it');
  await box('#folder').locator('input').setInputFiles(path.join(ROOT, 'src/components/date-field'));
  await ok(
    () => page.evaluate(`sent('#folder').sort().join() === 'DateField.test.tsx,DateField.tsx'`),
    `${way}: all files of a chosen folder are sent (#824)`,
  );
  await page.evaluate('told.length = 0');

  if (way === 'React') {
    await choose('#kept', '카.pdf');
    await holds('#kept', '카.pdf', [], 1, 'without a name, a file for the page to send');
    await page.locator('#send').click();
    await ok(() => page.evaluate(`told.includes('action')`), 'React: its form is sent');
    await page.waitForTimeout(200); // React resets the form after it
    await ok(await page.evaluate(`!told.includes('onRemove')`), 'React: nothing is told of it');
    await holds('#kept', '카.pdf', [], 0, 'and the file the page holds is still shown');
    await choose('#saved', '파.pdf');
    await page.evaluate('puts = 0, again(), again()');
    await ok(await page.evaluate('puts === 0'), 'React: drawn anew, the input is left alone');
    await holds('#saved', '파.pdf', ['파.pdf'], 1, 'and holds the file');
    await cross('#saved').click();
    await holds('#given', '받은 도면.pdf', ['받은 도면.pdf'], 0, 'a real file given is sent');
    await choose('#saved', '타.pdf');
    await holds('#saved', '타.pdf', ['타.pdf'], 1, 'a file in a form that is drawn anew');
    await page.locator('#save').click();
    await page.waitForTimeout(100);
    await holds('#saved', '', [], 0, 'reset and drawn anew at once: none');
    await page.evaluate(`document.querySelector('#given').reset()`);
    await page.waitForTimeout(100);
    await holds('#given', '받은 도면.pdf', ['받은 도면.pdf'], 0, 'and is after a reset');
    await cross('#given').click();
    await holds('#given', '', [], 0, 'taken away by the page a moment after the cross: none');
    await ok(focused('#given input'), 'React: and the focus is on the input that is back');
    await holds('#record', '올린 도면.pdf', [], 0, 'a record that is no file is not sent');
    await drop('#record', '자.pdf');
    await holds('#record', '자.pdf', ['자.pdf'], 1, 'a file in its place is');
    await choose('#refused', '차.pdf');
    await holds('#refused', '', [], 1, 'a chosen file the page did not take is not sent');
    await cross('#firm').click();
    await holds('#firm', '정한 도면.pdf', [], 0, 'a cross the page did not take: still shown');
    await page.locator('#start').focus();
    await page.evaluate('takeAway()');
    await holds('#firm', '', [], 0, 'taken away by the page later: none');
    await ok(await focused('#start')(), 'React: and the focus stays where the person went (#480)');
  }

  await page.evaluate('old()');
  await cross('#many').click();
  await choose('#many', '거.pdf', '너.pdf');
  await holds('#many', '거.pdf 외 1개', ['거.pdf', '너.pdf'], 1, 'an old browser: chosen files');
  await drop('#many', '더.pdf');
  await holds('#many', '더.pdf', ['더.pdf'], 1, 'an old browser: a dropped file');
  await cross('#one').click();
  await drop('#one', '러.pdf', '머.pdf');
  await holds('#one', '', [], 0, 'an old browser: several where one is allowed, as it was');
  await ok(
    async () => (await box('#one').getAttribute('data-state')) === 'default',
    `${way}: after it the box is not drawn as dragged over`,
  );

  if (way === 'plain') {
    await page.evaluate(
      `document.querySelector('#app').innerHTML = '<form id="late">' + plain(' multiple') + '</form>'`,
    );
    await choose('#late', '버.pdf');
    await page.evaluate("UI.init(document.querySelector('#app'))");
    await holds(
      '#late',
      '버.pdf',
      ['버.pdf'],
      1,
      'chosen before the script was there: shown (#480)',
    );
    await cross('#late').click();
    await holds('#late', '', [], 0, 'and taken away by the cross: none');
    /* a page of its own, with the part in it from the start: only that one the browser fills again, and only with a
       file on the disk */
    const form = await page.evaluate<string>(`'<form id="many">' + plain(' multiple') + '</form>'`);
    const script = code('.js').replaceAll('</script', '<\\/script');
    await page.route('**/*', (route) =>
      route.fulfill({
        contentType: 'text/html; charset=utf-8',
        headers: { 'cache-control': 'no-store' },
        body: `<!doctype html>${form}<script>${script}</script><script>UI.init(document)</script>`,
      }),
    );
    await page.goto('http://form.test/');
    await box('#many').locator('input').setInputFiles(path.join(ROOT, 'package.json'));
    await holds('#many', 'package.json', ['package.json'], 1, 'chosen before leaving the page');
    await page.goto('http://form.test/next');
    await page.goBack();
    await page.waitForTimeout(300);
    await holds('#many', '', [], 0, 'gone back to the page: none is shown and none is sent');
  }
  await ok(!errors.length, `${way}: no error in the page: ${errors}`);
  await page.close();
}

await browser.close();
process.exit(end() ? 0 : 1);
