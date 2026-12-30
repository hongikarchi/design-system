// @vitest-environment node
/// <reference types="node" />
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { expect, test } from 'vitest';

// A project without React takes the behaviour of one part (issue #429): the file of its name in src/lib/ui/ or its
// behaviours/<topic>/ and these few, no registry, no sample and no React. Imported, it does nothing: `document` is not
// there in this test.

const FLOAT = ['dom', 'float', 'hang-side', 'press-focus'];
const DATE_POP = ['above-keyboard', 'behaviours/date/date-pop', 'beside-opener'];
const CALENDAR = ['behaviours/date/first-draw', 'days', 'dom', 'icons'];
const SAYS = ['dom', 'icons', 'messages', 'over-tab-bar'];
const LAYER = ['above-keyboard', 'dom', 'layer', 'refused-field', 'second-press'];

test.each([
  ['select', 'wireSelect', [...FLOAT, 'above-keyboard', 'uncut-list']],
  ['menu', 'wireMenu', [...FLOAT, 'menu-start']],
  ['tabs', 'wireTabs', ['dom']],
  ['radios', 'wireRadios', ['dom']],
  ['pick', 'wirePick', ['dom']],
  ['layer', 'wireLayers', ['above-keyboard', 'dom', 'refused-field', 'second-press']],
  ['messages', 'toast', ['dom', 'icons', 'over-tab-bar']],
  ['behaviours/form/checkbox', 'wireCheckbox', ['dom']],
  ['behaviours/form/radio', 'wireRadio', ['dom', 'radio-keys']],
  ['behaviours/form/slider', 'wireSlider', ['dom']],
  ['behaviours/form/number-stepper', 'wireNumberStepper', ['dom']],
  ['behaviours/form/number-field', 'wireNumberField', ['dom', 'icons', 'number-text']],
  ['behaviours/form/file-upload', 'wireFileUpload', ['dom', 'dropped-files', 'icons']],
  ['behaviours/form/color-picker', 'wireColorPicker', [...FLOAT, 'hsv']],
  [
    'behaviours/date/date-field',
    'wireDateField',
    [
      'above-keyboard',
      'days',
      'dom',
      'icons',
      'layer',
      'press-keeps',
      'refused-field',
      'second-press',
    ],
  ],
  ['behaviours/date/date-picker', 'wireDatePicker', [...DATE_POP, 'days', 'dom']],
  ['behaviours/date/date-range-picker', 'wireDateRangePicker', [...DATE_POP, 'days', 'dom']],
  ['behaviours/date/inline-calendar', 'wireInlineCalendar', CALENDAR],
  ['behaviours/date/month-picker', 'wireMonthPicker', CALENDAR],
  ['behaviours/date/month-view', 'wireMonthView', CALENDAR],
  ['behaviours/date/time-picker', 'wireTimePicker', [...DATE_POP, ...FLOAT]],
  ['behaviours/date/week-strip', 'wireWeekStrip', CALENDAR],
  ['behaviours/date/wheel-picker', 'wireWheelPicker', ['dom']],
  [
    'behaviours/content/comment-box',
    'wireCommentBox',
    ['above-keyboard', 'dom', 'hang-side', 'mention', 'uncut-list'],
  ],
  ['behaviours/content/file-path', 'wireFilePath', ['copy', ...SAYS, 'topics/content-path']],
  ['behaviours/content/markdown-view', 'wireMarkdownView', ['dom']],
  ['behaviours/content/photo-attachment', 'wirePhotoAttachment', SAYS],
  ['behaviours/content/photo-viewer', 'wirePhotoViewer', ['dom', 'photo-steps']],
  ['behaviours/feedback/banner', 'wireBanner', ['dom']],
  ['behaviours/feedback/popover', 'wirePopover', FLOAT],
  ['behaviours/form/answer-group', 'wireAnswerGroup', ['dom']],
  ['behaviours/login/biometric-prompt', 'wireBiometricPrompt', ['dom', 'icons']],
  ['behaviours/login/login-form', 'wireLoginForm', ['dom', 'icons', 'login-rules']],
  ['behaviours/login/masked-value', 'wireMaskedValue', ['dom']],
  ['behaviours/login/masked-value', 'wireMaskedValueByPage', ['dom']],
  ['behaviours/login/otp-input', 'wireOtpInput', ['dom']],
  ['behaviours/login/password-field', 'wirePasswordField', ['dom', 'icons']],
  ['behaviours/login/password-strength', 'wirePasswordStrength', ['dom', 'login-rules']],
  ['behaviours/login/remember-me', 'wireRememberMe', ['dom']],
  ['behaviours/login/social-login', 'wireSocialLogin', ['dom']],
  ['behaviours/login/terms-consent', 'wireTermsConsent', ['dom']],
  ['behaviours/checkout/add-to-cart', 'wireAddToCart', ['dom', 'icons']],
  ['behaviours/checkout/cart-item', 'wireCartItem', ['behaviours/checkout/won', 'dom']],
  ['behaviours/checkout/checkout-steps', 'wireCheckoutSteps', ['dom']],
  ['behaviours/checkout/coupon-field', 'wireCouponField', ['dom', 'icons']],
  ['behaviours/checkout/option-picker', 'wireOptionPicker', ['dom']],
  ['behaviours/checkout/order-confirmation', 'wireOrderConfirmation', ['copy', ...SAYS]],
  ['behaviours/checkout/price-summary', 'wirePriceSummary', ['behaviours/checkout/won', 'dom']],
  ['behaviours/checkout/product-card', 'wireProductCard', ['dom']],
  ['behaviours/code/diff-view', 'wireDiffView', ['dom']],
  ['behaviours/code/git-graph', 'wireGitGraph', ['dom']],
  ['behaviours/content/comment-fold', 'wireCommentFold', ['dom', 'fold']],
  ['behaviours/feedback/coach-tour', 'wireCoachTour', ['dom']],
  ['behaviours/feedback/tooltips', 'wireTooltips', ['dom']],
  ['behaviours/form/char-count', 'wireCharCount', ['dom']],
  ['behaviours/form/check-all', 'wireCheckAll', ['dom']],
  ['behaviours/indicators/active-indicator', 'wireActiveIndicator', ['dom']],
  ['behaviours/layout/split-view', 'wireSplitView', ['divider', 'dom', 'tabs-row']],
  ['behaviours/list-views/carousel', 'wireCarousel', ['dom']],
  ['behaviours/list-views/checklist', 'wireChecklist', ['dom']],
  ['behaviours/list-views/consent-list', 'wireConsentList', ['dom']],
  ['behaviours/list-views/dependency-map', 'wireDependencyMap', ['dependency', 'dom']],
  [
    'behaviours/list-views/grouped-list',
    'wireGroupedList',
    ['dom', 'dropped-files', 'sticky-head'],
  ],
  ['behaviours/list-views/tree-view', 'wireTreeView', ['dom', 'tree-keys']],
  ['behaviours/loading/button-loading', 'wireButtonLoading', ['dom']],
  ['behaviours/loading/top-loading-bar', 'wireTopLoadingBar', ['dom']],
  ['behaviours/navigation/app-frame', 'wireAppFrame', ['above-keyboard', 'dom']],
  ['behaviours/navigation/infinite-scroll', 'wireInfiniteScroll', ['dom']],
  ['behaviours/navigation/pagination', 'wirePagination', ['dom']],
  ['behaviours/navigation/sticky-header', 'wireStickyHeader', ['dom']],
  ['behaviours/onboarding/hotspot', 'wireHotspot', FLOAT],
  ['behaviours/onboarding/permission-priming', 'wirePermissionPriming', ['dom']],
  ['behaviours/onboarding/personalization', 'wirePersonalization', ['dom']],
  ['behaviours/onboarding/product-tour', 'wireProductTour', ['dom']],
  ['behaviours/onboarding/setup-checklist', 'wireSetupChecklist', ['dom']],
  ['behaviours/onboarding/template-picker', 'wireTemplatePicker', ['dom']],
  ['behaviours/onboarding/walkthrough', 'wireWalkthrough', ['dom']],
  [
    'behaviours/rating/emoji-reactions',
    'wireEmojiReactions',
    [...FLOAT, 'count-words', 'icons', 'menu-start'],
  ],
  ['behaviours/rating/like-button', 'wireLikeButton', ['count-words', 'dom']],
  ['behaviours/rating/nps-scale', 'wireNpsScale', ['dom']],
  ['behaviours/rating/rating-distribution', 'wireRatingDistribution', ['dom']],
  ['behaviours/rating/rating-prompt', 'wireRatingPrompt', ['dom']],
  ['behaviours/rating/review-card', 'wireReviewCard', ['count-words', 'dom']],
  ['behaviours/rating/star-rating', 'wireStarRating', ['dom']],
  ['behaviours/rating/thumbs-rating', 'wireThumbsRating', ['dom']],
  ['behaviours/search/autocomplete', 'wireAutocomplete', ['behaviours/search/match', 'dom']],
  [
    'behaviours/search/command-palette',
    'wireCommandPalette',
    ['behaviours/search/match', 'icons', ...LAYER],
  ],
  ['behaviours/search/filter-chips', 'wireFilterChips', ['dom']],
  ['behaviours/search/recent-searches', 'wireRecentSearches', SAYS],
  ['behaviours/search/search-bar', 'wireSearchBar', ['dom']],
  ['behaviours/search/search-row', 'wireSearchRow', ['dom']],
  ['behaviours/search/search-scope', 'wireSearchScope', ['dom']],
  ['behaviours/search/sort-control', 'wireSortControl', ['dom']],
  ['behaviours/share/access-level', 'wireAccessLevel', ['dom']],
  ['behaviours/share/collaborator-avatars', 'wireCollaboratorAvatars', FLOAT],
  ['behaviours/share/copy-link', 'wireCopyLink', ['copy', 'press-keeps', ...SAYS]],
  ['behaviours/share/embed-code', 'wireEmbedCode', ['copy', ...SAYS]],
  ['behaviours/share/invite-field', 'wireInviteField', ['dom', 'icons']],
  [
    'behaviours/share/share-sheet',
    'wireShareSheet',
    ['copy', 'icons', 'messages', 'over-tab-bar', ...LAYER],
  ],
  ['behaviours/web-nav/language-switcher', 'wireLanguageSwitcher', ['dom']],
  ['behaviours/web-nav/mega-menu', 'wireMegaMenu', FLOAT],
  ['behaviours/web-nav/mobile-menu', 'wireMobileMenu', ['dom', 'icons']],
  ['behaviours/web-nav/utility-nav', 'wireUtilityNav', ['dom']],
])('%s.ts gives %s and stands on few files', async (name, given, others) => {
  const files = new Set([name]); // the loop goes on over what it adds
  for (const file of files)
    for (const [, to] of fs
      .readFileSync(`src/lib/ui/${file}.ts`, 'utf8')
      .matchAll(/(?:from|import) '([^']+)'/g))
      files.add(path.posix.join(path.posix.dirname(file), to!));
  expect([...files].sort()).toEqual([name, ...others].sort());

  expect(globalThis.document).toBeUndefined();
  const url = pathToFileURL(`src/lib/ui/${name}.ts`).href;
  const module = (await import(/* @vite-ignore */ url)) as Record<string, unknown>;
  expect(module[given]).toBeTypeOf('function');
});

test('the rows of the command palette carry their id, and a group that is not all here says so', async () => {
  const { commandRows } = await import('../src/lib/ui/behaviours/search/command-palette');
  const row = (id: string | undefined, group: string) => ({
    id,
    group,
    label: '평면도',
    glyph: 'file',
    keys: '',
    said: '',
  });
  const html = commandRows([row('n', '북'), row('s', '남')], '', 'list', [
    { group: '북', status: 'searching' },
    { group: '메일', status: 'failed', text: '<b>없음</b>' },
  ]);
  expect([...html.matchAll(/data-id="(\w+)"/g)].map((m) => m[1])).toEqual(['n', 's']);
  expect(html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ')).toBe(
    ' 북 평면도 찾는 중 남 평면도 메일 &lt;b&gt;없음&lt;/b&gt; ',
  );
  // as before without them
  expect(commandRows([row(undefined, '북')], '', 'list')).not.toMatch(/data-id|__status/);
  expect(commandRows([], '', 'list')).toContain('맞는 명령이 없습니다');
});

test('above-keyboard.ts and icons.ts import nothing: a project takes them alone', () => {
  for (const file of ['above-keyboard', 'icons'])
    expect(fs.readFileSync(`src/lib/ui/${file}.ts`, 'utf8')).not.toMatch(
      /^import|^export .* from /m,
    );
});
