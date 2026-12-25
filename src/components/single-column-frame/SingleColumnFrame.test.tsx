import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { matchRegistry } from '../../lib/catalog/markup';
import { SingleColumnFrame, type SingleColumnFrameProps } from './SingleColumnFrame';
import loginCss from '../../lib/ui/topics/login.css?raw';

// Every value file, whatever files the project keeps its values in.
const values = Object.values(
  import.meta.glob<string>('../../tokens/**/*.css', {
    query: '?raw',
    import: 'default',
    eager: true,
  }),
).join('\n');

test('the root matches the registry for the defaults and every single-prop variant', () => {
  // data-static: the registry draws the frame as a still specimen at a fifth of its size to fit a catalogue cell; the
  // component is the live frame that fills the window.
  expect(
    matchRegistry('single-column-frame', (p) => <SingleColumnFrame {...p}>단</SingleColumnFrame>, {
      ignoreData: ['static'],
    }),
  ).toEqual([]);
});

test('the heading comes first and the foot last, each only when given', () => {
  expect(
    renderToStaticMarkup(
      <SingleColumnFrame heading="로그인" foot="처음이면 가입하기">
        칸
      </SingleColumnFrame>,
    ),
  ).toBe(
    '<div class="ui-single-column-frame" data-form="pc"><main class="ui-single-column-frame__column"><h1 class="ui-single-column-frame__heading">로그인</h1>칸<p class="ui-single-column-frame__foot">처음이면 가입하기</p></main></div>',
  );
  expect(
    renderToStaticMarkup(
      <SingleColumnFrame form="phone" heading="" foot={false}>
        칸
      </SingleColumnFrame>,
    ),
  ).toBe(
    '<div class="ui-single-column-frame" data-form="phone"><main class="ui-single-column-frame__column">칸</main></div>',
  );
});

test('a banner stands over the column and a kicker between the logo and the heading, each only when given', () => {
  expect(
    renderToStaticMarkup(
      <SingleColumnFrame banner="연결 없음" logo="표시" kicker="프로젝트 초대" heading="도서관">
        칸
      </SingleColumnFrame>,
    ),
  ).toBe(
    '<div class="ui-single-column-frame" data-form="pc"><div class="ui-single-column-frame__banner">연결 없음</div><main class="ui-single-column-frame__column"><div class="ui-single-column-frame__logo">표시</div><p class="ui-single-column-frame__kicker">프로젝트 초대</p><h1 class="ui-single-column-frame__heading">도서관</h1>칸</main></div>',
  );
  expect(
    renderToStaticMarkup(
      <SingleColumnFrame banner={false} kicker="">
        칸
      </SingleColumnFrame>,
    ),
  ).not.toMatch(/__banner|__kicker/);
});

test('who is signed in stands at the end of the logo’s row with the button; without them the logo stands alone', () => {
  const account =
    '<div class="ui-single-column-frame__account"><span class="ui-single-column-frame__name">김설계</span><button>로그아웃</button></div>';
  const column = (props: SingleColumnFrameProps) =>
    renderToStaticMarkup(<SingleColumnFrame {...props}>칸</SingleColumnFrame>)
      .replace(/^.*?<main [^>]*>/, '')
      .replace('칸</main></div>', '');
  const signedIn = { account: '김설계', accountAction: <button>로그아웃</button> };
  expect(column({ logo: '표시', ...signedIn })).toBe(
    `<div class="ui-single-column-frame__top"><div class="ui-single-column-frame__logo">표시</div>${account}</div>`,
  );
  expect(column(signedIn)).toBe(`<div class="ui-single-column-frame__top">${account}</div>`);
  expect(column({ logo: '표시', account: '', accountAction: false })).toBe(
    '<div class="ui-single-column-frame__logo">표시</div>',
  );
});

// A media query cannot read a role, so login.css writes --screen-pc-from in rem; this holds the two together.
test('the auto form switches at --screen-pc-from', () => {
  const role = /--screen-pc-from:\s*var\((--raw-[\w-]+)\)/.exec(values)?.[1];
  const px = new RegExp(`${role}:\\s*(\\d+)px`).exec(values)?.[1];
  expect(px).toBeDefined();
  const queries = [...loginCss.matchAll(/@media \(width (?:<|>=) ([\d.]+)rem\)/g)].map((m) =>
    Number(m[1]),
  );
  expect(queries).toHaveLength(1);
  for (const rem of queries) expect(rem * 16).toBe(Number(px));
});
