import type { HTMLAttributes, ReactNode } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/login.css';
import { cx, dataProps } from '../../lib/ui/react';

/** 한 단 틀 (Single-column frame): the frame of a screen that does one thing, such as signing in, signing up, a new
    password, joining a project or allowing an AI. One column `--screen-column` wide, centred, set down from the top by
    12% of the window's height on a wide screen and 6% on a phone; what is put in it is stacked a role gap apart, so a
    page needs no layout code. The page itself scrolls (a phone's keyboard may cover the column).
    Two forms (`form`): `pc`, `phone` (a button takes a finger's height, `--size-hit-touch`), or `auto` (phone below
    `--screen-pc-from`, in CSS alone). On a phone the frame keeps clear of the notch when the page's viewport meta has
    `viewport-fit=cover`.
    Registry: `single-column-frame` in src/lib/ui/topics/login.ts. */
export interface SingleColumnFrameProps extends HTMLAttributes<HTMLDivElement> {
  /** The form: `pc` (the default), `phone`, or `auto` (phone below `--screen-pc-from`, PC from it up). */
  form?: 'pc' | 'phone' | 'auto';
  /** What stands at the window's top over the column: a Banner (no connection). It takes its height from the window's, so
      a short screen still does not scroll. Not drawn when not given. */
  banner?: ReactNode;
  /** The product's own mark over the title: an `<img>` or an `<svg>`, drawn `--size-logo` high. Give it its name
      (`alt`), or an empty one when the title says it. */
  logo?: ReactNode;
  /** Who is signed in, on a screen after signing in: the name, at the end of the logo's row. One too long is cut with an
      ellipsis; the logo keeps its size. Not drawn when not given. */
  account?: ReactNode;
  /** The button beside that name: a small Button that signs out (로그아웃). Not drawn when not given. */
  accountAction?: ReactNode;
  /** One quiet line close over the title (프로젝트 초대). Not drawn when not given. */
  kicker?: ReactNode;
  /** The screen's title, drawn first as its `h1` (로그인, 가입). Not drawn when not given. */
  heading?: ReactNode;
  /** A line under the column's content, such as the way to the other screen (처음이면 가입하기). Not drawn when not
      given. */
  foot?: ReactNode;
  /** The column: a LoginForm, the fields of a sign-up, a consent. */
  children?: ReactNode;
}

/** Whether a slot was filled: `undefined`, `null`, a boolean and `''` count as not given, as in AppFrame. */
const given = (node: ReactNode): boolean =>
  node !== undefined && node !== null && typeof node !== 'boolean' && node !== '';

export function SingleColumnFrame({
  form = 'pc',
  banner,
  logo,
  account,
  accountAction,
  kicker,
  heading,
  foot,
  children,
  className,
  ...rest
}: SingleColumnFrameProps) {
  const mark = given(logo) && <div className="ui-single-column-frame__logo">{logo}</div>;
  return (
    <div className={cx('ui-single-column-frame', className)} {...dataProps({ form })} {...rest}>
      {given(banner) && <div className="ui-single-column-frame__banner">{banner}</div>}
      <main className="ui-single-column-frame__column">
        {given(account) || given(accountAction) ? (
          <div className="ui-single-column-frame__top">
            {mark}
            <div className="ui-single-column-frame__account">
              {given(account) && <span className="ui-single-column-frame__name">{account}</span>}
              {accountAction}
            </div>
          </div>
        ) : (
          mark
        )}
        {given(kicker) && <p className="ui-single-column-frame__kicker">{kicker}</p>}
        {given(heading) && <h1 className="ui-single-column-frame__heading">{heading}</h1>}
        {children}
        {given(foot) && <p className="ui-single-column-frame__foot">{foot}</p>}
      </main>
    </div>
  );
}
