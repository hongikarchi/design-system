// Draws the candidates of issue #749, now beside after, in the default look and in `neobrutalism`.
//
// node .scratch/from-products/draw.ts [name ...]        writes out/<nn>-<name>.png (about 40 s for all)
import fs from 'node:fs';
import path from 'node:path';
import type { Page } from 'playwright';
import { bundled } from '../../scripts/check/bundled.ts';
import { launch, ROOT } from '../../scripts/check/edge.ts';
import { settled } from '../../scripts/check/wait.ts';

const HERE = import.meta.dirname;
const OUT = path.join(HERE, 'out');
const LOOKS = [
  ['', '기본 모습'],
  ['neobrutalism', '네오 브루탈리즘'],
] as const;

interface Candidate {
  name: string;
  title: string;
  /** What is seen on the two sides. */
  now: string;
  after: string;
  high: number;
  /** Drawn in a wide window too. */
  wide?: boolean;
}
const CANDIDATES: Candidate[] = [
  {
    name: 'layer',
    high: 560,
    wide: true,
    title: '휴대폰에서는 아래에서, PC에서는 가운데에 뜨는 창',
    now: 'PC에서도 아래에 붙고 창 너비만큼 늘어납니다.',
    after: 'PC에서는 가운데 창으로 뜹니다. 휴대폰은 그대로입니다.',
  },
  {
    name: 'sheet',
    high: 560,
    title: '아래에서 올라오는 창의 제목 간격과 버튼',
    now: '제목이 첫 칸에 붙어 있고 버튼이 작게 모여 있습니다.',
    after: '제목이 떨어져 있고 버튼이 너비를 나눠 가져 누르기 쉽습니다.',
  },
  {
    name: 'dates',
    high: 700,
    title: '날짜 칸에서 달력 열기',
    now: '숫자로만 넣습니다.',
    after: '숫자로 넣거나, 칸 끝의 달력 버튼을 눌러 고릅니다.',
  },
  {
    name: 'edges',
    high: 470,
    title: '글자가 시작하는 자리 맞추기',
    now: '버튼과 목록의 글자가 제목보다 안쪽에서 시작합니다.',
    after: '모두 제목과 같은 자리에서 시작합니다. (빨간 점선은 설명용)',
  },
  {
    name: 'title',
    high: 350,
    title: '휴대폰 맨 위의 화면 이름 크게',
    now: '화면 이름이 본문만 한 크기입니다.',
    after: '화면 이름이 가장 크게 보입니다.',
  },
  {
    name: 'ends',
    high: 580,
    title: '긴 목록의 끝',
    now: '작은 상자 안에서만 이어지고, 실패했을 때의 모습이 없습니다.',
    after: '화면에서 그대로 이어지고, 실패하면 다시 시도할 수 있습니다.',
  },
  {
    name: 'folded',
    high: 370,
    title: '접힌 줄에 지금 값 보이기',
    now: '펼쳐야 무엇으로 정해졌는지 압니다.',
    after: '펼치지 않아도 값이 보이고, 누르면 바꿉니다.',
  },
  {
    name: 'month',
    high: 410,
    title: '달을 앞뒤로 넘기는 줄',
    now: '달을 바꾸는 부품이 열두 달을 모두 펼칩니다.',
    after: '한 줄에서 앞뒤로 넘깁니다.',
  },
  {
    name: 'photo',
    high: 640,
    title: '사진을 크게 본 채로 넘기기',
    now: '한 장을 보고 닫은 뒤 다음 사진을 다시 엽니다.',
    after: '화살표나 손가락으로 넘기고, 몇 번째인지 보입니다.',
  },
  {
    name: 'chart',
    high: 640,
    title: '차트를 표로 바꿔 보기',
    now: '차트만 있습니다.',
    after: '누르면 같은 숫자를 표로 봅니다.',
  },
];

const files = await bundled(`import './.scratch/from-products/scenes.tsx';`);
const asked = process.argv.slice(2);
fs.mkdirSync(OUT, { recursive: true });
const browser = await launch();
try {
  const open = async (options: Parameters<typeof browser.newPage>[0]): Promise<Page> => {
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
  const fill = async (page: Page) => {
    await page.addStyleTag({ content: files('.css') });
    await page.addScriptTag({ content: files('.js') });
    return page;
  };
  const phone = await fill(
    await open({
      viewport: { width: 390, height: 600 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
    }),
  );
  const pc = await fill(
    await open({ viewport: { width: 1100, height: 620 }, deviceScaleFactor: 1.5 }),
  );
  const board = await open({ viewport: { width: 900, height: 600 }, deviceScaleFactor: 2 });

  for (const [i, c] of CANDIDATES.entries()) {
    if (asked.length && !asked.includes(c.name)) continue;
    const shoot = async (page: Page, look: string, after: boolean, wide: boolean) => {
      await page.evaluate(([name, look, p]) => (window as any).show(name, look, p), [
        c.name,
        look,
        { after, wide },
      ] as const);
      await page.evaluate(() => document.fonts.ready.then(() => true));
      await settled(page);
      return `data:image/png;base64,${(await page.screenshot()).toString('base64')}`;
    };
    await phone.setViewportSize({ width: 390, height: c.high });
    let bands = '';
    for (const [look, name] of LOOKS) {
      let sides = '';
      for (const after of [false, true]) {
        const shots = c.wide
          ? `<small>PC</small><img src="${await shoot(pc, look, after, true)}"><small>휴대폰</small><img class="narrow" src="${await shoot(phone, look, after, false)}">`
          : `<img src="${await shoot(phone, look, after, false)}">`;
        sides += `<figure><figcaption><b>${after ? '바뀐 모습' : '지금'}</b>${after ? c.after : c.now}</figcaption>${shots}</figure>`;
      }
      bands += `<h2>${name}</h2><section>${sides}</section>`;
    }
    await board.setContent(`<!doctype html><html lang="ko"><meta charset="utf-8"><link rel="stylesheet" href="/fonts/fonts.css"><style>
      body{margin:0;padding:32px;font:15px/1.5 Pretendard,'Malgun Gothic',sans-serif;color:#111;background:#f0f0f2;word-break:keep-all}
      h1{margin:0;font-size:24px} h2{margin:28px 0 10px;font-size:16px;color:#555}
      section{display:grid;grid-template-columns:390px 390px;justify-content:space-between}
      figure{margin:0;display:flex;flex-direction:column;gap:8px} figcaption{min-height:52px} figcaption b{display:block;font-size:18px}
      img{display:block;width:390px;border:1px solid #bbb;border-radius:10px;box-sizing:border-box} img.narrow{width:230px} small{color:#555}
    </style><h1>${i + 1}. ${c.title}</h1>${bands}`);
    await board.evaluate(async () => {
      await Promise.all([...document.images].map((e) => e.decode()));
      await document.fonts.ready;
    });
    const file = `${String(i + 1).padStart(2, '0')}-${c.name}.png`;
    await board.screenshot({ path: path.join(OUT, file), fullPage: true });
    console.log(file);
  }
} finally {
  await browser.close();
}
