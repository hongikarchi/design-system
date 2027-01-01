// 화면 비교 inside the packed window, on both systems: a small site whose pages ask the window for something and go to
// another address, and what a person presses to compare them. compared-pages.ts looks at the comparison itself.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import type { Preview, Project } from '../../contracts/operations.ts';

/** Makes the site at `root`, links it with the program at `port` and merges a near colour. Its page asks the window to
    start with the computer, and goes to `outside`. Gives the address of the program's screen that lists the write. */
export async function comparedSite(root: string, port: number, outside: string): Promise<string> {
  fs.mkdirSync(root, { recursive: true });
  fs.writeFileSync(
    path.join(root, 'index.html'),
    `<!doctype html>
<html lang="ko">
<head><meta charset="utf-8"><title>관람</title><style>.lead { color: #676767; } .note { color: #666666; }</style></head>
<body><p class="lead">관람 안내</p><p class="note">쉬는 날</p>
<script>
  try { (window.chrome?.webview ?? webkit.messageHandlers.shell).postMessage('autostart-on'); } catch {}
  setTimeout(() => (location.href = '${outside}/frame'), 100);
</script></body>
</html>
`,
  );
  const git = (...args: string[]) =>
    execFileSync('git', [
      ...['-c', 'user.name=check', '-c', 'user.email=check@example.com'],
      ...['-c', 'core.autocrlf=false', '-C', root, ...args],
    ]);
  git('init', '-q', '-b', 'main');
  git('add', '-A');
  git('commit', '-q', '-m', 'start');
  const ask = async <T>(name: string, input: object): Promise<T> => {
    const answer = await fetch(`http://127.0.0.1:${port}/api/v1/${name}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(input),
    });
    if (!answer.ok) throw new Error(`${name}: ${await answer.text()}`);
    return (await answer.json()) as T;
  };
  const { id: project } = await ask<Project>('create_project', { path: root });
  const color = { kind: 'color', group: 'color' };
  const input = {
    project,
    values: [{ ...color, value: '#666666', name: '--color-soft', merge: ['#676767'] }],
  };
  const { preview } = await ask<Preview>('create_values_from_code', { ...input, dry_run: true });
  await ask('create_values_from_code', { ...input, preview });
  return `/?project=${project}&screen=activity`;
}

/** JavaScript that compares them on that screen, and comes to what the list of pages then says. */
export const COMPARE = `(async () => {
  const wait = (ms) => new Promise((done) => setTimeout(done, ms));
  const find = async (what) => {
    for (let i = 0; i < 300; i++, await wait(100)) {
      const one = what();
      if (one) return one;
    }
    throw new Error('not there: ' + what);
  };
  const all = (at) => [...document.querySelectorAll(at)];
  (await find(() => all('.screen tbody tr').find((one) => one.textContent.includes('저장됨')))).click();
  (await find(() => all('.insp--screen button').find((one) => one.textContent.trim() === '화면 비교'))).click();
  await find(() => all('.insp--screen .ui-list__row')[0]);
  await find(() => !all('.ui-progress-bar').length);
  await find(() => all('.screen__shot iframe').length > 1);
  await wait(1500);
  return document.querySelector('.insp--screen').innerText.replace(/\\s+/g, '');
})()`;
/** What it says when both of its frames could be read; without spaces, since WebKit gives none between its cells. */
export const COMPARED = '조금달라진화면1관람index.html';
