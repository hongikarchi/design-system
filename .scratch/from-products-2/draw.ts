// Draws the second half of issue #749 as it is built: each part at 390 and 1180, in the default look and in `neobrutalism`.
//
// node .scratch/from-products-2/draw.ts [name ...]        writes out/<name>.png (under a minute for all)
import fs from 'node:fs';
import path from 'node:path';
import { bundled } from '../../scripts/check/bundled.ts';
import { launch, ROOT } from '../../scripts/check/edge.ts';
import { settled } from '../../scripts/check/wait.ts';

const HERE = import.meta.dirname;
const OUT = path.join(HERE, 'out');
const LOOKS = [
  ['', '기본 모습'],
  ['neobrutalism', '네오 브루탈리즘'],
] as const;
/** The name, the height, the title, and what is pressed for a second picture. */
const SCENES: [string, number, string, string?][] = [
  ['dates', 640, '3. 날짜 칸에서 달력 열기', '.ui-date-field__open'],
  ['ends', 620, '6. 긴 목록의 끝: 불러오는 중, 다시 시도, 끝'],
  ['folded', 460, '7. 접힌 줄에 지금 값 보이기'],
  ['month', 460, '8. 달을 앞뒤로 넘기는 줄'],
  ['photo', 640, '9. 사진을 크게 본 채로 넘기기'],
  ['chart', 640, '10. 차트를 표로 바꿔 보기'],
];

const files = await bundled(`import './.scratch/from-products-2/scenes.tsx';`);
const asked = process.argv.slice(2);
fs.mkdirSync(OUT, { recursive: true });
const browser = await launch();
try {
  const open = async (options: Parameters<typeof browser.newPage>[0]) => {
    const page = await browser.newPage(options);
    page.on('pageerror', (e) => console.log('page error: ' + e.message));
    await page.route('http://page.test/**', (route) => {
      const { pathname } = new URL(route.request().url());
      const font = path.join(ROOT, 'public', pathname);
      if (pathname.startsWith('/fonts/') && fs.existsSync(font))
        return route.fulfill({ path: font });
      return route.fulfill({
        contentType: 'text/html',
        body: '<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><div id="app"></div>',
      });
    });
    await page.goto('http://page.test/');
    return page;
  };
  const sizes = await Promise.all(
    [
      { width: 390, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
      { width: 1180, deviceScaleFactor: 1 },
    ].map(async ({ width, ...how }) => {
      const page = await open({ viewport: { width, height: 600 }, ...how });
      await page.addStyleTag({ content: files('.css') });
      await page.addScriptTag({ content: files('.js') });
      return { width, page };
    }),
  );
  const board = await open({ viewport: { width: 1640, height: 600 }, deviceScaleFactor: 1 });
  for (const [name, height, title, press] of SCENES) {
    if (asked.length && !asked.includes(name)) continue;
    let bands = '';
    for (const [look, called] of LOOKS) {
      const shots = await Promise.all(
        sizes.map(async ({ width, page }) => {
          await page.setViewportSize({ width, height });
          await page.mouse.move(0, 0); // off what was pressed last
          await page.evaluate(([n, l]) => (window as any).show(n, l), [name, look] as const);
          await page.evaluate(() => document.fonts.ready.then(() => true));
          const shoot = async () => {
            await settled(page);
            const png = (await page.screenshot()).toString('base64');
            return `<img style="width:${width}px" src="data:image/png;base64,${png}">`;
          };
          const first = await shoot();
          if (!press) return [first];
          await page.locator(press).first().click();
          return [first, await shoot()];
        }),
      );
      bands += `<h2>${called}</h2>`;
      for (const i of press ? [0, 1] : [0])
        bands += `<section>${shots.map((s) => s[i]).join('')}</section>`;
    }
    await board.setContent(`<!doctype html><html lang="ko"><meta charset="utf-8"><style>
      body{margin:0;padding:24px;font:15px/1.5 'Malgun Gothic',sans-serif;color:#111;background:#e4e4e8}
      h1{margin:0;font-size:24px} h2{margin:20px 0 8px;font-size:16px;color:#555}
      section{display:flex;gap:16px;align-items:flex-start;margin-bottom:12px} img{display:block;border:1px solid #bbb}
    </style><h1>${title}</h1>${bands}`);
    await board.evaluate(() => Promise.all([...document.images].map((e) => e.decode())));
    await board.screenshot({ path: path.join(OUT, `${name}.png`), fullPage: true });
    console.log(`${name}.png`);
  }
} finally {
  await browser.close();
}
