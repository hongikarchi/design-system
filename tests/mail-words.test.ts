import { expect, test } from 'vitest';
import { mailWords } from '../scripts/check/mail-words';

/* an invented domain: the repository itself is packed and looked through, this file included */
const found = (text: string) =>
  [...text.matchAll(mailWords(['kim@office.example'], 'www.office.example'))].length > 0;

test.each([
  'www.office.example',
  'web: "www.office.example",',
  '<text>www.office.example</text>',
  'It is www.office.example.',
])('the web address alone may be given out: %s', (text) => expect(found(text)).toBe(false));

test.each([
  'kim@office.example',
  'lee@office.example',
  'lee@www.office.example',
  'office.example',
  'https://office.example',
  'mail.office.example',
  'nas.www.office.example',
  'wwww.office.example',
  'www.office.example.kr',
  'https://www.office.example/private',
  'www.office.example:8080',
  'www.office.example and kim@office.example',
])('anything else on the domain is found: %s', (text) => expect(found(text)).toBe(true));
