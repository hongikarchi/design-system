// @vitest-environment node
/// <reference types="node" />
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { expect, test } from 'vitest';

// A project without React takes the behaviour of one part (issue #429): the file of its name in src/lib/ui/ or its
// behaviours/<topic>/ and these few, no registry, no sample and no React. Imported, it does nothing: `document` is not
// there in this test.

const FLOAT = ['dom', 'float', 'press-focus'];
const DATE_POP = ['above-keyboard', 'behaviours/date/date-pop', 'beside-opener'];
const CALENDAR = ['behaviours/date/first-draw', 'days', 'dom', 'icons'];

test.each([
  ['select', 'wireSelect', [...FLOAT, 'uncut-list']],
  ['menu', 'wireMenu', FLOAT],
  ['tabs', 'wireTabs', ['dom']],
  ['radios', 'wireRadios', ['dom']],
  ['pick', 'wirePick', ['dom']],
  ['layer', 'wireLayers', ['above-keyboard', 'dom', 'refused-field', 'second-press']],
  ['messages', 'toast', ['dom', 'icons']],
  ['behaviours/form/checkbox', 'wireCheckbox', ['dom']],
  ['behaviours/form/slider', 'wireSlider', ['dom']],
  ['behaviours/form/number-stepper', 'wireNumberStepper', ['dom']],
  ['behaviours/form/number-field', 'wireNumberField', ['dom', 'icons', 'number-text']],
  ['behaviours/form/file-upload', 'wireFileUpload', ['dom', 'dropped-files', 'icons']],
  ['behaviours/form/color-picker', 'wireColorPicker', FLOAT],
  ['behaviours/date/date-field', 'wireDateField', ['days', 'dom', 'icons']],
  ['behaviours/date/date-picker', 'wireDatePicker', [...DATE_POP, 'days', 'dom']],
  ['behaviours/date/date-range-picker', 'wireDateRangePicker', [...DATE_POP, 'days', 'dom']],
  ['behaviours/date/inline-calendar', 'wireInlineCalendar', CALENDAR],
  ['behaviours/date/month-picker', 'wireMonthPicker', CALENDAR],
  ['behaviours/date/month-view', 'wireMonthView', CALENDAR],
  ['behaviours/date/time-picker', 'wireTimePicker', [...DATE_POP, ...FLOAT]],
  ['behaviours/date/week-strip', 'wireWeekStrip', CALENDAR],
  ['behaviours/date/wheel-picker', 'wireWheelPicker', ['dom']],
  ['behaviours/content/comment-box', 'wireCommentBox', ['dom', 'mention']],
  [
    'behaviours/content/file-path',
    'wireFilePath',
    ['copy', 'dom', 'icons', 'messages', 'topics/content-path'],
  ],
  ['behaviours/content/markdown-view', 'wireMarkdownView', ['dom']],
  ['behaviours/content/photo-attachment', 'wirePhotoAttachment', ['dom', 'icons', 'messages']],
  ['behaviours/content/photo-viewer', 'wirePhotoViewer', ['dom']],
  ['behaviours/feedback/banner', 'wireBanner', ['dom']],
  ['behaviours/feedback/popover', 'wirePopover', FLOAT],
  ['behaviours/form/answer-group', 'wireAnswerGroup', ['dom']],
  ['behaviours/login/biometric-prompt', 'wireBiometricPrompt', ['dom', 'icons']],
  ['behaviours/login/login-form', 'wireLoginForm', ['dom', 'icons', 'login-rules']],
  ['behaviours/login/masked-value', 'wireMaskedValue', ['dom']],
  ['behaviours/login/otp-input', 'wireOtpInput', ['dom']],
  ['behaviours/login/password-field', 'wirePasswordField', ['dom', 'icons']],
  ['behaviours/login/password-strength', 'wirePasswordStrength', ['dom', 'login-rules']],
  ['behaviours/login/remember-me', 'wireRememberMe', ['dom']],
  ['behaviours/login/social-login', 'wireSocialLogin', ['dom']],
  ['behaviours/login/terms-consent', 'wireTermsConsent', ['dom']],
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

test('above-keyboard.ts and icons.ts import nothing: a project takes them alone', () => {
  for (const file of ['above-keyboard', 'icons'])
    expect(fs.readFileSync(`src/lib/ui/${file}.ts`, 'utf8')).not.toMatch(
      /^import|^export .* from /m,
    );
});
