/* login-form.ts: checks both fields on submit and writes each message beside its field, or, with data-empty="once",
   an empty one as a refusal of both. With data-identity="id" the password stands in a password field, wired on its
   own (wirePasswordField) */
import { $, $$, esc, on, type El } from '../../dom';
import { icon } from '../../icons';
import { leftEmpty, LOGIN_REFUSAL, loginErrors, type LoginIdentity } from '../../login-rules';

export const warn = (text: string) => icon('alert', 's') + esc(text);
/** The line that says a refusal of both fields. */
export const refusal = (id: string, identity: LoginIdentity) =>
  `<span class="ui-inline-error ui-login-form__refusal" id="${id}" data-type="error" role="alert">${warn(LOGIN_REFUSAL[identity])}</span>`;

export function wireLoginForm(
  el: El,
  {
    onLogin,
  }: {
    /** Called with what was typed when nothing is wrong with it: the page signs in. The form itself is never sent:
        left out, it checks the fields and nothing follows. */
    onLogin?: (values: { login: string; password: string }) => void;
  } = {},
): void {
  const [login, password] = $$('.ui-login-form__input', el);
  const say = (input: El, text: string) => {
    const msg = $('.ui-login-form__error', input.closest('.ui-login-form__field') as El);
    if (text) input.setAttribute('aria-invalid', 'true');
    else input.removeAttribute('aria-invalid');
    msg.hidden = !text;
    msg.innerHTML = text ? warn(text) : '';
  };
  /* a refusal is about both fields: it leaves with the next word typed, or the next try */
  const forget = () => {
    if (el.dataset.state !== 'refused') return;
    $('.ui-login-form__refusal', el)?.remove();
    say(login!, '');
    say(password!, '');
    el.dataset.state = 'default';
  };
  on(el, 'submit', (e) => {
    e.preventDefault();
    forget();
    const identity = el.dataset.identity as LoginIdentity;
    const said = loginErrors(identity, login!.value, password!.value);
    const bad = said.login ? login : said.password ? password : null;
    const once = el.dataset.empty === 'once' && leftEmpty(login!.value, password!.value);
    say(login!, once ? '' : said.login);
    say(password!, once ? '' : said.password);
    if (once) {
      for (const input of [login!, password!]) input.setAttribute('aria-invalid', 'true');
      const id = login!.getAttribute('aria-describedby')!.split(' ')[1]!;
      $('.ui-login-form__submit', el)!.insertAdjacentHTML('beforebegin', refusal(id, identity));
    }
    el.dataset.state = once ? 'refused' : bad ? 'error' : 'default';
    if (bad) bad.focus();
    else onLogin?.({ login: login!.value.trim(), password: password!.value });
  });
  /* a message leaves as soon as its field is corrected */
  on(el, 'input', (e) => {
    forget();
    if (e.target.getAttribute('aria-invalid') === 'true') {
      say(e.target, '');
      if (!$('[aria-invalid="true"]', el)) el.dataset.state = 'default';
    }
  });
}
