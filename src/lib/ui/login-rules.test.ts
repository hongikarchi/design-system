import { expect, test } from 'vitest';
import { leftEmpty, loginErrors, mailError, passwordLevel } from './login-rules';

test('a mail address is asked for, step by step', () => {
  expect(mailError('  ')).toBe('메일을 적어 주세요');
  expect(mailError('name.example')).toBe('@가 빠졌습니다');
  expect(mailError('name@example')).toBe('주소를 마저 적어 주세요');
  expect(mailError(' name@example.com ')).toBe('');
});

test('with a mail address the password has eight characters or more; with an id both are only filled', () => {
  expect(loginErrors('email', 'name@example.com', 'short')).toEqual({
    login: '',
    password: '8자 이상 적어 주세요',
  });
  expect(loginErrors('id', 'studio', 'short')).toEqual({ login: '', password: '' });
  expect(loginErrors('id', ' ', '')).toEqual({
    login: '아이디를 적어 주세요',
    password: '비밀번호를 적어 주세요',
  });
});

test('a field is left empty when nothing but spaces is in the first, or nothing at all in the password', () => {
  expect(leftEmpty(' ', 'plan2026')).toBe(true);
  expect(leftEmpty('studio', '')).toBe(true);
  expect(leftEmpty('studio', ' ')).toBe(false);
});

test('a short password is weak whatever is in it; then every kind adds a bar', () => {
  expect(
    ['', 'aB3!', '가나다라마바사아', 'planplan', 'plan2026', 'plan-2026!'].map(passwordLevel),
  ).toEqual(['empty', 'weak', 'weak', 'fair', 'good', 'strong']);
});
