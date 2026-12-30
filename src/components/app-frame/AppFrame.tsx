import { useEffect, useId, useRef, type HTMLAttributes, type ReactNode } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/navigation.css';
import { aboveKeyboard } from '../../lib/ui/above-keyboard';
import { cx, dataProps } from '../../lib/ui/react';

/** 앱 틀 (App frame): the window of a program or a web screen. It fills the window and only the screen (and a column
    that runs long) scrolls. The screen and the aside stack what is put in them in a column, a role gap apart, so a page
    needs no layout code; a StickyHeader put first in the screen is its title row.
    Two forms (`form`): the PC form is the rail, the side column, the top bar over the screen and the aside; the phone
    form is the top bar, the one screen and the tab bar at the bottom, and shows no rail, side column or aside (the page
    puts the list or the detail into the screen, with a BackNavigation first in the top bar a level down). `auto`
    switches between them at `--screen-pc-from`, in CSS alone. On a phone the frame keeps clear of the notch and the
    rounded corners when the page's viewport meta has `viewport-fit=cover`.
    While a phone's keyboard is up the frame is as high as what is still seen: a detail panel's pinned foot and a comment
    box at the screen's end stand over the keyboard, and the tab bar stays behind it.
    What stays in view while the screen scrolls (the head of a group) is placed by the roles `--screen-pad-top` and
    `--screen-pad` (docs/ui.md, "Three levels of value").
    With `skipLink="true"` a link is the first thing in the frame, so the first thing the keyboard reaches; it is not
    seen until then, and pressing it moves the focus to the screen (`main`), past the rail, the side column and the
    top bar. Off by default: a frame without it is drawn exactly as before.
    With `ground="recessed"` the window is one grey ground with no line on it, and only what is open is a white sheet:
    the screen, or, where the screen holds a SplitView with the same `ground`, one pane of that. On a phone the sheet is
    the whole window; a screen with nothing open (the list) says `sheet="none"` and is grey. The tab bar, the rail and
    the side menu in it follow by themselves.
    Registry: `app-frame` in src/lib/ui/topics/navigation.ts. */
export interface AppFrameProps extends HTMLAttributes<HTMLDivElement> {
  /** The form: `pc` (the default), `phone`, or `auto` (phone below `--screen-pc-from`, PC from it up). */
  form?: 'pc' | 'phone' | 'auto';
  /** A column at the right, `--screen-aside` wide, filled with `asideContent`. PC form only. */
  aside?: 'none' | 'right';
  /** An icon rail at the far left, filled with `railContent` (a TabBar with `side="left"`): `--screen-rail` wide, wider
      for a rail with names (`labels="true"`). PC form only. With `tablet` it is the tablet's form of the navigation: in
      the `auto` form it stands from 600 to 1279px of the window in place of the side column and the aside; below is the
      phone form, above the side column without a rail. Give it the places of the `tabBar`, with names. */
  rail?: 'false' | 'true' | 'tablet';
  /** A screen that fills the frame to its edges (a board, a map, a column that scrolls by itself): no inner margin, no
      gap, and the screen holds still. What stands last in it takes the height that is left and scrolls; what floats
      over the screen (a dialog, a toast) may be written after it. */
  fullBleed?: 'false' | 'true';
  /** What the window lies on: `page`, the white page with hairlines between its parts; `recessed`, one grey
      ground without lines, on which only what is open is a sheet; `panels`, the same ground, where the side column and
      what the screen holds (Boxes, a framed KanbanBoard) are panels that lie apart. Left out, the look decides: the one
      with edges (`neobrutalism`) draws the panels, every other the page. */
  ground?: 'page' | 'recessed' | 'panels';
  /** On the recessed ground, whether the screen is the sheet (`screen`, the default) or lies on the grey (`none`: a list
      screen, nothing open). A screen that holds a SplitView with `ground="recessed"` needs neither: the pane that one
      names is the sheet. */
  sheet?: 'screen' | 'none';
  /** The side column (`--screen-side` wide): the places of the program, a nav. PC form only. Not drawn when not given;
      the screen then takes its room. */
  side?: ReactNode;
  /** The top bar over the screen; on a phone, the screen's sticky header. Not drawn when not given; the screen then
      reaches the top. */
  topBar?: ReactNode;
  /** Where the top bar stands: in `both` forms (the default), or in the phone form alone (`phone`), where the side column
      says the same on a wide window. What a wide window needs is then not put in the bar alone. */
  topBarIn?: 'both' | 'phone';
  /** The column at the right, shown with `aside="right"`. */
  asideContent?: ReactNode;
  /** The icon rail, shown with `rail` `true` or `tablet`. */
  railContent?: ReactNode;
  /** What a screen reader calls the side column; by default '곳', the catalogue's name. */
  sideLabel?: string;
  /** What a screen reader calls the aside; by default '자세히', the catalogue's name. */
  asideLabel?: string;
  /** The tab bar at the bottom of the phone form (a TabBar with `side="bottom"`); not drawn with `form="pc"`. */
  tabBar?: ReactNode;
  /** A link first in the frame that takes the keyboard's focus to the screen; hidden until it is focused. */
  skipLink?: 'false' | 'true';
  /** The skip link's words; by default '본문으로 건너뛰기', the catalogue's. */
  skipLabel?: string;
  /** The screen. */
  children?: ReactNode;
}

/** Whether a slot was filled. Only `undefined`, `null`, a boolean and `''` count as not given: an empty fragment, an
    empty array or a component that renders nothing still draws its column or bar, and `0` is drawn as "0". */
const given = (node: ReactNode): boolean =>
  node !== undefined && node !== null && typeof node !== 'boolean' && node !== '';

export function AppFrame({
  form = 'pc',
  aside = 'none',
  rail = 'false',
  fullBleed = 'false',
  ground,
  sheet = 'screen',
  side,
  topBar,
  topBarIn = 'both',
  asideContent,
  railContent,
  tabBar,
  skipLink = 'false',
  skipLabel = '본문으로 건너뛰기',
  sideLabel = '곳',
  asideLabel = '자세히',
  children,
  className,
  ...rest
}: AppFrameProps) {
  const screenId = useId();
  const screen = useRef<HTMLElement>(null);
  // the frame is found by its screen: a `ref` in `rest` is the caller's
  useEffect(() => aboveKeyboard(screen.current!.parentElement!), []);
  const skip = skipLink === 'true';
  return (
    <div
      className={cx('ui-app-frame', className)}
      {...dataProps({ form, aside, rail })}
      {...(fullBleed === 'true' ? { 'data-full-bleed': 'true' } : {})}
      {...(ground ? { 'data-ground': ground } : {})}
      {...(ground === 'recessed' && sheet === 'none' ? { 'data-sheet': sheet } : {})}
      {...(topBarIn === 'phone' ? { 'data-top-bar-in': topBarIn } : {})}
      {...(skip ? { 'data-skip-link': 'true' } : {})}
      {...rest}
    >
      {skip && (
        <a
          className="ui-app-frame__skip"
          href={`#${screenId}`}
          onClick={(e) => {
            // the focus moves; the page's address stays as it is
            e.preventDefault();
            screen.current?.focus();
          }}
        >
          {skipLabel}
        </a>
      )}
      {rail !== 'false' && <div className="ui-app-frame__rail">{railContent}</div>}
      {given(side) && (
        <nav className="ui-app-frame__side" aria-label={sideLabel || undefined}>
          {side}
        </nav>
      )}
      {given(topBar) && <header className="ui-app-frame__top">{topBar}</header>}
      <main
        ref={screen}
        className="ui-app-frame__screen"
        {...(skip ? { id: screenId, tabIndex: -1 } : {})}
      >
        {children}
      </main>
      {aside === 'right' && (
        <aside className="ui-app-frame__aside" aria-label={asideLabel || undefined}>
          {asideContent}
        </aside>
      )}
      {form !== 'pc' && <div className="ui-app-frame__tab-bar">{tabBar}</div>}
    </div>
  );
}
