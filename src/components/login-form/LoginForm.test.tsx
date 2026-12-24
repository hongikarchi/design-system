import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { matchRegistry, normalizeMarkup, registryVariants } from '../../lib/catalog/markup';
import { LoginForm } from './LoginForm';

test('the root matches the registry for the defaults and every single-prop variant', () => {
  // data-ui="login-form" is the hook of UI.init; checking and saying what is wrong are React state here.
  expect(matchRegistry('login-form', (p) => <LoginForm {...p} />, { ignoreData: ['ui'] })).toEqual(
    [],
  );
});

/** Without the hooks, the generated ids and `autocomplete`: the registry's sample turns it off, a real form lets the
    browser fill in the person's own account. React writes no empty `value`. */
const bare = (html: string) =>
  normalizeMarkup(
    html
      .replace(/ data-ui="[^"]*"/g, '')
      .replace(/ (id|for|aria-describedby|autocomplete)="[^"]*"/gi, '')
      .replace(/ value=""/g, ''),
  );

test('the markup inside is the registry render of every variant but the error', () => {
  // the registry's error variant is a form that was sent; here that is state, reached by a submit
  for (const v of registryVariants('login-form').filter((v) => v.changed.state !== 'error')) {
    const refused = v.changed.state === 'refused' && {
      refusal: '메일 또는 비밀번호가 맞지 않습니다',
      defaultLogin: 'name@example.com',
    };
    expect(bare(renderToStaticMarkup(<LoginForm {...v.changed} {...refused} />))).toBe(
      bare(v.html),
    );
  }
});

test('with an id there is no mail address: a username, and a password with its eye', () => {
  const html = renderToStaticMarkup(<LoginForm identity="id" defaultLogin="studio" />);
  expect(html).toMatch(/<input [^>]*type="text"[^>]*name="username" value="studio"/);
  expect(html).toContain('autoComplete="username"');
  expect(html).toContain('autoComplete="current-password"');
  expect(html).toContain('class="ui-password-field__toggle"');
  expect(html).not.toMatch(/메일|type="email"|8자/);
});

test('a refusal of the server is an alert that names what is wrong of both fields', () => {
  const html = renderToStaticMarkup(
    <LoginForm identity="id" refusal="사용이 중지된 계정입니다. 관리자에게 문의해 주세요." />,
  );
  expect(html).toContain('data-state="refused"');
  expect(html).toMatch(/id="([^"]+)" data-type="error" role="alert"><svg[^]*<\/svg>사용이 중지된/);
  expect(html.match(/<input [^>]*aria-invalid="true"/g)).toHaveLength(2);
  expect(html.match(/aria-describedby="\S+ [^"]+-refusal"/g)).toHaveLength(2);
});

test('turned off, the button takes no press', () => {
  expect(renderToStaticMarkup(<LoginForm disabled />)).toMatch(
    /<button type="submit"[^>]*disabled=""/,
  );
});
