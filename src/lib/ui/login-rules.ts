/* login-rules.ts: what the sign-in parts say about what is typed, shared by their registry behaviour (behaviours/login/)
   and their React components (login-form, password-strength). No DOM. */

const MAIL = /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/;

/** What is wrong with a mail address, or ''. */
export const mailError = (text: string): string => {
  const v = text.trim();
  return !v
    ? '메일을 적어 주세요'
    : !v.includes('@')
      ? '@가 빠졌습니다'
      : !MAIL.test(v)
        ? '주소를 마저 적어 주세요'
        : '';
};

/** What a person signs in with: a mail address or an id. */
export type LoginIdentity = 'email' | 'id';

/** What is wrong with each field of a sign-in, '' where nothing is. With an id both fields only have to be filled: how
    an id and its password must look is the product's own rule, and its answer comes from the server. */
export const loginErrors = (
  identity: LoginIdentity,
  login: string,
  password: string,
): { login: string; password: string } => ({
  login: identity === 'id' ? (login.trim() ? '' : '아이디를 적어 주세요') : mailError(login),
  password: !password
    ? '비밀번호를 적어 주세요'
    : identity !== 'id' && password.length < 8
      ? '8자 이상 적어 주세요'
      : '',
});

/** Whether a sign-in was sent with a field left empty: a form that says it once (`empty`) answers with LOGIN_REFUSAL. */
export const leftEmpty = (login: string, password: string): boolean => !(login.trim() && password);

/** The one line about both fields: what the server's refusal says in the samples, and an empty field where the form says
    it once (`empty`). It does not say which field is wrong. */
export const LOGIN_REFUSAL: Record<LoginIdentity, string> = {
  email: '메일 또는 비밀번호가 맞지 않습니다',
  id: '아이디 또는 비밀번호가 맞지 않습니다',
};

/** What a strong password has: a key, its words, and whether a password has it. */
export const PASSWORD_RULES: [string, string, (v: string) => boolean][] = [
  ['length', '8자 이상', (v) => v.length >= 8],
  ['letter', '영문', (v) => /[A-Za-z]/.test(v)],
  ['digit', '숫자', (v) => /\d/.test(v)],
  ['symbol', '기호', (v) => /[!-/:-@[-`{-~]/.test(v)],
];

export type PasswordLevel = 'empty' | 'weak' | 'fair' | 'good' | 'strong';

/** Each level's word and how many of the four bars it fills. */
export const PASSWORD_LEVELS: Record<PasswordLevel, [string, number]> = {
  empty: ['입력 전', 0],
  weak: ['약함', 1],
  fair: ['보통', 2],
  good: ['좋음', 3],
  strong: ['강함', 4],
};

/** How strong a password is: a short one is weak whatever it is made of; from eight characters on, every kind adds a
    bar. */
export const passwordLevel = (v: string): PasswordLevel => {
  if (!v) return 'empty';
  const n = PASSWORD_RULES.filter((r) => r[2](v)).length;
  if (v.length < 8 || n < 2) return 'weak';
  return n === 4 ? 'strong' : n === 3 ? 'good' : 'fair';
};
