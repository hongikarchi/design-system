import { expect, test } from 'vitest';
import { pastComma, plainNumber, rangeError, refusal, showNumber, tidyNumber } from './number-text';

test('digits are grouped by threes and the caret stays after the same digit', () => {
  expect(tidyNumber('1234567', 7, 0, '')).toEqual({ text: '1,234,567', caret: 9, refused: '' });
  expect(tidyNumber('12,9480', 4, 0, '12,480')).toEqual({ text: '129,480', caret: 3, refused: '' });
  expect(tidyNumber('012,480', 1, 0, '12,480')).toEqual({ text: '12,480', caret: 0, refused: '' });
  expect(tidyNumber('１２３', 3, 0, '')).toEqual({ text: '123', caret: 3, refused: '' });
});

test('an entry that is not a whole number is refused and the text stays', () => {
  expect(tidyNumber('12,4x80', 5, 0, '12,480')).toEqual({
    text: '12,480',
    caret: 4,
    refused: '숫자만 쓸 수 있습니다',
  });
  expect(refusal('12.5', 0)).toBe('정수만 쓸 수 있습니다');
  expect(refusal('-5', 0)).toBe('0보다 작을 수 없습니다');
  expect(refusal('-5', -100)).toBe('');
  expect(tidyNumber('-1000', 5, -5000, '').text).toBe('-1,000');
});

test('limits, the plain number and the comma keys', () => {
  expect(rangeError('1,250,000', 0, 1000000)).toBe('1,000,000보다 클 수 없습니다');
  expect(rangeError('-200', -100, 0)).toBe('-100보다 작을 수 없습니다');
  expect(rangeError('', 0, 10)).toBe('');
  expect(plainNumber('12,480')).toBe(12480);
  expect(plainNumber('-')).toBeNull();
  expect(showNumber(12480.7)).toBe('12,480');
  expect(showNumber(1e21)).toBe('1,000,000,000,000,000,000,000');
  expect(pastComma('12,480', 2, 'Delete')).toBe(3);
  expect(pastComma('12,480', 3, 'Backspace')).toBe(2);
  expect(pastComma('12,480', 4, 'Backspace')).toBeNull();
});
