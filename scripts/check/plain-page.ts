// A page without React that has a look of its own takes one part (#428, #429; docs/ui.md, "Taking one part").
//   Its own elements stay as they are, to the last computed style and pixel, under the values, parts.css and every topic's
//     stylesheet: at rest, under a finger and with reduced motion. With ui.css they would not: that one is for whole pages
//   A select and a dialog in a .ui-page look there as they do under ui.css, each with its topic's stylesheet alone
//   Both are used by press and by keys with the files of their behaviour alone: wireSelect and wireLayers, no UI, no React
//   So are the parts of behaviours/, each by the one thing its file is for
//   A coupon field, a mobile menu and the search parts on a page with the registry keep what that page wrote itself
//   The slider follows the reset of its form too
//   node scripts/check/plain-page.ts
import fs from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';
import type { BrowserContextOptions } from 'playwright';
import { ROOT, call, launch } from './edge.ts';
import { checks, settled, until } from './wait.ts';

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

/* the two parts, as the system's own data has their markup: the first specimen, or the first that holds these words */
type Shown = { id: string; variants: { html: string }[] }[];
/* markup.json first: it is written again with every change of a part, the Figma data only at times (#749) */
const DATA = ['src/lib/catalog/markup.json', 'public/figma/components.json'].flatMap(
  (file): Shown => JSON.parse(read(file)).components,
);
const markup = (id: string, having = ''): string =>
  DATA.find((c) => c.id === id)!.variants.find((v) => v.html.includes(having))!.html;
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
  'checkout/product-card': ['wireProductCard'],
  'checkout/option-picker': ['wireOptionPicker'],
  'checkout/add-to-cart': ['wireAddToCart'],
  'checkout/cart-item': ['wireCartItem'],
  'checkout/price-summary': [
    'wirePriceSummary',
    `{ bill: (goods, coupon) => {
        const off = coupon ? 1000 : 0;
        return { goods, ship: 2500, off, total: goods + 2500 - off };
      } }`,
  ],
  'checkout/coupon-field': [
    'wireCouponField',
    "{ check: (code) => code === 'WELCOME10', hint: '<i>메일</i>에 있는 코드', applied: '천 원을 뺐습니다' }",
  ],
  'checkout/checkout-steps': ['wireCheckoutSteps'],
  'checkout/order-confirmation': ['wireOrderConfirmation', '{ say: (text) => said.push(text) }'],
  'code/diff-view': ['wireDiffView'],
  'code/git-graph': ['wireGitGraph'],
  'indicators/active-indicator': ['wireActiveIndicator'],
  'layout/split-view': ['wireSplitView'],
  'list-views/carousel': ['wireCarousel'],
  'list-views/tree-view': ['wireTreeView'],
  'list-views/grouped-list': ['wireGroupedList'],
  'list-views/checklist': ['wireChecklist'],
  'list-views/consent-list': ['wireConsentList'],
  'list-views/dependency-map': ['wireDependencyMap'],
  'loading/button-loading': ['wireButtonLoading', '{ onPress: (set) => works.push(set) }'],
  'loading/top-loading-bar': ['wireTopLoadingBar'],
  'onboarding/walkthrough': [
    'wireWalkthrough',
    "{ onDone: (again) => { said.push('끝'); window.again = again; } }",
  ],
  'onboarding/product-tour': [
    'wireProductTour',
    `{ steps: ['하나', '둘', '셋'].map((title) => ({ title, text: title + '째 말' })),
      onEnd: () => said.push('끝') }`,
  ],
  'onboarding/setup-checklist': ['wireSetupChecklist', "{ onDone: () => said.push('끝') }"],
  'onboarding/permission-priming': [
    'wirePermissionPriming',
    '{ ask: () => new Promise((give) => (window.allow = give)) }',
  ],
  'onboarding/personalization': ['wirePersonalization'],
  'onboarding/template-picker': ['wireTemplatePicker', '{ onCreate: (name) => said.push(name) }'],
  'onboarding/hotspot': ['wireHotspot', "{ onSeen: () => said.push('봄') }"],
  'rating/star-rating': ['wireStarRating'],
  'rating/rating-distribution': ['wireRatingDistribution'],
  'rating/thumbs-rating': ['wireThumbsRating'],
  'rating/like-button': ['wireLikeButton'],
  'rating/emoji-reactions': ['wireEmojiReactions'],
  'rating/nps-scale': ['wireNpsScale'],
  'rating/review-card': ['wireReviewCard'],
  'rating/rating-prompt': ['wireRatingPrompt'],
  'share/copy-link': ['wireCopyLink'],
  'share/share-sheet': ['wireShareSheet', "{ link: 'https://example.com/sheet' }"],
  'share/invite-field': ['wireInviteField', "{ onInvite: (mails) => said.push(mails.join(' ')) }"],
  'share/access-level': ['wireAccessLevel'],
  'share/embed-code': [
    'wireEmbedCode',
    "{ code: (width) => '&lt;iframe ' + width + '&gt;', say: (text) => said.push(text) }",
  ],
  'share/collaborator-avatars': ['wireCollaboratorAvatars'],
  'web-nav/mega-menu': ['wireMegaMenu'],
  'web-nav/utility-nav': ['wireUtilityNav'],
  'web-nav/language-switcher': ['wireLanguageSwitcher'],
  'web-nav/mobile-menu': ['wireMobileMenu'],
  'search/search-bar': ['wireSearchBar'],
  'search/autocomplete': [
    'wireAutocomplete',
    "{ find: (q) => people.filter((p) => p.name.includes(q)), none: '그런 사람이 없습니다' }",
  ],
  'search/recent-searches': ['wireRecentSearches'],
  'search/filter-chips': ['wireFilterChips'],
  'search/sort-control': ['wireSortControl'],
  'search/command-palette': [
    'wireCommandPalette',
    `{ find: (q) => ['열기', '닫기'].filter((label) => label.includes(q))
          .map((label) => ({ group: '<b>창</b>', label, glyph: 'plus', keys: '', said: '창 ' + label })),
      onRun: (row) => said.push(row.dataset.said, !row.isConnected && !document.querySelector('dialog[open]') ? '닫힌 뒤' : '닫히기 전') }`,
  ],
  'search/search-scope': ['wireSearchScope'],
  'search/search-row': ['wireSearchRow'],
  'navigation/sticky-header': ['wireStickyHeader'],
  'navigation/app-frame': ['wireAppFrame'],
  'navigation/pagination': ['wirePagination'],
  'navigation/infinite-scroll': ['wireInfiniteScroll'],
  'form/check-all': ['wireCheckAll'],
  'form/char-count': ['wireCharCount'],
  'content/comment-fold': ['wireCommentFold'],
  'feedback/tooltips': ['wireTooltips'],
  'feedback/coach-tour': ['wireCoachTour'],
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
  'product-tour': '.demo-onboarding-screen',
  'nps-scale': '.ui-nps-scale__row',
  'mobile-menu': '.demo-web-nav-phone',
  'check-all': '.ui-consent-list',
  'char-count': '.ui-text-area',
  'comment-fold': '.ui-comment-item',
  tooltips: '.ui-collaborator-avatars',
  'coach-tour': '.tour',
};
/* where the markup is another item's, or not its first specimen */
const SPECIMEN: Record<string, [id: string, having?: string]> = {
  'split-view': ['split-view', 'ui-split-view__divider'],
  'consent-list': ['consent-list', 'aria-disabled'],
  'check-all': ['consent-list'],
  'char-count': ['text-area'],
  'comment-fold': ['comment-item', 'ui-comment-item__more'],
  tooltips: ['collaborator-avatars'],
  'photo-viewer': ['photo-viewer', 'ui-photo-viewer__step'],
  'coach-tour': ['coach-mark'],
  'answer-group': ['answer-button'],
};
/* the parts inside it or on the same element that are wired on their own, each head comment says which */
const BESIDE: Record<string, string> = {
  'date-picker': "wireInlineCalendar(el.querySelector('.ui-inline-calendar'));",
  'date-range-picker': "wireInlineCalendar(el.querySelector('.ui-inline-calendar'));",
  'date-field': "wireInlineCalendar(el.querySelector('.ui-inline-calendar'));",
  'cart-item': "wireNumberStepper(el.querySelector('.ui-number-stepper'));",
  'consent-list': 'wireCheckAll(el);',
  'nps-scale': 'wireRadios(el);',
  'rating-prompt': "wireStarRating(el.querySelector('.ui-star-rating'));",
  'access-level': 'wireMenu(el);',
  'language-switcher': 'wireMenu(el);',
  'embed-code': "wireRadios(el.querySelector('[role=radiogroup]'));",
  /* after the list, as its head comment says */
  autocomplete: "queueMicrotask(() => wireSearchBar(el.querySelector('.ui-search-bar')));",
  'sort-control': 'wireMenu(el);',
  'search-row': "wireSearchBar(el.querySelector('.ui-search-bar'));",
  'search-scope':
    "wireMenu(el.querySelector('.ui-search-scope__menu')); wireSearchBar(el.querySelector('.ui-search-bar'));",
};
/* where the first specimen is a still one, or lacks what the part works with */
const asDialog = (html: string) =>
  html
    .replace(/^<div ([^>]*?)data-static role="dialog"/, '<dialog $1')
    .replace(/<\/div>\s*$/, '</dialog>');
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
  'biometric-prompt': asDialog,
  'share-sheet': asDialog,
  'command-palette': (html) =>
    `<button type="button" data-open="#palette">명령</button>${asDialog(html).replace('<dialog', '$& id="palette"')}`,
  'sticky-header': (html) =>
    `<div class="pane" style="height: 120px; overflow: auto">${html}<p style="height: 400px">긴 목록</p></div>`,
  'app-frame': (html) =>
    html
      .replace(/<nav/, '<a class="ui-app-frame__skip" href="#skipped">본문으로 건너뛰기</a>$&')
      .replace('class="ui-app-frame__screen"', '$& tabindex="-1"'),
  'infinite-scroll': (html) => html.replace('<div ', '<div style="height: 120px" '),
  'split-view': (html) => `<div style="width: 640px">${html}</div>`,
  /* the frame around what the tour points at is the page's own: its card hangs in it */
  'product-tour': (html) =>
    html.replace('<div ', '<div style="position: relative; height: 240px" '),
  'rating-prompt': (html) =>
    html.replace(
      '</p>',
      '<button type="button" class="ui-rating-prompt__close" aria-label="나중에">×</button></p>',
    ),
  'embed-code': (html) =>
    html.replace(
      '<button',
      '<span role="radiogroup"><button type="button" role="radio" data-value="full" aria-checked="false">가득</button></span><button',
    ),
  tooltips: (html) =>
    html.replace(/(.*)class="ui-tooltip"/s, '$1class="ui-tooltip" data-show="true"'),
  'coach-tour': () =>
    `<div class="tour"><button type="button" data-coach-start>둘러보기</button><ol hidden>
      <li data-target="#none"><b>없는 곳</b><span>건너뜁니다</span></li>
      <li data-target="#product-card"><b>상품</b><span>여기서 고릅니다</span></li>
      <li data-target="#coach-tour"><b>둘러보기</b><span>다시 볼 수 있습니다</span></li></ol></div>`,
};
/** A part's own HTML, ready to be wired. */
const specimen = (name: string): string => {
  const html = markup(...(SPECIMEN[name] ?? ([name] as const)));
  return LIVE[name]?.(html) ?? html;
};
const REST = Object.keys(HANDING)
  .map((file) => {
    const name = path.basename(file);
    return `<section class="ui-page" id="${name}" style="width: 320px">${specimen(name)}</section>`;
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
      import { wireMenu } from './src/lib/ui/menu';
      import { wireRadios } from './src/lib/ui/radios';
      import { wireSelect } from './src/lib/ui/select';
      import { setStep } from './src/lib/ui/behaviours/checkout/checkout-steps';
      document.querySelectorAll('.ui-select').forEach(wireSelect);
      wireLayers();
      const said = (window.said = []), works = (window.works = []), told = (window.told = []);
      for (const type of ['ui-save', 'ui-pick', 'ui-unavailable', 'ui-change', 'ui-coupon', 'ui-step', 'ui-rate',
        'ui-dismiss', 'ui-remove', 'ui-state', 'ui-filter', 'ui-sort', 'ui-scope', 'ui-page',
        'ui-complete', 'ui-sign'])
        document.addEventListener(type, ({ detail }) => told.push(type + ' ' +
          (detail instanceof Element ? detail.textContent.trim() : JSON.stringify(detail))));
      document.addEventListener('ui-more', ({ detail }) => Object.assign(window, { more: detail.done, none: detail.failed }));
      const people = [{ name: '김<i>가람', meta: '설계' }, { name: '이나래' }];
      ${Object.entries(HANDING)
        .map(([file, [wire, handed = '{}']]) => {
          const name = path.basename(file);
          return `
      import { ${wire} } from './src/lib/ui/behaviours/${file}';
      document.querySelectorAll('#${name} ${ROOT_OF[name] ?? `.ui-${name}`}').forEach((el) => {
        ${BESIDE[name] ?? ''} ${wire}(el, ${handed});
      });`;
        })
        .join('')}
      Object.assign(window, { setStep, wireRadios, ${Object.values(HANDING).map(([wire]) => wire)} });
      ${Object.entries(WIRED)
        .map(
          ([file, wire]) => `
      import { ${wire} } from './src/lib/ui/behaviours/${file}';
      document.querySelectorAll(':not(section, section *) > .ui-${path.basename(file)}').forEach(${wire});`,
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
const told = () => tab.evaluate<string>('told.splice(0).join(" / ")');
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
const opener = part('date-field', '.ui-date-field__open');
const written = () =>
  part('date-field', '.ui-date-field__box input').evaluateAll((all) =>
    (all as unknown as { value: string }[]).map((x) => x.value).join('.'),
  );
const typedDay = (await written()).replaceAll('.', '-');
await opener.click();
await ok(
  holds(`#date-field dialog[open] [data-date="${typedDay}"][aria-pressed="true"]`),
  'date field: its button opens the calendar, the focus on the day that was typed',
);
await tab.keyboard.press('Escape');
await ok(
  async () =>
    (await holds('#date-field .ui-date-field__open')()) &&
    (await part('date-field', 'dialog[open]').count()) === 0 &&
    (await written()).replaceAll('.', '-') === typedDay,
  'date field: Escape closes the calendar, the date stays and the focus is back on the button',
);
await opener.click();
await part('date-field', `[data-date="${typedDay.slice(0, 8)}21"]`).click();
await ok(
  async () =>
    (await written()) === typedDay.slice(0, 8).replaceAll('-', '.') + '21' &&
    (await part('date-field', 'dialog[open]').count()) === 0 &&
    (await holds('#date-field .ui-date-field__open')()),
  'date field: a day pressed there is written in the boxes, and the calendar closes',
);
await part('date-field', '[data-seg="y"]').fill('2027');
await part('date-field', '[data-seg="m"]').fill('01');
await part('date-field', '[data-seg="d"]').fill('15');
await opener.click();
await ok(
  holds('#date-field [data-date="2027-01-15"]'),
  'date field: a date typed later is the one the calendar opens on, also after today in its month',
);
await tab.keyboard.press('Escape');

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
await told();
/** The place it says, the photo it shows, its fit. */
const photo = () =>
  tab.evaluate<string>(`(() => {
    const el = document.querySelector('#photo-viewer .ui-photo-viewer');
    const shots = [...el.querySelector('.ui-photo-viewer__stage').children];
    return [el.querySelector('.ui-photo-viewer__place').textContent, shots.findIndex((x) => !x.hidden) + 1, el.dataset.fit].join(' ');
  })()`);
const started = await photo();
await part('photo-viewer', '.ui-photo-viewer__stage').press('ArrowLeft');
await ok(
  async () => (await photo()) === started && (await told()) === '',
  `photo viewer: at the actual size the arrow keys scroll the photo (${started})`,
);
await part('photo-viewer', '[data-fit-toggle]').click();
const turn = (k: number) => part('photo-viewer', `[data-step="${k}"]`);
for (let i = 0; i < 3; i++) await tab.keyboard.press('ArrowLeft');
await ok(
  async () =>
    (await photo()) === '1 / 3 1 contain' &&
    (await turn(-1).getAttribute('aria-disabled')) === 'true',
  `photo viewer: Left goes back to the first photo and no further (${await photo()})`,
);
await told();
await turn(1).click();
await turn(1).click();
await turn(1).click({ force: true }); // aria-disabled there, not disabled
await ok(
  async () =>
    (await photo()) === '3 / 3 3 contain' &&
    (await told()) === 'ui-step {"index":1} / ui-step {"index":2}' &&
    (await holds('#photo-viewer [data-step="1"]')()),
  `photo viewer: the button goes on to the last, the page is told, the focus stays on it (${await photo()})`,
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
  async () =>
    (await row.getAttribute('data-state')) === 'masked' &&
    (await row.locator('[role="status"]').textContent()) === '출입문 번호 값이 다시 가려졌습니다' &&
    !(await inPage()),
  'masked value: after its seconds it is out of the page, and that is said with its name',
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
const noTerms = await tab.evaluate(`(() => {
  const el = document.querySelector('#terms-consent .ui-terms-consent').cloneNode(true);
  el.querySelectorAll('.ui-terms-consent__row').forEach((row) => row.remove());
  wireTermsConsent(el);
  return [el.querySelector('[data-all]').checked, el.dataset.state].join();
})()`);
await ok(
  noTerms === 'false,empty',
  `terms: with no terms yet 전체 동의 is not ticked (${noTerms})`,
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
/** What the part said while this was done: the events a page listens to, each with its detail. */
const heard = async (press: () => Promise<unknown>) => {
  await told();
  await press();
  return told();
};
const attr = async (name: string, inside: string | undefined, key: string) =>
  part(name, inside).first().getAttribute(key);
const wordsOf = async (name: string, inside: string) => part(name, inside).first().textContent();
const seen = (name: string, inside: string) => part(name, inside).first().isVisible();

await ok(
  (await heard(() => part('product-card', '.ui-product-card__save').click())) === 'ui-save true' &&
    (await attr('product-card', undefined, 'data-saved')) === 'true',
  'product card: the heart saves it and tells the page',
);

const sizes = (value: string) => part('option-picker', `[role="radio"][data-value="${value}"]`);
await ok(
  (await heard(() => sizes('A1').click())) === 'ui-pick A1' &&
    (await sizes('A1').getAttribute('aria-checked')) === 'true',
  'option picker: a press picks one and tells the page',
);
await ok(
  (await heard(() => sizes('A0').click({ force: true }))) === 'ui-unavailable A0' &&
    (await attr('option-picker', undefined, 'data-value')) === 'A1',
  'option picker: one that is sold out is told, not picked',
);
await sizes('A1').press('ArrowRight');
await ok(
  holds('#option-picker [data-value="A3"]'),
  'option picker: Right goes past the sold-out one',
);

await part('add-to-cart', '.ui-add-to-cart__button').click();
await ok(
  holds('#add-to-cart [aria-label="하나 더 담기"]'),
  'add to cart: the button becomes a quantity, with the focus on its plus',
);
await ok(
  (await heard(() => part('add-to-cart', '[aria-label="하나 더 담기"]').click())) ===
    'ui-change 2' && (await part('add-to-cart', 'input').inputValue()) === '2',
  'add to cart: plus adds one and tells the page',
);
await part('add-to-cart', '[aria-label="하나 빼기"]').click();
await part('add-to-cart', '[aria-label="장바구니에서 빼기"]').click();
await ok(
  holds('#add-to-cart .ui-add-to-cart__button'),
  'add to cart: the last one taken away, the button is back with the focus',
);

await ok(
  (await heard(() => part('cart-item', '[aria-label="하나 늘리기"]').click())) ===
    'ui-change {"qty":2,"price":12000}' &&
    (await wordsOf('cart-item', '.ui-cart-item__price')) === '24,000원',
  'cart item: the quantity sets the price of the line',
);
await part('cart-item', '.ui-cart-item__remove').click();
await ok(
  holds('#cart-item .ui-cart-item__undo button'),
  'cart item: the cross leaves a way back, with the focus on it',
);
await part('cart-item', '.ui-cart-item__undo button').click();
await ok(
  async () => (await attr('cart-item', undefined, 'data-state')) === 'default',
  'cart item: 되돌리기 brings the line back',
);

const price = (selector: string, goods: number, discount: boolean) =>
  tab.evaluate(
    `document.querySelector('${selector} .ui-price-summary').dispatchEvent(new CustomEvent('ui-price', { detail: { goods: ${goods}, discount: ${discount} } }))`,
  );
const rows = (selector: string) => tab.locator(`${selector} dd`).allTextContents();
await price('#price-summary', 10000, true);
await ok(
  String(await rows('#price-summary')) === '10,000원,2,500원,-1,000원,11,500원',
  "price summary: the rows are written by the page's own rule",
);

const coupon = part('coupon-field', 'input');
const help = part('coupon-field', '.ui-help');
await ok(
  (await help.textContent()) === '<i>메일</i>에 있는 코드',
  "coupon field: from the start the page's own line is under it, not the sample's",
);
await coupon.fill('봄맞이');
await part('coupon-field', '.ui-coupon-field__row button').click();
await ok(
  (await help.textContent()) === '쓸 수 없는 코드입니다' &&
    (await coupon.getAttribute('aria-invalid')) === 'true',
  'coupon field: a wrong code is told under the field',
);
await coupon.fill('welcome10');
await ok(
  (await help.textContent()) === '<i>메일</i>에 있는 코드',
  "coupon field: typing goes back to the page's own line, shown as text",
);
await ok(
  (await heard(() => coupon.press('Enter'))) === 'ui-coupon true' &&
    (await help.textContent()) === '천 원을 뺐습니다',
  'coupon field: the right code is taken with Enter, and the page is told',
);
await ok(
  (await heard(() => part('coupon-field', '[aria-label="쿠폰 빼기"]').click())) ===
    'ui-coupon false' && (await coupon.inputValue()) === '',
  'coupon field: the cross takes it off again',
);

await tab.evaluate("setStep(document.querySelector('.ui-checkout-steps'), 'payment')");
await ok(
  (await heard(() => part('checkout-steps', '[data-step="shipping"] button').click())) ===
    'ui-step "shipping"' &&
    (await attr('checkout-steps', '[data-status="current"]', 'data-step')) === 'shipping' &&
    (await part('checkout-steps', '[data-step="payment"] button').isDisabled()),
  'checkout steps: a press on a finished step goes back to it and tells the page',
);

await tab.evaluate(
  "Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (text) => { window.copied = text; } } })",
);
await part('order-confirmation', 'button').click();
await tab.evaluate('delete navigator.clipboard');
await ok(
  (await said()) === '주문 번호를 복사했습니다' && (await tab.evaluate('copied')) === '2612-0412',
  "order confirmation: the number is copied, and said in the page's own way",
);

const file = part('diff-view', '.ui-diff-view__file').first();
await file.locator('.ui-diff-view__head').click();
await ok(
  async () =>
    (await file.locator('.ui-diff-view__head').getAttribute('aria-expanded')) === 'false' &&
    !(await file.locator('.ui-diff-view__lines').isVisible()),
  "diff view: a press on a file's head folds its lines",
);

await part('git-graph', '.ui-git-graph__row').first().press('ArrowDown');
await ok(holds('#git-graph [data-commit="b54cda2"]'), 'git graph: Down goes to the next commit');
await tab.keyboard.press('Enter');
await ok(
  async () => (await attr('git-graph', '[aria-current]', 'data-commit')) === 'b54cda2',
  'git graph: Enter picks it',
);

const under = (index: number) =>
  tab.evaluate<boolean>(`(() => {
    const tab = document.querySelectorAll('#active-indicator [role=tab]')[${index}];
    const at = document.querySelector('#active-indicator .ui-active-indicator__bar').style;
    return tab.getAttribute('aria-selected') === 'true' && at.getPropertyValue('--_x') === tab.offsetLeft + 'px'
      && at.getPropertyValue('--_w') === tab.offsetWidth + 'px';
  })()`);
await part('active-indicator', '[role=tab]').nth(1).click();
await ok(() => under(1), 'active indicator: the bar goes under the pressed tab');
await tab.keyboard.press('ArrowRight');
await ok(() => under(2), 'active indicator: Right takes it on');

const divider = part('split-view', '.ui-split-view__divider');
await divider.press('ArrowRight');
await ok(
  async () =>
    (await divider.getAttribute('aria-valuenow')) === '144' &&
    (await attr('split-view', undefined, 'style'))!.includes('--_width: 144px'),
  'split view: Right on the divider makes the narrow pane a step wider',
);

await part('carousel', '[data-step="1"]').click();
await ok(
  async () =>
    (await tab.evaluate(
      "[...document.querySelectorAll('#carousel .ui-carousel__dots i')].findIndex((dot) => dot.hasAttribute('data-on'))",
    )) === 1 && (await part('carousel', '[data-step="-1"]').isEnabled()),
  'carousel: the arrow turns one card, and the dots follow',
);

const branch = part('tree-view', '.ui-tree-view__row').first();
await part('tree-view', '[data-leaf]').first().click();
await ok(
  async () => (await attr('tree-view', '[data-leaf]', 'aria-current')) === 'true',
  'tree view: a press picks a leaf',
);
await branch.press('ArrowLeft');
await ok(
  async () =>
    (await branch.getAttribute('aria-expanded')) === 'false' &&
    !(await seen('tree-view', '[data-leaf]')),
  'tree view: Left closes a branch',
);

await part('grouped-list', '.ui-grouped-list__head').first().click();
await ok(
  async () => !(await seen('grouped-list', '.ui-grouped-list__rows')),
  'grouped list: a press on a heading closes its group',
);

await part('checklist', '.ui-checkbox').last().click();
await ok(
  async () =>
    (await wordsOf('checklist', '[data-count]')) === '3/3' &&
    (await seen('checklist', '.ui-checklist__done')),
  'checklist: the count follows the ticks, and all ticked says so',
);

const ticked = (name: string) => part(name, 'input:checked').count();
await part('consent-list', '.ui-checkbox').nth(1).click({ force: true });
await ok((await ticked('consent-list')) === 1, 'consent list: a required row stays ticked');
await part('consent-list', '.ui-checkbox').first().click();
await ok(
  async () => (await ticked('consent-list')) === 4,
  'consent list: 모두 허용 ticks every row',
);
await part('consent-list', '.ui-checkbox').first().click();
await ok(
  async () =>
    (await ticked('consent-list')) === 1 &&
    (await tab.evaluate("document.querySelector('#consent-list input').indeterminate")) === true,
  'consent list: taken back, the required row is still ticked',
);

await part('check-all', '.ui-checkbox').first().click();
await ok(async () => (await ticked('check-all')) === 4, 'check all: the first ticks the rest');
await part('check-all', '.ui-checkbox').last().click();
await ok(
  () => tab.evaluate("document.querySelector('#check-all input').indeterminate"),
  'check all: with one taken back it is neither',
);

await part('char-count', 'textarea').pressSequentially('안녕');
await ok(
  async () => (await wordsOf('char-count', '.ui-text-area__count')) === '2 / 60',
  'character count: it follows what is typed',
);

const save = part('button-loading');
await ok(
  (await heard(() => save.click())) === 'ui-state "loading"' &&
    (await save.getAttribute('aria-label')) === '저장 중',
  'button that loads: a press starts the wait and says so',
);
await save.click({ force: true });
await ok((await tab.evaluate('works.length')) === 1, 'button that loads: it takes no second press');
await tab.evaluate("works[0]('success')");
await ok(
  (await save.getAttribute('aria-label')) === '저장됨' &&
    (await save.getAttribute('aria-busy')) === null,
  'button that loads: the page says when it is done',
);
await tab.evaluate("works[0]('default')");
await save.click();
await tab.evaluate("works[0]('success')");
await ok(
  (await save.getAttribute('data-state')) === 'loading',
  'button that loads: the result of an earlier press does not end this wait',
);

const line = "document.querySelector('.ui-top-loading-bar')";
await tab.evaluate(`${line}.start()`);
await ok(
  async () => +(await attr('top-loading-bar', undefined, 'aria-valuenow'))! > 12,
  'top loading bar: started, it creeps on',
);
await tab.evaluate(`${line}.finish()`);
await ok(
  (await attr('top-loading-bar', undefined, 'aria-valuenow')) === '100' &&
    (await attr('top-loading-bar', undefined, 'data-state')) === 'done',
  'top loading bar: finished, it is full',
);

const next = part('walkthrough', '.ui-walkthrough__foot .ui-button');
await next.click();
await part('walkthrough').press('ArrowRight');
await ok(
  async () =>
    (await attr('walkthrough', undefined, 'data-page')) === '2' &&
    (await next.innerText()) === '시작',
  'walkthrough: the button and Right turn the page',
);
await next.click();
await ok(
  (await said()) === '끝' && (await seen('walkthrough', '.ui-walkthrough__done')),
  'walkthrough: at its end the page is told',
);
await tab.keyboard.press('Enter');
await tab.keyboard.press('Enter');
await ok(
  (await said()) === '',
  'walkthrough: pressed again at its end, the page is not told again',
);
await tab.evaluate('again()');
await ok(
  (await attr('walkthrough', undefined, 'data-page')) === '0' &&
    !(await seen('walkthrough', '.ui-walkthrough__done')),
  'walkthrough: the page may put it back at its first page',
);

await ok(
  async () => (await wordsOf('product-tour', '.ui-product-tour__text')) === '하나 하나째 말',
  "product tour: it starts with the page's own words",
);
await part('product-tour', '[data-next]').click();
await ok(
  (await attr('product-tour', '[data-tour-target]', 'data-tour-at')) === '1' &&
    (await wordsOf('product-tour', '.ui-product-tour__text')) === '둘 둘째 말',
  'product tour: 다음 moves the ring and the card',
);
await part('product-tour', '[data-skip]').click();
await ok(
  (await said()) === '끝' && !(await seen('product-tour', '.ui-product-tour')),
  'product tour: 건너뛰기 ends it, and the page is told',
);

await part('setup-checklist', '[data-step-state="current"] button').click();
await ok(
  (await wordsOf('setup-checklist', '[data-count]')) === '3/4' &&
    (await holds('#setup-checklist [data-step-state="current"] button')()),
  'setup checklist: a press does the step, and the focus goes to the next',
);
await tab.keyboard.press('Enter');
await ok(
  async () =>
    (await said()) === '끝' && (await attr('setup-checklist', undefined, 'data-state')) === 'done',
  'setup checklist: with the last step done the page is told',
);

await part('permission-priming', '.ui-button').first().click();
await ok(
  !(await seen('permission-priming', '.ui-permission-priming__said')) &&
    !(await seen('permission-priming', '.ui-permission-priming__system')),
  'permission priming: while the phone asks, nothing is said and no question is drawn',
);
await tab.evaluate('window.allow?.(true)');
await ok(
  async () => (await wordsOf('permission-priming', '.ui-permission-priming__said')) === '켰습니다',
  'permission priming: the answer is said',
);

await part('personalization', '.ui-chip').first().click();
await part('personalization', '.ui-personalization__q .ui-button').click();
await ok(
  (await wordsOf('personalization', '[data-count]')) === '1개 고름' &&
    (await wordsOf('personalization', '.ui-personalization__said')) === '1개 분야로 맞췄습니다',
  'personalization: a chip lets the button go on',
);

await part('template-picker', '[role=radio]').last().click();
await tab.keyboard.press('ArrowRight');
await part('template-picker', '.ui-template-picker__grid + .ui-button').click();
await ok(
  (await said()) === '빈 문서',
  'template picker: the arrows go round, and 만들기 hands the picked one to the page',
);

await part('hotspot', '.ui-hotspot__dot').click();
await ok(holds('#hotspot [data-got-it]'), 'hotspot: the dot opens its note, with the focus in it');
await tab.keyboard.press('Enter');
await ok(
  async () => (await said()) === '봄' && !(await seen('hotspot', '.ui-hotspot__dot')),
  'hotspot: 알겠어요 puts the dot away, and the page is told',
);

await ok(
  (await heard(() => part('star-rating', '[data-value="2"]').click())) === 'ui-rate 2' &&
    (await wordsOf('star-rating', '.ui-star-rating__word')) === '그저 그래요',
  'star rating: a press sets it and tells the page',
);
await tab.keyboard.press('ArrowRight');
await ok(
  async () =>
    (await attr('star-rating', undefined, 'data-value')) === '3' &&
    (await part('star-rating', '[data-on]').count()) === 3,
  'star rating: Right adds one',
);

const score = part('rating-distribution', '[data-n="4"]');
await score.click();
await ok(
  (await score.getAttribute('aria-pressed')) === 'true' &&
    (await attr('rating-distribution', undefined, 'data-filtered')) === '',
  'rating distribution: a press keeps one score',
);
await score.click();
await ok(
  (await attr('rating-distribution', undefined, 'data-filtered')) === null,
  'rating distribution: a second press lets go',
);

const up = part('thumbs-rating', '[data-k="up"]');
await part('thumbs-rating', '[data-k="down"]').click();
await ok(
  (await heard(() => up.click())) === 'ui-rate "up"' &&
    (await part('thumbs-rating', '[aria-pressed="true"]').count()) === 1,
  'thumbs: one of the two at most',
);
await ok((await heard(() => up.click())) === 'ui-rate "none"', 'thumbs: a second press lets go');

await part('like-button').click();
await ok(
  (await wordsOf('like-button', '.ui-like-button__count')) === ' 13개13',
  'like button: the count moves by one, seen and read out',
);

const faces = part('emoji-reactions', '.ui-emoji-reactions__chip:not([data-add])');
await faces.last().click();
await ok(
  (await faces.last().locator('.ui-emoji-reactions__count').textContent()) === ' 2개2',
  'emoji reactions: a press adds yours',
);
for (const [key, face] of [
  ['ArrowDown', 'smile'],
  ['ArrowUp', 'sparkle'],
] as const) {
  await part('emoji-reactions', '[data-add]').press(key);
  await ok(
    holds(`#emoji-reactions [data-g="${face}"]`),
    `emoji reactions: ${key} on the plus opens the faces at the ${key === 'ArrowUp' ? 'last' : 'first'} one`,
  );
  await tab.keyboard.press('Escape');
}
await part('emoji-reactions', '[data-add]').click();
await ok(holds('#emoji-reactions [data-g="smile"]'), 'emoji reactions: the plus opens more faces');
for (const [key, face] of [
  ['ArrowRight', 'meh'],
  ['ArrowLeft', 'smile'],
  ['ArrowLeft', 'sparkle'],
  ['ArrowRight', 'smile'],
] as const) {
  await tab.keyboard.press(key);
  await ok(
    holds(`#emoji-reactions [data-g="${face}"]`),
    `emoji reactions: ${key} goes along the faces, round the ends too (${face})`,
  );
}
await tab.keyboard.press('ArrowDown');
await tab.keyboard.press('Enter');
await ok(
  async () => (await faces.count()) === 4 && (await faces.last().getAttribute('data-g')) === 'meh',
  'emoji reactions: a face from there becomes a chip',
);
await faces.last().click();
await ok(async () => (await faces.count()) === 3, 'emoji reactions: a chip at zero leaves');

await part('nps-scale', '[role=radio]').last().click();
await ok(
  (await tab.locator('#nps-scale .ui-nps-scale__ends').getAttribute('data-picked')) === '권하는 쪽',
  'recommendation scale: a pick names its group',
);

await part('review-card', '.ui-review-card__more').click();
await part('review-card', '.ui-review-card__help').click();
await ok(
  (await wordsOf('review-card', '.ui-review-card__more')) === '접기' &&
    (await wordsOf('review-card', '.ui-review-card__count')) === ' 4개4',
  'review card: 더 보기 opens it, and 도움이 됨 counts you',
);

await ok(
  (await heard(() => part('rating-prompt', '.ui-rating-prompt__close').click())) ===
    'ui-dismiss null',
  'rating prompt: the cross tells the page',
);
await part('rating-prompt', '.ui-star-rating__star').last().click();
await ok(
  async () =>
    (await seen('rating-prompt', '.ui-rating-prompt__thanks')) &&
    !(await seen('rating-prompt', '.ui-star-rating')),
  'rating prompt: a star is thanked for',
);

await part('copy-link', 'button').click();
await ok(
  async () =>
    (await tab.evaluate('copied')) === 'https://example.com/s/a1b2' &&
    (await wordsOf('copy-link', '.ui-copy-link__label')) === '복사됨' &&
    (await toast('링크를 복사했습니다')),
  'copy link: the button copies the address and says so',
);

const sheet = part('share-sheet');
await tab.evaluate("document.querySelector('#share-sheet dialog').showModal()");
await part('share-sheet', '[data-target="download"]').press('ArrowRight');
await ok(
  holds('#share-sheet [data-target="link"]'),
  'share sheet: the arrows go round its targets',
);
await tab.keyboard.press('Enter');
await ok(
  async () =>
    !(await sheet.isVisible()) && (await tab.evaluate('copied')) === 'https://example.com/sheet',
  "share sheet: 링크 복사 copies the page's own address, and the sheet goes",
);

const invite = part('invite-field', 'input');
const send = part('invite-field', '.ui-invite-field__send');
await invite.pressSequentially('Kim@example.com,');
await ok(async () => (await send.innerText()) === '2명 초대', 'invite field: a comma makes a chip');
await invite.pressSequentially('kim ');
await ok(
  (await wordsOf('invite-field', '.ui-help')) === '메일 주소가 아닙니다',
  'invite field: what is no address stays, with the reason',
);
await invite.fill('');
await send.click();
await ok(
  (await said()) === 'lee@example.com kim@example.com' &&
    (await part('invite-field', '.ui-chip').count()) === 0,
  'invite field: the page gets the addresses',
);

await part('access-level', '.ui-access-level__button').click();
await part('access-level', '[data-value="edit"]').click();
await ok(
  (await wordsOf('access-level', '.ui-access-level__value')) === '편집' &&
    (await attr('access-level', undefined, 'data-level')) === 'edit',
  'access level: the button shows what the menu picked',
);

await part('embed-code', '[role=radio]').click();
await part('embed-code', '.ui-embed-code__copy').click();
await ok(
  async () =>
    (await tab.evaluate('copied')) === '<iframe full>' && (await said()) === '코드를 복사했습니다',
  "embed code: the page's code for that width is copied, and said in the page's own way",
);

await part('collaborator-avatars', '.ui-collaborator-avatars__more').click();
await ok(
  () => seen('collaborator-avatars', '.ui-collaborator-avatars__list'),
  'collaborators: +3 opens the list of the rest',
);
await tab.keyboard.press('Escape');
await ok(
  async () => !(await seen('collaborator-avatars', '.ui-collaborator-avatars__list')),
  'collaborators: Escape closes it',
);

await part('mega-menu', '.ui-mega-menu__trigger').press('Enter');
await ok(() => seen('mega-menu', '.ui-mega-menu__panel'), 'mega menu: Enter opens its panel');
await tab.keyboard.press('Escape');
await ok(
  async () =>
    !(await seen('mega-menu', '.ui-mega-menu__panel')) &&
    (await attr('mega-menu', undefined, 'data-state')) === 'closed',
  'mega menu: Escape closes it',
);
await part('mega-menu', '.ui-mega-menu__trigger').hover();
await ok(
  () => seen('mega-menu', '.ui-mega-menu__panel'),
  'mega menu: the pointer resting on it opens it too',
);

await part('language-switcher', '.ui-language-switcher__button').click();
await part('language-switcher', '[data-lang="en"]').click();
await ok(
  (await attr('language-switcher', '.ui-language-switcher__button', 'aria-label')) ===
    '언어 바꾸기, 지금 English' &&
    (await wordsOf('language-switcher', '.ui-language-switcher__button span')) === 'English',
  'language switcher: the button shows the language that was picked',
);

const burger = part('mobile-menu', 'button[aria-expanded]');
await burger.click();
await ok(holds('#mobile-menu .ui-mobile-menu a'), 'mobile menu: it opens with the focus in it');
await tab.keyboard.press('Escape');
await ok(
  async () =>
    !(await seen('mobile-menu', '.ui-mobile-menu')) &&
    (await holds('#mobile-menu button[aria-expanded="false"]')()),
  'mobile menu: Escape closes it, and the focus is back',
);

await part('comment-fold', '.ui-comment-item__more').click();
await ok(
  (await attr('comment-fold', '.ui-comment-item__text', 'data-open')) === 'true' &&
    (await wordsOf('comment-fold', '.ui-comment-item__more')) === '접기',
  'comment: 펼치기 opens the whole of it',
);

const tip = (index: number) =>
  tab.evaluate<string>(
    `getComputedStyle(document.querySelectorAll('#tooltips .ui-tooltip')[${index}]).opacity`,
  );
await part('tooltips', '.ui-avatar').first().focus();
await ok(
  async () => (await tip(0)) === '1' && (await part('tooltips', '[data-show]').count()) === 0,
  'tooltips: the focus opens one, and the one pinned open lets go',
);
await tab.keyboard.press('Escape');
await ok(async () => (await tip(0)) === '0', 'tooltips: Escape hides it');

const tour = part('coach-tour', '.ui-coach-tour');
await part('coach-tour', '[data-coach-start]').click();
await ok(
  (await wordsOf('coach-tour', '.ui-coach-mark__step')) === '1 / 2' &&
    (await wordsOf('coach-tour', '.ui-coach-mark__title')) === '상품',
  'coach tour: it starts at the first target there is',
);
await tab.keyboard.press('Enter');
await tab.keyboard.press('Enter');
await ok(
  async () => !(await tour.isVisible()) && (await holds('#coach-tour [data-coach-start]')()),
  'coach tour: at its end the focus is back on what started it',
);

const searching = part('search-bar', 'input');
const cross = part('search-bar', '.ui-search-bar__clear');
await searching.pressSequentially('면');
await ok(() => cross.isVisible(), 'search bar: the cross comes with the first letter');
await searching.press('Escape');
await ok(
  async () => (await searching.inputValue()) === '' && !(await cross.isVisible()),
  'search bar: Escape clears the field',
);
await searching.fill('면');
await cross.click();
await ok(
  async () => (await searching.inputValue()) === '' && (await holds('#search-bar input')()),
  'search bar: so does the cross, and the focus is back in the field',
);

const suggested = part('autocomplete', '[role=option]');
const naming = part('autocomplete', 'input');
await naming.click();
await ok(
  async () =>
    String(await suggested.allTextContents()) === '김<i>가람설계,이나래' &&
    (await suggested.first().isVisible()),
  "autocomplete: from the start the list holds the page's own rows, as text",
);
await told();
await naming.press('ArrowDown');
await naming.press('Enter');
await ok(
  async () => (await naming.inputValue()) === '김<i>가람' && !(await suggested.first().isVisible()),
  'autocomplete: an arrow and Enter put a row into the field and close the list',
);
await ok((await told()) === 'ui-pick "김<i>가람"', 'autocomplete: the page is told which');
await naming.fill('');
await naming.press('ArrowUp');
await ok(
  async () => (await part('autocomplete', '[aria-selected="true"]').textContent()) === '이나래',
  'autocomplete: with none chosen, the arrow up goes to the last',
);
await naming.fill('없');
await ok(
  async () => String(await suggested.allTextContents()) === '그런 사람이 없습니다',
  'autocomplete: nothing found, it says so in the words of the page',
);
await naming.press('Escape');
await ok(
  async () => !(await suggested.first().isVisible()) && (await naming.inputValue()) === '없',
  'autocomplete: Escape closes the list and leaves the word',
);
await naming.press('Escape');
await ok(async () => (await naming.inputValue()) === '', 'autocomplete: the next Escape clears it');
await naming.fill('이');
await ok(
  async () => (await part('autocomplete', 'mark').textContent()) === '이',
  'autocomplete: what was typed is marked in the row',
);
await searching.click();
await ok(
  async () => !(await suggested.first().isVisible()),
  'autocomplete: a press outside closes it',
);

const terms = part('recent-searches', '[data-term]');
await told();
await terms.nth(2).click();
await ok(
  async () =>
    String((await terms.allInnerTexts()).map((t) => t.trim())) === 'A-301,단면도,1층 평면',
  'recent searches: a used word goes to the top',
);
await ok((await told()) === 'ui-pick "A-301"', 'recent searches: the page is told which');
await part('recent-searches', '[data-remove]').first().click();
await ok(
  async () => (await terms.count()) === 2 && (await holds('#recent-searches li:first-child *')()),
  'recent searches: the cross takes one away, and the focus goes to the next',
);
await part('recent-searches', '.ui-recent-searches__clear').click();
await ok(
  () => part('recent-searches', '.ui-recent-searches__none').isVisible(),
  'recent searches: all gone, it says so',
);
await tab.getByRole('button', { name: '되돌리기' }).click();
await ok(async () => (await terms.count()) === 2, 'recent searches: and there is a way back');

await part('filter-chips', '[data-value="단면"]').click();
await part('filter-chips', '.ui-filter-chips__clear').click();
await ok(
  async () =>
    (await part('filter-chips', '[aria-pressed="true"]').count()) === 0 &&
    !(await part('filter-chips', '.ui-filter-chips__clear').isVisible()) &&
    (await holds('#filter-chips [data-value="평면"]')()),
  'filter chips: 지우기 takes all off and leaves the focus on the first',
);
await ok(
  (await told()) === 'ui-filter ["평면","단면"] / ui-filter []',
  'filter chips: the page is told which are on, each time',
);

await part('sort-control', '.ui-sort-control__button').click();
await part('sort-control', '[data-value="name"]').click();
await ok(
  async () =>
    (await part('sort-control', '.ui-sort-control__value').textContent()) === '이름순' &&
    (await told()).includes('ui-sort "name"'),
  'sort control: the picked order is on the button, and the page is told',
);

const command = part('command-palette', '[role=option]');
await tab.locator('[data-open="#palette"]').click();
await ok(
  async () =>
    (await command.first().isVisible()) &&
    String(await command.allTextContents()) === '열기,닫기' &&
    (await part('command-palette', '.ui-command-palette__group').innerText()) === '<b>창</b>',
  "command palette: from the start it holds the page's own commands, as text",
);
await said();
const asking = part('command-palette', 'input');
await asking.fill('닫');
await asking.press('Enter');
await ok(
  async () => !(await asking.isVisible()) && (await said()) === '창 닫기 / 닫힌 뒤',
  'command palette: Enter closes it, and then the page runs the command',
);
await tab.locator('[data-open="#palette"]').click();
await asking.fill('열');
await asking.press('Escape');
await ok(
  async () => !(await asking.isVisible()) && (await asking.inputValue()) === '',
  'command palette: Escape closes it, and the next opening starts empty',
);
await ok(
  (await said()) === '',
  'command palette: closed with Escape it runs nothing, not what ran before',
);

await told();
await part('search-scope', '.ui-search-scope__button').click();
await part('search-scope', '[data-value="사진"]').click();
await ok(
  async () =>
    (await part('search-scope', '.ui-search-scope__button').innerText()) === '사진' &&
    (await part('search-scope', 'input').getAttribute('placeholder')) === '사진에서 찾기' &&
    (await told()).includes('ui-scope "사진"'),
  'search scope: the picked place is on the button and in the field, and the page is told',
);

const filterRow = part('search-row');
const inRow = filterRow.locator('input');
await filterRow.locator('.ui-search-row__open').click();
await ok(
  async () =>
    (await inRow.isVisible()) &&
    (await holds('#search-row input')()) &&
    !(await filterRow.locator('.ui-chip').first().isVisible()),
  'search row: a press on the button gives the row to the field, with the focus in it',
);
await tab.keyboard.type('면');
await inRow.press('Escape');
await ok(
  async () => (await inRow.isVisible()) && (await inRow.inputValue()) === '',
  'search row: Escape clears the word first, and the field stays',
);
await inRow.press('Escape');
await ok(
  async () => !(await inRow.isVisible()) && (await holds('#search-row .ui-search-row__open')()),
  'search row: Escape in the empty field gives the row back, and the focus to the button',
);

await part('sticky-header').evaluate((el) => (el.parentElement!.scrollTop = 2));
await ok(
  async () => (await part('sticky-header').getAttribute('data-scrolled')) === 'true',
  'sticky header: it marks itself as soon as its pane is scrolled',
);

const address = tab.url();
await part('app-frame', '.ui-app-frame__skip').focus();
await tab.keyboard.press('Enter');
await ok(
  async () => (await holds('#app-frame .ui-app-frame__screen')()) && tab.url() === address,
  'app frame: the skip link goes to the screen, and the address stays',
);

await told();
await part('pagination', '[data-page="4"]').click();
await part('pagination', '[data-step="1"]').click();
await ok(
  async () =>
    (await part('pagination', '[aria-current="page"]').textContent()) === '5' &&
    (await holds('#pagination [data-step="-1"]')()),
  'pagination: at the last page the focus goes to the step that is left',
);
await ok((await told()) === 'ui-page 4 / ui-page 5', 'pagination: the page is told each time');

const feed = part('infinite-scroll');
const down = () => feed.evaluate((el) => ((el.scrollTop = 0), (el.scrollTop = el.scrollHeight)));
const feeding = (state: string) => async () => (await feed.getAttribute('data-state')) === state;
await down();
await ok(feeding('loading'), 'infinite scroll: at its end it asks the page for more');
await tab.evaluate('more(false)');
await ok(feeding('idle'), 'infinite scroll: with more to come it waits again');
await down();
await ok(feeding('loading'), 'infinite scroll: and asks again');
await tab.evaluate('window.more = null, none()');
await ok(feeding('failed'), 'infinite scroll: told that the rows did not come it says so');
await down();
await tab.waitForTimeout(200);
await ok(feeding('failed'), 'infinite scroll: and does not ask by itself');
await feed.locator('.ui-infinite-scroll__retry').click();
await ok(
  async () => (await feeding('loading')()) && (await tab.evaluate<boolean>('!!more')),
  'infinite scroll: its button asks again',
);
await tab.evaluate('more(true)');
await ok(feeding('end'), 'infinite scroll: with nothing left it says so');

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

/* the first and the last month that can be chosen (#836): the real month here is January 2027 */
{
  const limits = 'data-min="2026-11" data-max="2027-01"';
  const grid = await put(`<div class="ui-month-picker" ${limits}></div>`, 'wireMonthPicker(el)');
  const open = () => grid.locator('[data-month]:not(:disabled)').count();
  const next = grid.locator('[data-step="1"]');
  await ok(async () => (await open()) === 1 && (await next.getAttribute('aria-disabled')) === 'true', 'month picker: the months past the last one cannot be chosen, and no year after it'); // prettier-ignore
  await grid.locator('[data-step="-1"]').focus();
  await tab.keyboard.press('Enter');
  await tab.keyboard.press('Enter');
  await ok(async () => (await open()) === 2 && (await text('b')) === '2026' && (await holds('#put [data-step="-1"]')()), 'month picker: the arrow stops at the first year and keeps the focus'); // prettier-ignore
  const row = await put(`<div class="ui-month-picker" data-form="row" ${limits}></div>`, 'wireMonthPicker(el)'); // prettier-ignore
  for (let i = 0; i < 3; i++) await row.locator('[data-step="-1"]').click({ force: true });
  await ok(async () => (await text('b')) === '2026년 11월' && (await row.locator('[aria-disabled]').count()) === 1, 'month picker: as a row it stops at the first month'); // prettier-ignore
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

/* the sticky header, by what goes under it: the page, whatever its root and its body say of their overflow, or a pane */
const scrollBy = (what: string) =>
  tab.evaluate(
    `${what}; new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))`,
  );
const lined = async () =>
  (await tab.locator('#put .ui-sticky-header').getAttribute('data-scrolled')) === 'true';
const TALL = '<p style="height: 3000px">긴 글</p>';
const HEADER = markup('sticky-header');
const wireHeader = `wireStickyHeader(el.querySelector('.ui-sticky-header'))`;
for (const [how, css, box] of [
  ['the page', '', 'document.scrollingElement'],
  ['a page whose body is cut', 'body { overflow-x: hidden }', 'document.scrollingElement'],
  ['a page whose root has a bar', 'html { overflow-y: scroll }', 'document.scrollingElement'],
  [
    'a body that scrolls by itself',
    'html { overflow: hidden } body { height: 400px; overflow-y: auto }',
    'document.body',
  ],
  [
    'a pane',
    '#put > div { height: 200px; overflow-y: auto }',
    `document.querySelector('#put > div')`,
  ],
] as const) {
  await scrollBy('scrollTo(0, 0)');
  await put(
    `<div>${HEADER}${TALL}</div>`,
    `el.append(Object.assign(document.createElement('style'), { textContent: ${JSON.stringify(css)} })); ${wireHeader}`,
  );
  const seen = [await lined()];
  for (const to of [40, 0]) {
    await scrollBy(`${box}.scrollTop = ${to}`);
    seen.push(await lined());
  }
  await ok(
    String(seen) === 'false,true,false',
    `sticky header: ${how} scrolled under it gives it its line, and at the top takes it (${seen})`,
  );
}
await put(`<div><div style="overflow: hidden">${HEADER}</div>${TALL}</div>`, wireHeader);
await scrollBy('scrollTo(0, 40)');
await ok(
  async () => !(await lined()),
  'sticky header: in a box that goes with the page it has none',
);
await put(
  `<div>${HEADER}${TALL}</div>`,
  `const add = document.addEventListener;
  window.ears = [];
  document.addEventListener = (...of) => (ears.push(of[2].signal), add.apply(document, of));
  ${wireHeader};
  delete document.addEventListener;`,
);
await ok(lined, 'sticky header: wired on a page that is scrolled already it has its line at once');
await scrollBy(`document.querySelector('#put').remove(); scrollTo(0, 0)`);
await ok(
  await tab.evaluate<boolean>('ears.length === 1 && ears[0].aborted'),
  'sticky header: taken off the page it leaves nothing that listens',
);

/* the pages of a list change with what it is narrowed to */
const paged = () =>
  tab.evaluate<string>(`(() => {
    const el = document.querySelector('#put .ui-pagination');
    const shown = [...el.querySelectorAll('.ui-pagination__page')].filter((b) => b.offsetWidth);
    const now = el.querySelector('[aria-current]')?.textContent ?? el.querySelector('.ui-pagination__count').textContent;
    return [shown.length, now, ...[...el.querySelectorAll('[data-step]')].map((b) => b.disabled ? 'off' : 'on')].join();
  })()`);
const pages = await put(
  `<div>${markup('pagination')}</div>`,
  'wirePagination(el.firstElementChild)',
);
const narrow = (to: string) =>
  tab.evaluate(
    `void Object.assign(document.querySelector('#put .ui-pagination').dataset, { ${to} })`,
  );
const page4 = pages.locator('[data-page="4"]:is(button)');
await page4.click();
await told();
await narrow('total: 2');
await ok(
  async () => (await paged()) === '2,2,on,off' && (await holds('#put [aria-current="page"]')()),
  'pagination: of two pages it shows two, and is at the last with the focus',
);
await ok((await told()) === 'ui-page 2', 'pagination: and says the page it had to go to');
await narrow('total: 5');
await ok(async () => (await paged()) === '5,2,on,on', 'pagination: of five again it shows five');
await page4.click();
await told();
await narrow('page: 1, total: 2');
await ok(
  async () => (await paged()) === '2,1,off,on' && (await told()) === '',
  'pagination: the page the list was put at is the one it shows, and is not said back',
);
await put(
  `<div>${markup('pagination', 'ui-pagination__count')}</div>`,
  'wirePagination(el.firstElementChild)',
);
await narrow('total: 12');
await ok(
  async () => /^0,\d \/ 12,/.test(await paged()),
  'pagination: without numbers the count says the new total',
);
const count = pages.locator('.ui-pagination__count');
await put(
  `<div>${markup('pagination', 'ui-pagination__count').replace('data-total="5"', 'data-total="1204"').replace('/ 5', '/ 1,204')}</div>`,
  'wirePagination(el.firstElementChild)',
);
const whole = await count.textContent();
await narrow('total: 1180');
await ok(
  async () => /\/ 1,204$/.test(whole!) && /\/ 1,180$/.test((await count.textContent())!),
  `pagination: a total of thousands keeps its comma, as the page wrote it and when it changes (${whole})`,
);
await put(
  `<div>${markup('pagination')}</div>`,
  `wirePagination(el.firstElementChild);
  window.times = 0;
  el.addEventListener('ui-page', () => ++times < 50 && (el.firstElementChild.dataset.page = 4));`,
);
await narrow('page: 4');
await narrow('total: 2');
await ok(
  async () => (await paged()) === '2,2,on,off' && (await tab.evaluate('times')) === 1,
  'pagination: a page that writes its own number back is told once, not without end',
);
await told();
await pages.locator('[data-step="-1"]').focus();
await narrow('total: 1');
await ok(
  async () => (await paged()) === '1,1,off,off' && (await holds('#put [aria-current="page"]')()),
  'pagination: of one page neither step can be pressed, and the focus of one goes to the number',
);

/* a list that does not fill its pane has nothing to scroll: it asks by itself, and only while that brings rows */
const LINE = '<li class="ui-infinite-scroll__row"><span>도면</span></li>';
const FEED = markup('infinite-scroll', 'ui-infinite-scroll__status');
const PANE = 'height: 200px; max-height: none';
const pane = tab.locator('#put .ui-infinite-scroll');
const feeds = async (rows: number, answer: string, style = PANE, state = 'idle') =>
  put(
    `<div>${FEED.replace('<div ', `<div style="${style}" `)
      .replace('data-state="idle"', `data-state="${state}"`)
      .replace(/(<ul[^>]*>).*(<\/ul>)/s, `$1${LINE.repeat(rows)}$2`)}</div>`,
    `const feed = el.querySelector('.ui-infinite-scroll'), list = feed.querySelector('ul');
    window.asked = 0;
    window.row = () => list.insertAdjacentHTML('beforeend', ${JSON.stringify(LINE)});
    feed.addEventListener('ui-more', ({ detail: { done } }) => { asked++; ${answer} });
    wireInfiniteScroll(feed);
    feed.scrollIntoView();`,
  );
/** How often it asked, once it asks no more, and whether its rows are more than it shows. */
const asks = async () => {
  await tab.waitForTimeout(400);
  return tab.evaluate<string>(`(() => {
    const feed = document.querySelector('#put .ui-infinite-scroll');
    return [asked, feed.dataset.state, feed.scrollHeight > feed.clientHeight].join();
  })()`);
};
for (const [how, answer] of [
  ['at once', 'row(); done(false)'],
  ['later', 'setTimeout(() => (row(), done(false)), 20)'],
  ['after it said so', 'done(false); setTimeout(row, 20)'],
] as const) {
  await feeds(1, answer);
  const got = await asks();
  await ok(
    /^[4-6],idle,true$/.test(got),
    `infinite scroll: a list shorter than its pane, its rows coming ${how}, goes on until it is full (${got})`,
  );
}
await feeds(1, 'row(); done(asked === 2)');
await ok((await asks()) === '2,end,false', 'infinite scroll: and no further than the last row');
await feeds(1, 'done(false)');
await ok(
  (await asks()) === '1,idle,false',
  'infinite scroll: an answer without a row is not asked for again by itself',
);
/* what the page draws in the list while it reads is no row that came: a server that failed was asked at every frame */
const DRAWN = 'row(); list.lastElementChild.remove(); done(false)';
const LATER = 'row(); setTimeout(() => (list.lastElementChild.remove(), done(false)), 20)';
for (const [how, rows, answer] of [
  ['taken out at once', 1, DRAWN],
  ['taken out later', 1, LATER],
  ['in a pane at its end', 20, DRAWN],
  ['and all rows drawn anew', 1, 'list.innerHTML = list.innerHTML; done(false)'],
] as const) {
  await feeds(rows, answer);
  await pane.evaluate((el) => (el.scrollTop = el.scrollHeight));
  const got = await asks();
  await ok(
    got === `1,idle,${rows > 1}`,
    `infinite scroll: a call that failed is not made again for a row put in while it read, ${how} (${got})`,
  );
}
await feeds(1, LATER);
await asks();
const byHand: string[] = [];
for (const act of [
  `for (let i = 0; i < 30; i++) setTimeout(() => list.dispatchEvent(new WheelEvent('wheel', { bubbles: true })), i * 10)`,
  `list.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }))`,
  `list.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))`,
]) {
  await tab.evaluate(`{ const list = document.querySelector('#put ul'); ${act} }`);
  byHand.push((await asks()).split(',')[0]!);
}
await ok(
  String(byHand) === '2,2,3',
  `infinite scroll: then a turn of the wheel or a key that scrolls asks again, once (${byHand})`,
);
await feeds(40, LATER, 'max-height: none');
const ends: string[] = [];
for (const block of ['end', 'start', 'end']) {
  await scrollBy(
    `document.querySelector('#put .ui-infinite-scroll').scrollIntoView({ block: '${block}' })`,
  );
  ends.push((await asks()).split(',')[0]!);
}
await ok(
  String(ends) === '1,1,2',
  `infinite scroll: so does its end, once it comes into sight anew (${ends})`,
);
await feeds(1, 'row(); done(false)', PANE, 'loading');
const reading = await asks();
await pane.evaluate((el) => (el.dataset.state = 'idle'));
await ok(
  reading === '0,loading,false' && /^[4-6],idle,true$/.test(await asks()),
  `infinite scroll: a list that the page has put at "loading" waits until it is idle (${reading})`,
);
await feeds(1, 'done(false)');
await asks();
await tab.evaluate(
  `{ const list = document.querySelector('#put ul'), other = list.cloneNode(true); other.append(...list.cloneNode(true).children); list.replaceWith(other); }`,
);
await ok(
  (await asks()) === '2,idle,false',
  'infinite scroll: a list put in the place of the old one is looked at as rows that came',
);
await feeds(20, 'row(); done(asked === 1)');
await pane.evaluate((el) => (el.scrollTop = el.scrollHeight));
const toEnd = await asks();
await pane.evaluate((el, line) => {
  el.querySelector('ul')!.innerHTML = line;
  el.dataset.state = 'idle';
}, LINE);
await ok(
  toEnd === '1,end,true' && /^[5-7],idle,true$/.test(await asks()),
  `infinite scroll: a list that was read to its end and is narrowed to one row goes on again (${toEnd})`,
);
const noRows = await feeds(0, 'row(); done(false)');
const empty = await asks();
await tab.evaluate('row()');
await ok(
  empty === '0,idle,false' && /^[4-6],idle,true$/.test(await asks()),
  `infinite scroll: an empty list waits for the first rows of the page, and then goes on (${empty})`,
);
await feeds(1, 'row(); done(false)', `${PANE}; display: none`);
const unseen = await asks();
await noRows.locator('.ui-infinite-scroll').evaluate((el) => {
  el.style.display = '';
  el.scrollIntoView();
});
await ok(
  unseen.startsWith('0,') && /^[4-6],idle,true$/.test(await asks()),
  `infinite scroll: a list that is not seen asks for nothing until it is (${unseen})`,
);
await feeds(40, 'row(); done(true)', 'max-height: none');
const before = await asks();
await scrollBy(`document.querySelector('#put .ui-infinite-scroll__status').scrollIntoView()`);
await ok(
  before === '0,idle,false' && (await asks()) === '1,end,false',
  `infinite scroll: a list as high as its rows asks when its end is seen on the page (${before})`,
);
const again = tab.locator('#put .ui-infinite-scroll__again');
/** Where the first row is under the edge that would hide it, the feed's own or the window's, and what has the focus. */
const first = () =>
  tab.evaluate<string>(`(() => {
    const feed = document.querySelector('#put .ui-infinite-scroll'), row = feed.querySelector('li').getBoundingClientRect();
    return Math.round(row.top - Math.max(feed.getBoundingClientRect().top, 0)) + ', ' + (document.activeElement === feed);
  })()`);
const atFirst = async () => /^[01], true$/.test(await first());
await again.click();
await until(atFirst);
await ok(
  atFirst,
  `infinite scroll: the button at the end of such a list goes back to its first row (${await first()})`,
);
await feeds(20, 'done(true)');
await tab.locator('#put .ui-infinite-scroll').evaluate((el) => (el.scrollTop = el.scrollHeight));
await again.click();
await until(atFirst);
await ok(atFirst, `infinite scroll: and so it does in a pane (${await first()})`);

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

/* a range written in figures */
await put(
  markup('date-range-picker', 'data-dates="numbers"'),
  "wireInlineCalendar(el.querySelector('.ui-inline-calendar')); wireDateRangePicker(el);",
);
const figures = (selector: string) => tab.locator(`#put .ui-date-range-picker ${selector}`);
await figures('.ui-date-picker__button').click();
await figures('[data-step="1"]').click();
await figures('[data-date="2027-01-04"]').click();
await ok(
  async () =>
    (await figures('.ui-inline-calendar__title').textContent()) === '2027.01' &&
    (await figures('[data-date="2027-01-04"]').textContent()) === '04' &&
    (await figures('.ui-date-range-picker__note').textContent()) ===
      '2027.01.04 부터, 끝날을 고르세요',
  'date range picker in numbers: its month and its start are written in figures',
);
await figures('[data-date="2027-01-06"]').click();
await ok(
  async () =>
    (await figures('.ui-date-range-picker__value').textContent()) === '2027.01.04–2027.01.063일',
  'date range picker in numbers: both days are written whole',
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
  specimen('biometric-prompt'),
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

/* parts that got nothing from the page beside their element */
await put(
  `<div>${markup('price-summary')}</div>`,
  "wirePriceSummary(el.querySelector('.ui-price-summary'))",
);
await price('#put', 10000, true);
await ok(
  String(await rows('#put')) === '10,000원,무료,-0원,10,000원',
  'price summary without bill: the goods are the total',
);
const code = await put(markup('coupon-field'), 'wireCouponField(el, { check: () => false })');
await ok(
  (await text('.ui-help')) === '',
  "coupon field without hint: from the start the sample's line is gone",
);
await code.locator('input').fill('x');
await code.locator('input').press('Enter');
await code.locator('input').fill('welcome10');
await ok(
  (await text('.ui-help')) === '',
  'coupon field without hint: nothing of the sample is said under the field',
);
const busy = await put(markup('button-loading'), 'wireButtonLoading(el)');
await busy.click();
await tab.evaluate("document.querySelector('#put > button').setState('default')");
await ok(
  (await busy.getAttribute('data-state')) === 'default',
  'button that loads, without onPress: it waits until the page sets its state',
);
await put(specimen('walkthrough'), "wireWalkthrough(el.querySelector('.ui-walkthrough'))");
await tab.locator('#put .ui-walkthrough__skip').click();
await ok(
  () => tab.locator('#put .ui-walkthrough__done').isVisible(),
  'walkthrough without onDone: the line at its end stays',
);
const around = await put(specimen('product-tour'), 'window.start = wireProductTour(el)');
await ok(
  async () =>
    (await around.getAttribute('data-touring')) === '' &&
    (await text('.ui-product-tour__text')) === '새 도면 여기서 만듭니다.',
  'product tour without steps: the card keeps its words',
);
await around.locator('[data-skip]').click();
await tab.evaluate('start()');
await ok(holds('#put [data-next]'), 'product tour: the page may start it again');
/* a screen with one target more than the sample */
const four = specimen('product-tour').replace(
  '<button',
  '<button type="button" data-tour-at="3">접기</button><button',
);
for (const [handed, count, what] of [
  ['', 4, 'without steps: it goes to every target, and counts them'],
  [
    ", { steps: ['하나', '둘', '셋'].map((title) => ({ title, text: '' })) }",
    3,
    'is as long as its steps',
  ],
] as const) {
  const tour = await put(four, `wireProductTour(el${handed})`);
  const seenAt = [await text('.ui-product-tour__step')];
  for (let i = 1; i < count; i++) await tour.locator('[data-next]').click();
  seenAt.push(await text('.ui-product-tour__step'), await text('[data-next]'));
  await tour.locator('[data-next]').click();
  await ok(
    String(seenAt) === `1 / ${count},${count} / ${count},마침` &&
      !(await tour.locator('.ui-product-tour').isVisible()),
    `product tour ${what} (${seenAt})`,
  );
}
await put(specimen('hotspot'), "wireHotspot(el.querySelector('.ui-hotspot'))");
await tab.locator('#put .ui-hotspot__dot').click();
await tab.locator('#put [data-got-it]').click();
await ok(
  async () => !(await tab.locator('#put .ui-hotspot__dot').isVisible()),
  'hotspot without onSeen: the dot goes',
);
const steps = await put(markup('setup-checklist'), 'wireSetupChecklist(el)');
await steps.locator('[data-step-state="current"] button').click();
await tab.keyboard.press('Enter');
await ok(
  async () => (await steps.getAttribute('data-state')) === 'done',
  'setup checklist without onDone: it says by itself that all is done',
);
const cards = await put(markup('template-picker'), 'wireTemplatePicker(el)');
await cards.locator('.ui-template-picker__grid + .ui-button').click();
const none = await put(
  markup('template-picker').replaceAll('aria-checked="true"', 'aria-checked="false"'),
  'wireTemplatePicker(el, { onCreate: (name) => said.push(name) })',
);
await said();
await none.locator('.ui-template-picker__grid + .ui-button').click();
await ok(
  (await said()) === '',
  "template picker: with no card picked nothing is handed over, nor another picker's card",
);
const people = await put(markup('invite-field'), 'wireInviteField(el)');
await people.locator('.ui-invite-field__send').click();
await ok(
  (await people.locator('.ui-chip').count()) === 1 &&
    (await text('.ui-help')) === 'Enter로 더합니다',
  'invite field without onInvite: nothing is sent, and the addresses stay',
);
const embed = await put(
  specimen('embed-code'),
  "wireRadios(el.querySelector('[role=radiogroup]')); wireEmbedCode(el)",
);
const kept = await text('code');
await embed.locator('[role=radio]').click();
await ok(
  (await embed.getAttribute('data-width')) === 'full' && (await text('code')) === kept,
  'embed code without code: another width leaves the code as it is',
);
await put(
  markup('emoji-reactions').replaceAll('좋네요', '&lt;i&gt;좋네요&lt;/i&gt;'),
  'wireEmojiReactions(el)',
);
await tab.locator('#put [data-add]').click();
await tab.locator('#put [role=menuitem]').first().click();
await ok(
  (await text('.ui-emoji-reactions__chip:nth-of-type(4) .ui-vh')) === '<i>좋네요</i>' &&
    (await tab.locator('#put i').count()) === 0,
  "emoji reactions: a face's word is shown as text, never as markup",
);

const comments = DATA.find((c) => c.id === 'comment-item')!.variants.map((v) => v.html);
await put(
  `<div>${comments.join('')}</div>`,
  `window.folds = 0;
    try { for (const one of el.children) { wireCommentFold(one); folds++; } } catch {}`,
);
await tab.locator('#put .ui-comment-item__more[aria-expanded="false"]').last().click();
await ok(
  (await tab.evaluate('folds')) === comments.length &&
    (await tab.locator('#put .ui-comment-item__more').last().textContent()) === '접기',
  'comment: all of a list may be wired, the short ones among them',
);

/* a header with a button before the menu's own that opens something too */
const language = /<button[^>]*ui-language-switcher__button.*?<\/button>/s.exec(
  markup('language-switcher'),
)![0];
const header = await put(
  markup('mobile-menu').replace('<button', `${language}<button`),
  'wireMobileMenu(el)',
);
await header.locator('.demo-web-nav-burger').click();
await ok(
  async () =>
    (await holds('#put .ui-mobile-menu a')()) &&
    (await header.locator('.ui-language-switcher__button').textContent()) === '한국어',
  'mobile menu: a language button before the menu button stays as it is',
);

await put(markup('search-bar').replace('value=""', 'value="면" disabled'), 'wireSearchBar(el)');
await ok(
  (await tab.locator('#put input').inputValue()) === '면' &&
    !(await tab.locator('#put .ui-search-bar__clear').isVisible()),
  'search bar: a disabled one offers no cross for the word in it',
);

/* the search parts of a page that writes their rows itself */
const rowOf = (text: string) =>
  `<li class="ui-opt" role="option" id="mine" data-value="${text}">${text}</li>`;
await put(
  markup('autocomplete'),
  `wireAutocomplete(el); const list = el.querySelector('ul');
  el.querySelector('input').addEventListener('input', () => (list.innerHTML = ${JSON.stringify(rowOf('새로'))}));`,
);
const lone = tab.locator('#put input');
await lone.click();
await ok(
  async () => (await text('.ui-opt')) === '배치도A-001',
  'autocomplete without find: the rows of the HTML stay',
);
await lone.fill('ㅅ');
await lone.press('ArrowDown');
await lone.press('Enter');
await ok(
  async () => (await lone.inputValue()) === '새로',
  'autocomplete without find: a row the page wrote is picked',
);
/* rows that come late: the marked one goes with the old ones */
const pointed = () =>
  tab.evaluate<string>(`(() => {
    const now = [...document.querySelectorAll('#put .ui-opt')].filter((x) => x.dataset.active === 'true');
    return now.map((x) => x.textContent).join() + '|' + (document.querySelector('#put input').getAttribute('aria-activedescendant') === (now[0]?.id ?? null));
  })()`);
const come = (tag: string, ...names: string[]) =>
  tab.evaluate(
    `document.querySelector('#put [role=listbox]').innerHTML = ${JSON.stringify(names)}.map((name, i) => '<${tag} class="ui-opt" role="option" id="late-' + i + '" data-value="' + name + '">' + name + '</${tag}>').join('')`,
  );
await put(markup('autocomplete'), 'wireAutocomplete(el)');
for (const names of [['하나'], ['하나', '둘', '셋']]) {
  await lone.fill('');
  await come('li', '가', '나', '다');
  await lone.fill('ㅅ');
  await lone.press('ArrowDown');
  await lone.press('ArrowDown');
  const before = await pointed();
  await come('li', ...names);
  await lone.press('Enter');
  await ok(
    before === '나|true' && (await lone.inputValue()) === 'ㅅ' && (await pointed()) === '|true',
    `autocomplete without find: ${names.length} rows come late, none is marked and Enter picks none (${before}, ${await pointed()})`,
  );
}
await lone.press('ArrowDown');
await ok(
  (await pointed()) === '하나|true',
  'autocomplete without find: the arrow begins at the first',
);
await tab.evaluate(
  'document.querySelector(\'#put [role=listbox]\').insertAdjacentHTML(\'beforeend\', \'<li class="ui-opt" role="option" data-value="넷">넷</li>\')',
);
await ok(
  (await pointed()) === '하나|true',
  'autocomplete without find: more rows under a marked one leave it marked',
);
await put(
  asDialog(markup('command-palette')),
  "wireCommandPalette(el); el.showModal(); el.querySelector('input').focus();",
);
await lone.press('ArrowDown');
await ok(
  async () => (await text('.ui-opt[aria-selected="true"] span')) === '도면 내보내기',
  'command palette without find: the arrows move over the rows of the HTML',
);
await lone.press('Enter');
await ok(async () => !(await lone.isVisible()), 'command palette without onRun: Enter closes it');
await put(
  asDialog(markup('command-palette')),
  `wireCommandPalette(el, { onRun: (row) => (window.ran = row.textContent) }); el.showModal();
  el.querySelector('input').addEventListener('input', () => (el.querySelector('[role=listbox]').innerHTML = ${JSON.stringify(rowOf('새 일'))}));`,
);
await lone.press('ArrowDown');
await lone.fill('ㅅ');
await ok(
  (await pointed()) === '새 일|true',
  `command palette without find: of the rows the page writes the first is marked (${await pointed()})`,
);
await come('div', '하나', '둘');
await ok(
  (await pointed()) === '하나|true',
  `command palette without find: so it is when they come late (${await pointed()})`,
);
await lone.press('ArrowDown');
await lone.press('Enter');
await ok(
  async () => (await tab.evaluate('window.ran')) === '둘',
  'command palette without find: Enter runs the marked one',
);
const numbers = async () => String(await tab.locator('#put [role=radio] i').allTextContents());
const tabsOf = (handed: string) =>
  put(
    markup('search-scope', 'ui-search-scope__tabs'),
    `wireRadios(el.querySelector('.ui-search-scope__tabs')); wireSearchScope(el, ${handed});`,
  );
await tabsOf('{ count: (place, q) => place.length * 10 + q.length }');
await ok(
  (await numbers()) === '20,20,20,20',
  "search scope: from the start the page's own numbers",
);
await lone.fill('면');
await tab.locator('#put [data-value="문서"]').click();
await ok(
  async () =>
    (await numbers()) === '21,21,21,21' &&
    (await lone.getAttribute('placeholder')) === '문서에서 찾기',
  'search scope: the numbers follow the words, and a tab names the place in the field',
);
await tabsOf('{}');
await lone.fill('면');
await ok((await numbers()) === '13,6,5,2', 'search scope without count: the numbers stay');

/* the faults of #506, #507, #524 and #525, each part on its own: `el` is the part, `of` finds in it, `wait` lets the
   observers and the promises of the page run */
const inPut = (script: string) =>
  tab.evaluate<string>(`(async () => {
    const el = document.querySelector('#put').firstElementChild, of = (css) => el.querySelector(css);
    const wait = (ms = 120) => new Promise((done) => setTimeout(done, ms));
    return String(await (async () => { ${script} })());
  })()`);
/** What listens to the window's size and scroll from here on, in `ears`, until `deaf()`. */
const LISTENING = `const ears = new Set(), { addEventListener: add, removeEventListener: remove } = window;
  window.addEventListener = (type, ear, ...rest) => { if (/^(resize|scroll)$/.test(type)) ears.add(type + ear); add.call(window, type, ear, ...rest); };
  window.removeEventListener = (type, ear, ...rest) => { ears.delete(type + ear); remove.call(window, type, ear, ...rest); };
  const deaf = () => { delete window.addEventListener; delete window.removeEventListener; };`;
/** Puts a part on the page, does something in it, and holds what came of it against what is to be seen. */
const gives = async (what: string, html: string, script: string, wanted: string) => {
  await put(html, '');
  const got = await inPut(script).catch((e: Error) => e.message);
  await ok(got === wanted, `${what} (${got})`);
};

await gives(
  'star rating: the stars are drawn from data-value when it is wired, and nothing is told',
  markup('star-rating'),
  `told.length = 0;
  el.dataset.value = '2';
  el.querySelectorAll('[data-on]').forEach((s) => s.removeAttribute('data-on'));
  wireStarRating(el);
  const two = [el.querySelectorAll('[data-on]').length, of('[aria-checked="true"]').dataset.value, of('.ui-star-rating__word').textContent];
  el.dataset.value = '0';
  wireStarRating(el);
  return [...two, el.querySelectorAll('[data-on]').length, of('[tabindex="0"]').dataset.value, of('.ui-star-rating__word').textContent, told.length];`,
  '2,2,그저 그래요,0,1,골라 주세요,0',
);
for (const [name, wire, button, count] of [
  ['like-button', 'wireLikeButton', '', '.ui-like-button__count'],
  [
    'emoji-reactions',
    'wireEmojiReactions',
    '.ui-emoji-reactions__chip',
    '.ui-emoji-reactions__count',
  ],
  ['review-card', 'wireReviewCard', '.ui-review-card__help', '.ui-review-card__count'],
] as const)
  await gives(
    `${name}: a count of a thousand and more goes on by one, written as it was`,
    markup(name),
    `${wire}(el);
    const button = ${button ? `of('${button}')` : 'el'}, count = of('${count}'), seen = [];
    for (const n of ['1,234', '1234', '999']) {
      button.setAttribute('aria-pressed', 'false');
      count.innerHTML = '<span class="ui-vh"> ' + n + '개</span><span aria-hidden="true">' + n + '</span>';
      button.click();
      seen.push(count.textContent.trim());
      button.click();
      seen.push(count.lastChild.textContent);
    }
    return seen.join(' / ');`,
    '1,235개1,235 / 1,234 / 1235개1235 / 1234 / 1,000개1,000 / 999',
  );
await gives(
  'carousel: a lone card has nowhere to go, and nothing breaks',
  markup('carousel'),
  `let broke = 0;
  const count = (e) => { broke += 1; e.preventDefault(); };
  addEventListener('error', count);
  el.querySelectorAll('.ui-carousel__card ~ .ui-carousel__card').forEach((c) => c.remove());
  wireCarousel(el);
  await wait();
  of('[data-step="1"]').click();
  of('.ui-carousel__track').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
  await wait();
  removeEventListener('error', count);
  return [broke, of('[data-step="-1"]').disabled, of('[data-step="1"]').disabled];`,
  '0,true,true',
);
await gives(
  'carousel: wired in a closed panel, its dot and its arrows are right when it opens',
  markup('carousel'),
  `el.parentElement.style.width = '320px';
  el.parentElement.hidden = true;
  wireCarousel(el);
  await wait();
  el.parentElement.hidden = false;
  await wait();
  return [[...el.querySelectorAll('.ui-carousel__dots i')].findIndex((d) => d.matches('[data-on]')), of('[data-step="-1"]').disabled, of('[data-step="1"]').disabled];`,
  '0,true,false',
);
await gives(
  'active indicator: wired in a closed panel, the bar is under the picked tab when it opens',
  markup('active-indicator'),
  `el.parentElement.hidden = true;
  wireActiveIndicator(el);
  await wait();
  el.parentElement.hidden = false;
  await wait();
  const bar = of('.ui-active-indicator__bar').style;
  return parseFloat(bar.getPropertyValue('--_w')) === of('[aria-selected="true"]').offsetWidth && 'ready' in el.dataset;`,
  'true',
);
await gives(
  'cart item: a sold-out line that is taken away comes back sold out, and counts nothing',
  markup('cart-item', 'data-state="sold-out"'),
  `wireCartItem(el);
  of('.ui-cart-item__remove').click();
  told.length = 0;
  const before = el.dataset.state;
  of('.ui-cart-item__undo button').click();
  return [before, el.dataset.state, of('.ui-cart-item__price').textContent, told];`,
  'removed,sold-out,품절,ui-change {"qty":0,"price":12000}',
);
await gives(
  'coach tour: taken out of the page while open, it stops listening to the window',
  specimen('coach-tour').replace('#coach-tour', '#product-card'),
  `${LISTENING}
  try {
    wireCoachTour(el);
    of('[data-coach-start]').click();
    const open = ears.size;
    el.remove();
    dispatchEvent(new Event('resize'));
    return [open, ears.size];
  } finally { deaf(); }`,
  '2,0',
);
await gives(
  'check all: with nothing under it, it is not checked',
  '<div><input type="checkbox"></div>',
  "wireCheckAll(el); return of('input').checked;",
  'false',
);
await gives(
  'price summary: without a row for the shipping, the others are still written',
  markup('price-summary'),
  `of('[data-row="shipping"]').remove();
  wirePriceSummary(el);
  el.dispatchEvent(new CustomEvent('ui-price', { detail: { goods: 5000, discount: false } }));
  return of('[data-row="total"] dd').textContent;`,
  '5,000원',
);
await gives(
  'character count: without a limit only what is typed is counted',
  markup('text-area'),
  `const area = of('textarea');
  area.removeAttribute('maxlength');
  area.value = '다섯 글자';
  wireCharCount(el);
  return of('.ui-text-area__count').textContent;`,
  '5',
);
await gives(
  'copy link: without an address nothing is said to be copied',
  markup('copy-link'),
  `delete el.dataset.link;
  const words = [];
  wireCopyLink(el, { say: (text) => words.push(text) });
  of('button').click();
  await wait();
  return [words, el.dataset.state];`,
  '복사하지 못했습니다,default',
);
await gives(
  'invite field: it is said to be sent only once the page has sent it; until then the addresses stay',
  markup('invite-field'),
  `const help = of('.ui-help'), send = of('.ui-invite-field__send'), seen = [];
  const see = () => seen.push(el.querySelectorAll('.ui-chip').length + ' ' + help.textContent + (send.disabled ? ' -' : ''));
  let give, refuse;
  wireInviteField(el, { onInvite: () => new Promise((a, b) => { give = a; refuse = b; }) });
  send.click(); see();
  refuse?.(new Error('no net')); await wait(); see();
  send.click(); give?.(); await wait(); see();
  return seen.join(' / ');`,
  '1 초대를 보내는 중 - / 1 초대를 보내지 못했습니다 / 0 초대를 보냈습니다 -',
);
await gives(
  'invite field: a page that answers nothing has the addresses, and nothing is claimed',
  markup('invite-field'),
  `wireInviteField(el, { onInvite: () => {} });
  of('.ui-invite-field__send').click();
  await wait();
  return [el.querySelectorAll('.ui-chip').length, of('.ui-help').textContent];`,
  '0,Enter로 더합니다',
);
await gives(
  'order confirmation: a copy that was refused is said to have failed',
  markup('order-confirmation'),
  `const words = [], copy = document.execCommand;
  document.execCommand = () => false;
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: () => Promise.reject(new Error('no')) } });
  wireOrderConfirmation(el, { say: (text) => words.push(text) });
  of('button').click();
  await wait();
  document.execCommand = copy;
  delete navigator.clipboard;
  return words;`,
  '복사하지 못했습니다',
);
await gives(
  'coupon field: the page is asked, and the field waits for its answer',
  markup('coupon-field'),
  `const help = of('.ui-help'), input = of('input'), button = of('.ui-coupon-field__row button'), asked = [], seen = [];
  let give, refuse;
  wireCouponField(el, { check: (code) => { asked.push(code); return new Promise((a, b) => { give = a; refuse = b; }); } });
  const see = () => seen.push(el.dataset.state + ' ' + help.textContent + (input.readOnly ? ' -' : ''));
  input.value = ' spring '; button.click(); button.click(); await wait(); see();
  refuse?.(new Error('no net')); await wait(); see();
  button.click(); give?.(false); await wait(); see();
  button.click(); give?.(true); await wait(); see();
  return [asked, seen.join(' / '), of('.ui-coupon-field__applied b').textContent];`,
  'SPRING,SPRING,SPRING,default 확인하는 중 - / error 코드를 확인하지 못했습니다 / error 쓸 수 없는 코드입니다 / applied 쿠폰을 적용했습니다,SPRING',
);
for (const [how, options] of [
  ['nothing', ''],
  ['only a hint', ", { hint: '봄 쿠폰' }"],
] as const)
  await gives(
    `coupon field: an older page that hands over ${how} goes on, takes no code, and its console says why`,
    markup('coupon-field').replace('<div', '<div data-code="SPRING"'),
    `const words = [], error = console.error;
  console.error = (text) => words.push(text);
  try { wireCouponField(el${options}); } finally { console.error = error; }
  of('input').value = 'SPRING';
  of('.ui-coupon-field__row button').click();
  await wait();
  return [el.dataset.state, of('.ui-help').textContent, words.length, words[0].includes('check')];`,
    'error,코드를 확인하지 못했습니다,1,true',
  );
await gives(
  'coupon field: only true takes a code, not an answer that was never read',
  markup('coupon-field'),
  `wireCouponField(el, { check: async () => new Response('', { status: 404 }) });
  of('input').value = 'SPRING';
  of('.ui-coupon-field__row button').click();
  await wait();
  return [el.dataset.state, of('.ui-help').textContent];`,
  'error,쓸 수 없는 코드입니다',
);
await gives(
  'coupon field: an answer that comes late does not take the focus from where the person has gone',
  `<div>${markup('coupon-field')}<button type="button" id="next">다음</button></div>`,
  `const field = of('.ui-coupon-field'), next = of('#next'), seen = [];
  let give;
  wireCouponField(field, { check: () => new Promise((a) => { give = a; }) });
  for (const answer of [false, true]) {
    of('input').value = 'SPRING';
    of('.ui-coupon-field__row button').click();
    next.focus();
    give(answer);
    await wait();
    seen.push(field.dataset.state, document.activeElement === next);
  }
  return seen;`,
  'error,true,applied,true',
);
await ok(
  !DATA.find((c) => c.id === 'coupon-field')!.variants[0]!.html.includes('WELCOME10'),
  'coupon field: no code stands in the HTML',
);
const priming = markup('permission-priming')
  .replace(/^<div[^>]*>/, '')
  .replace(/<\/div>$/, '');
await gives(
  'permission priming: on is said only after the phone or the browser said yes',
  priming,
  `const said = of('.ui-permission-priming__said'), main = of('.ui-permission-priming__foot .ui-button'), seen = [];
  let answer;
  wirePermissionPriming(el, { ask: () => answer() });
  for (answer of [async () => true, () => false, async () => { throw new Error('no'); }]) {
    said.textContent = ''; main.click(); await wait(); seen.push(said.textContent);
  }
  return seen;`,
  '켰습니다,꺼 두었습니다,켜지 못했습니다',
);
await gives(
  'permission priming without ask: the drawn question turns nothing on, and says nothing is on',
  priming,
  `wirePermissionPriming(el);
  of('.ui-permission-priming__foot .ui-button').click();
  of('[data-answer="yes"]').click();
  await wait();
  return [of('.ui-permission-priming__system').hidden, of('.ui-permission-priming__said').textContent];`,
  'true,',
);
await gives(
  'utility nav: a press tells the page, which shows the other links once the person is signed in',
  markup('utility-nav').replace(/^<div[^>]*>/, ''),
  `const show = wireUtilityNav(el), seen = [];
  told.length = 0;
  of('[data-login]').focus(); of('[data-login]').click();
  seen.push(told.splice(0).join(), el.dataset.signed);
  show('in');
  seen.push(el.dataset.signed, document.activeElement === of('[data-logout]'));
  of('[data-logout]').click();
  seen.push(told.splice(0).join(), el.dataset.signed);
  return seen;`,
  'ui-sign "in",out,in,true,ui-sign "out",in',
);
await gives(
  'personalization: each press and 계속 tell the page what is picked',
  markup('personalization'),
  `wirePersonalization(el);
  told.length = 0;
  el.querySelectorAll('.ui-chip')[0].click(); el.querySelectorAll('.ui-chip')[1].click();
  of('.ui-personalization__q .ui-button').click();
  return told.join(' / ');`,
  'ui-change ["주거"] / ui-change ["주거","문화"] / ui-complete ["주거","문화"]',
);
await gives(
  'setup checklist: each step tells the page which one it was',
  markup('setup-checklist'),
  `wireSetupChecklist(el);
  told.length = 0;
  of('[data-step-state="current"] button').click();
  return told;`,
  'ui-step "동료 초대"',
);
await gives(
  'tree view: a picked leaf is told to the page',
  markup('tree-view'),
  `wireTreeView(el);
  told.length = 0;
  const leaf = of('[data-leaf]');
  leaf.click();
  return told.join() === 'ui-pick ' + leaf.textContent.trim();`,
  'true',
);
await gives(
  "tree view: markup without aria-owns has each branch own the group after it, also one added later; the page's own ids stay",
  markup('tree-view').replace('<ul role="group"', '<ul id="mine" role="group"'),
  `wireTreeView(el);
  const owned = () => [...el.querySelectorAll('.ui-tree-view__row[aria-expanded]')].map((r) => r.getAttribute('aria-owns') === r.nextElementSibling.id && r.nextElementSibling.id !== '');
  const branch = of('.ui-tree-view__row[aria-expanded]'), leaf = of('.ui-tree-view__row[data-leaf]');
  const first = [branch.getAttribute('aria-owns'), owned().every(Boolean), leaf.hasAttribute('aria-owns')];
  const more = branch.parentElement.cloneNode(true);
  more.querySelectorAll('*').forEach((e) => { e.removeAttribute('aria-owns'); e.removeAttribute('id'); });
  el.append(more);
  branch.focus();
  const ids = [...el.querySelectorAll('[role=group]')].map((g) => g.id);
  return [...first, owned().every(Boolean), new Set(ids).size === ids.length].join();`,
  'mine,true,false,true,true',
);
await gives(
  'tree view: a letter and an arrow typed into a field in a row stay in the field',
  markup('tree-view'),
  `wireTreeView(el);
  const row = document.createElement('div');
  row.className = 'ui-tree-view__row'; row.innerHTML = '<span class="ui-tree-view__name"></span><input>';
  el.append(row);
  const field = row.querySelector('input');
  field.focus();
  const left = ['ㄷ', 'Home'].map((key) => field.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })));
  return [...left, document.activeElement === field].join();`,
  'true,true,true',
);
await gives(
  'share sheet: the pressed target is told to the page',
  specimen('share-sheet'),
  `wireShareSheet(el, { say: () => {} });
  let target;
  el.addEventListener('ui-pick', (e) => (target = e.detail.dataset.target));
  el.showModal();
  of('[data-target="download"]').click();
  return target;`,
  'download',
);
await gives(
  'mobile menu: the page that was picked is named the current one, and it alone',
  markup('mobile-menu'),
  `wireMobileMenu(el);
  of('.ui-mobile-menu__item:nth-of-type(2)').click();
  return [...el.querySelectorAll('.ui-mobile-menu a')].map((a) => a.getAttribute('aria-current') ?? '-').slice(0, 3);`,
  '-,page,-',
);

await gives(
  'month picker: the picked month is told to the page',
  markup('month-picker'),
  `wireMonthPicker(el);
  told.length = 0;
  of('[data-month="2026-03"]').click();
  return told;`,
  'ui-change {"value":"2026-03"}',
);
/* with an id of its own: the page has another of the same part */
const picker = (name: string) => markup(name).replaceAll(/\b[dt]p-\d+/g, 'put-pop');
const PICKS = `of('[popovertarget]').click(); await wait(); told.length = 0;
  of('[data-time="10:30"]').click();`;
await gives(
  'time picker: the picked time is told to the page',
  picker('time-picker'),
  `wireTimePicker(el); ${PICKS} return told;`,
  'ui-change {"value":"10:30"}',
);
await gives(
  'colour picker: turning the hue alone keeps the colour as full and as bright as it was, and tells the page',
  markup('color-picker'),
  `const input = of('.ui-color-picker__value'), hue = of('.ui-color-picker__hue');
  input.value = '#804040';
  wireColorPicker(el);
  told.length = 0;
  const from = hue.value;
  hue.value = '120'; hue.dispatchEvent(new Event('input', { bubbles: true }));
  const turned = input.value;
  input.value = '#00F'; input.dispatchEvent(new Event('input', { bubbles: true }));
  return [from, turned, hue.value, of('.ui-color-picker__thumb').style.left, told.join(' / ')];`,
  '0,#408040,240,100%,ui-change {"value":"#408040"} / ui-change {"value":"#00F"}',
);
const WHEELS = `const at = (wheel) => [...wheel.querySelectorAll('.ui-wheel-picker__col')].map((c) => {
    const first = c.firstElementChild;
    return c.children[Math.round(c.scrollTop / first.offsetHeight)]?.textContent;
  }).join(':');`;
await gives(
  'wheel picker: wired in a closed panel, it opens at its value, and tells nothing',
  markup('wheel-picker'),
  `${WHEELS} el.parentElement.hidden = true;
  wireWheelPicker(el);
  await wait(); told.length = 0;
  el.parentElement.hidden = false;
  await wait(300);
  return [at(el) === [...el.querySelectorAll('[aria-selected="true"]')].map((o) => o.textContent).join(':'), at(el).slice(0, 4), told.length];`,
  'true,오후:2,0',
);
await gives(
  'wheel picker: Down three times in a row goes three on, and tells the page once',
  markup('wheel-picker'),
  `wireWheelPicker(el);
  await wait(300); told.length = 0;
  const hour = of('[data-col="hour"]');
  for (let i = 0; i < 3; i++) { hour.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })); await wait(30); }
  await wait(1500);
  return [hour.querySelector('[aria-selected="true"]').textContent, told.length, /^ui-change \\{"value":"오후 5:\\d\\d","values":\\["오후","5","\\d\\d"\\]\\}$/.test(told[0])];`,
  '5,1,true',
);
await gives(
  'wheel picker: two in one place each write their own time',
  `<div>${(markup('wheel-picker') + '<output data-wheel-out></output>').repeat(2)}</div>`,
  `const [one, two] = el.querySelectorAll('.ui-wheel-picker'), outs = el.querySelectorAll('output');
  [one, two].forEach(wireWheelPicker);
  await wait(300);
  two.querySelector('[data-col="hour"]').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
  await wait(900);
  return [...outs].map((o) => o.textContent.split(':')[0]);`,
  '오후 2,오후 3',
);
await gives(
  'photo attachment: after the last photo the focus stays where the photos stood',
  `<div class="photos">${markup('photo-attachment')}</div>`,
  `wirePhotoAttachment(of('.ui-photo-attachment'), { say: () => {} });
  of('.ui-button').focus(); of('.ui-button').click();
  const stays = document.activeElement === el;
  document.querySelector('#add-to-cart button')?.focus();
  return [stays, el.hasAttribute('tabindex')];`,
  'true,false',
);

/* in a shadow root, where the document finds neither an id nor what has the focus */
const SHADE = (of: string) =>
  `const root = el.attachShadow({ mode: 'open' });
  root.innerHTML = ${JSON.stringify(of)};
  const first = root.firstElementChild;`;
await gives(
  'time picker in a shadow root: it opens, the keys go through it, and Enter picks',
  '<div></div>',
  `${SHADE(markup('time-picker'))} wireTimePicker(first);
  first.querySelector('[popovertarget]').click();
  await wait();
  const key = (k) => root.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
  const from = root.activeElement.dataset.time;
  key('ArrowDown'); const to = root.activeElement.dataset.time;
  key('Enter');
  return [from, to, first.querySelector('.ui-time-picker__value').textContent];`,
  '14:30,15:00,15:00',
);
await gives(
  'date picker in a shadow root: a day is picked, and the calendar keeps the focus when it is drawn',
  '<div></div>',
  `${SHADE(markup('date-picker'))}
  const day = first.querySelector('[data-date="2026-12-14"]');
  first.querySelector('[popover]').showPopover(); day.focus();
  wireInlineCalendar(first.querySelector('.ui-inline-calendar')); wireDatePicker(first);
  const kept = root.activeElement?.dataset.date;
  first.querySelector('[popover]').hidePopover();
  first.querySelector('[popovertarget]').click(); await wait();
  const open = first.querySelector('[popovertarget]').getAttribute('aria-expanded');
  first.querySelector('[data-date="2026-12-16"]').click(); await wait();
  return [kept, open, first.querySelector('.ui-date-picker__value').textContent];`,
  '2026-12-14,true,12월 16일 (수)',
);
await gives(
  'password strength in a shadow root: it follows the field beside it',
  '<div></div>',
  `${SHADE(`<input id="shaded-word">${markup('password-strength').replace('<div ', '<div data-for="shaded-word" ')}`)}
  wirePasswordStrength(root.querySelector('.ui-password-strength'));
  first.value = 'abc12345'; first.dispatchEvent(new Event('input', { bubbles: true }));
  return root.querySelector('[data-rule="length"]').dataset.met;`,
  'true',
);
await gives(
  'comment box in a shadow root: it stays open while the focus goes on inside it',
  '<div></div>',
  `${SHADE(markup('comment-box'))} wireCommentBox(first, { names: [], onSend: () => {} });
  const area = first.querySelector('textarea');
  area.focus(); await wait();
  const open = first.dataset.state;
  root.activeElement.blur(); await wait();
  return [open, first.dataset.state];`,
  'open,rest',
);
await gives(
  'photo attachment in a shadow root: the focus goes to the next photo',
  '<div></div>',
  `${SHADE(markup('photo-attachment').repeat(2))}
  root.querySelectorAll('.ui-photo-attachment').forEach((p) => wirePhotoAttachment(p, { say: () => {} }));
  const [one, two] = root.querySelectorAll('.ui-button[data-icon="only"]');
  one.focus(); one.click();
  const next = root.activeElement === two;
  two.click();
  return [next, document.activeElement === el];`,
  'true,true',
);
for (const [name, wiring] of [
  ['date-picker', "wireInlineCalendar(of('.ui-inline-calendar')); wireDatePicker(el);"],
  ['time-picker', 'wireTimePicker(el);'],
] as const)
  await gives(
    `${name}: taken out of the page, open or closed, it leaves nothing listening to the window's size`,
    picker(name),
    `${LISTENING}
    try {
      ${wiring}
      const closed = ears.size;
      of('[popovertarget]').click(); await wait();
      const open = ears.size > 0;
      el.remove();
      dispatchEvent(new Event('resize'));
      return [closed, open, ears.size];
    } finally { deaf(); }`,
    '0,true,0',
  );

/* the same parts on a page with the registry: what that page wrote itself is kept */
const registry = await build({
  stdin: {
    contents: `import { UI } from './src/lib/ui/ui'; import './src/lib/ui/topics'; UI.init(document.body);`,
    resolveDir: ROOT,
  },
  bundle: true,
  write: false,
  format: 'iife',
});
const own = await browser.newPage();
own.on('pageerror', (e) => errors.push(e.message));
await own.setContent(
  html(
    PARTS + TOPICS.map(topic).join('\n'),
    `<div class="ui-page">${markup('coupon-field')
      .replace('<div class="ui-coupon-field"', '$& data-code="spring"')
      .replace(/(<span class="ui-help"[^>]*>)[^<]*/, '$1봄 쿠폰을 넣으세요')}${markup(
      'mobile-menu',
    ).replace(
      '<button',
      '<button type="button" aria-expanded="false">찾기</button><button',
    )}${markup('autocomplete').replace(/<li.*<\/li>/s, rowOf('우리 것'))}${markup(
      'command-palette',
    ).replace(
      /<p class="ui-command-palette__group.*?(?=<\/div><div class="ui-command-palette__foot)/s,
      rowOf('우리 일'),
    )}${markup('search-scope', 'ui-search-scope__tabs').replace('<i>13</i>', '<i>99</i>')}</div>`,
  ),
);
await own.evaluate(
  `window.nodes = ['.ui-autocomplete .ui-opt', '.ui-command-palette .ui-opt', '.ui-search-scope__tabs i'].map((css) => document.querySelector(css).firstChild)`,
);
await own.addScriptTag({ content: registry.outputFiles[0]!.text });
const couponHelp = own.locator('.ui-coupon-field .ui-help');
const lines = [await couponHelp.textContent()];
await own.locator('.ui-coupon-field input').fill('x');
await own.locator('.ui-coupon-field input').press('Enter');
await own.locator('.ui-coupon-field input').fill('xy');
lines.push(await couponHelp.textContent());
await ok(
  String(lines) === '봄 쿠폰을 넣으세요,견본 코드 SPRING',
  `coupon field in the registry: its own line, and after an error its own code (${lines})`,
);
await own.locator('.demo-web-nav-burger').click();
await ok(
  async () =>
    (await own.locator('.ui-mobile-menu').isVisible()) &&
    (await own.getByRole('button', { name: '찾기' }).count()) === 1,
  'mobile menu in the registry: another button before the menu button stays as it is',
);

await ok(
  async () =>
    (await own.locator('.ui-autocomplete .ui-opt').allTextContents()).join() === '우리 것' &&
    (await own.locator('.ui-command-palette .ui-opt').allTextContents()).join() === '우리 일' &&
    (await own.locator('.ui-search-scope__tabs i').first().textContent()) === '99',
  'search parts in the registry: the rows and the numbers of the page stay until something is typed',
);
await ok(
  await own.evaluate<boolean>('nodes.every((x) => x.isConnected)'),
  'search parts in the registry: they are the very ones, with the listeners the page gave them',
);

await ok(!errors.length, `no error in the page: ${errors}`);

await browser.close();
process.exit(end() ? 0 : 1);
