import { useId, useRef, useState, type FormHTMLAttributes, type ReactNode } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/basics.css';
import '../../lib/ui/topics/form.css';
import '../../lib/ui/topics/feedback.css';
import '../../lib/ui/topics/login.css';
import {
  leftEmpty,
  LOGIN_REFUSAL,
  loginErrors,
  type LoginIdentity,
} from '../../lib/ui/login-rules';
import { cx, dataProps, uiIcon } from '../../lib/ui/react';
import { PasswordField } from '../password-field/PasswordField';

/** What a person signs in with: the mail address or the id as typed, without the spaces around it, and the password. */
export interface LoginValues {
  login: string;
  password: string;
}

/** 로그인 폼 (Login form): two fields and the button that signs in. Registry: `login-form` in
    src/lib/ui/topics/login.ts. The fields keep what is typed themselves. On a submit each field is checked
    (src/lib/ui/login-rules.ts), what is wrong is said under it and it takes the focus; when nothing is, `onLogin` is
    called. What the server refuses is the caller's to say, in `refusal`. Inside a SingleColumnFrame it is the
    column of a sign-in screen. */
export interface LoginFormProps extends Omit<FormHTMLAttributes<HTMLFormElement>, 'children'> {
  /** What is typed above the password: a mail address, or an id. With an id the password has the eye that shows it,
      and may be of any length. */
  identity?: LoginIdentity;
  /** How a field left empty is said: `each` under the field, `once` in the one line of a `refusal`, which does not say
      which field is wrong (메일 또는 비밀번호가 맞지 않습니다). With neither empty, what is wrong is said under its
      field. */
  empty?: 'each' | 'once';
  /** `tight` puts the rows a smaller step apart, the button too; `compact` joins the two fields, with their names
      inside them. */
  density?: 'regular' | 'tight' | 'compact';
  /** Worked out: `error` while a field is wrong, `refused` while there is a `refusal` or an empty field is said
      `once`; a given one wins, for pictures. */
  state?: 'default' | 'error' | 'refused';
  /** Why the server refused (아이디 또는 비밀번호가 맞지 않습니다), said under both fields, which are marked wrong: it
      does not say which one is. Take it away in `onChange`, which hears both fields. */
  refusal?: ReactNode;
  /** What the first field holds at first. */
  defaultLogin?: string;
  /** Turns the button off, and with it the Enter key: while the server's answer is awaited, or on a read-only screen. */
  disabled?: boolean;
  /** Called with both values when both fields pass. An `onSubmit` that prevents the default is left to do it all. */
  onLogin?: (values: LoginValues) => void;
}

export function LoginForm({
  identity = 'email',
  empty = 'each',
  density = 'regular',
  state,
  refusal,
  defaultLogin,
  disabled,
  onLogin,
  onSubmit,
  className,
  ...rest
}: LoginFormProps) {
  const id = useId();
  const login = useRef<HTMLInputElement>(null);
  const password = useRef<HTMLInputElement>(null);
  const [wrong, setWrong] = useState({ login: '', password: '' });
  // the tries in a row with a field left empty, said once: each one is a new alert, so it is read out again
  const [blank, setBlank] = useState(0);
  // what was wrong with a mail address says nothing about an id
  const [checked, setChecked] = useState(identity);
  if (checked !== identity) {
    setChecked(identity);
    setWrong({ login: '', password: '' });
    setBlank(0);
  }
  const byId = identity === 'id';
  const compact = density === 'compact';
  const name = byId ? '아이디' : '메일';
  // the last try's own answer: an older refusal does not stand in its place
  const line = empty === 'once' && blank > 0 ? LOGIN_REFUSAL[identity] : refusal;
  const refused = Boolean(line);
  const submit: FormHTMLAttributes<HTMLFormElement>['onSubmit'] = (e) => {
    onSubmit?.(e);
    if (e.defaultPrevented) return;
    e.preventDefault();
    const values = { login: login.current!.value.trim(), password: password.current!.value };
    const found = loginErrors(identity, values.login, values.password);
    const once = empty === 'once' && leftEmpty(values.login, values.password);
    setWrong(once ? { login: '', password: '' } : found);
    setBlank((n) => (once ? n + 1 : 0));
    if (found.login) login.current!.focus();
    else if (found.password) password.current!.focus();
    else onLogin?.(values);
  };
  const say = (field: keyof LoginValues) => (
    <span
      className="ui-inline-error ui-login-form__error"
      id={`${id}-${field}-say`}
      data-type="error"
      aria-live="polite"
      hidden={!wrong[field]}
    >
      {wrong[field] && uiIcon('alert', 's')}
      {wrong[field]}
    </span>
  );
  const input = (field: keyof LoginValues) => ({
    id: `${id}-${field}`,
    'aria-describedby': `${id}-${field}-say${refused ? ` ${id}-refusal` : ''}`,
    'aria-invalid': Boolean(wrong[field]) || refused || undefined,
    // a message leaves as soon as its field is corrected
    onChange: () => {
      setWrong((w) => ({ ...w, [field]: '' }));
      setBlank(0);
    },
  });
  const passwordInput = {
    ...input('password'),
    ref: password,
    name: 'password',
    autoComplete: 'current-password',
  };
  return (
    <form
      noValidate
      className={cx('ui-login-form', className)}
      {...dataProps({
        identity,
        empty,
        density,
        state: state ?? (refused ? 'refused' : wrong.login || wrong.password ? 'error' : 'default'),
      })}
      onSubmit={submit}
      {...rest}
    >
      <div className="ui-login-form__field">
        <label className="ui-label ui-login-form__label" htmlFor={`${id}-login`}>
          {name}
        </label>
        <input
          {...input('login')}
          ref={login}
          className="ui-input ui-login-form__input"
          name={byId ? 'username' : 'mail'}
          type={byId ? 'text' : 'email'}
          placeholder={compact ? name : byId ? undefined : 'name@example.com'}
          defaultValue={defaultLogin}
          autoCapitalize={byId ? 'none' : undefined}
          autoComplete="username"
          spellCheck={false}
        />
        {say('login')}
      </div>
      <div className="ui-login-form__field">
        {byId ? (
          <PasswordField
            {...passwordInput}
            className="ui-login-form__input"
            placeholder={compact ? '비밀번호' : undefined}
          />
        ) : (
          <>
            <label className="ui-label ui-login-form__label" htmlFor={passwordInput.id}>
              비밀번호
            </label>
            <input
              {...passwordInput}
              className="ui-input ui-login-form__input"
              type="password"
              placeholder={compact ? '비밀번호' : '8자 이상'}
              spellCheck={false}
            />
          </>
        )}
        {say('password')}
      </div>
      {refused && (
        <span
          key={blank}
          className="ui-inline-error ui-login-form__refusal"
          id={`${id}-refusal`}
          data-type="error"
          role="alert"
        >
          {uiIcon('alert', 's')}
          {line}
        </span>
      )}
      <button
        type="submit"
        className="ui-button ui-login-form__submit"
        data-variant="primary"
        disabled={disabled}
      >
        로그인
      </button>
    </form>
  );
}
