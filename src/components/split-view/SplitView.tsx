import {
  createElement,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type HTMLAttributes,
  type ReactNode,
} from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/layout.css';
import { wireDivider } from '../../lib/ui/divider';
import { cx, dataProps } from '../../lib/ui/react';
import { wireTabsRow } from '../../lib/ui/tabs-row';

/** 스플릿 뷰 (Split view): a wide screen in two panes side by side, each scrolling on its own, with one bar over both.
    One pane is the narrow one (`narrow`): it is `width` wide and gives way first, down to `least`, while the other
    keeps `otherLeast`; `narrow="none"` gives both the same. With `resizable="true"` the bar between them is dragged or
    moved with the arrow keys; Home is the pane's own width, End its widest.
    On a phone one pane is seen at a time, the one `show` names; the page puts a BackNavigation in it, in a SplitAlone
    where two panes need none.
    It fills what holds it: put alone in an AppFrame's screen it runs to the edges and the screen holds still.
    With `panes="one"` it is the same frame on a screen that is not divided (a board over the whole width, a screen
    with nothing in it yet): the same bar over the one pane `start`, so the bar stays where it is when a screen is
    divided and when it is not.
    With `ground="recessed"`, in an AppFrame that has it too, the bar and the panes lie on one grey ground without lines
    and only the opened thing's pane (`sheet`) is a white sheet; on a phone that pane is the whole screen in white.
    With `ground="panels"`, as an AppFrame's of the same name, each pane is a panel with its own edge on the grey ground.
    Registry: `split-view` in src/lib/ui/topics/layout.ts. */
export interface SplitViewProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** How many panes there are: `two` (the default), or `one`, where `start` takes the whole width, `end` is not drawn
      and what is said of two panes (`narrow`, `resizable`, `show` and the widths) does nothing. */
  panes?: 'two' | 'one';
  /** Which pane is the narrow one. */
  narrow?: 'start' | 'end' | 'none';
  /** Whether the bar between the panes is moved. Not with `narrow="none"`. */
  resizable?: 'false' | 'true';
  /** Which form is drawn: `auto` (the default) is one pane below `--screen-pc-from`, two from it up; `place` measures
      the place it stands in and not the window: two panes from 672px, one below. There the narrow pane is two fifths of
      the place, at most `width`, until it is moved. */
  form?: 'auto' | 'pc' | 'phone' | 'place';
  /** The pane seen where there is one. Both stay on the page, so what was typed and scrolled to is kept. */
  show?: 'start' | 'end';
  /** What the bar looks like: `default`, or `page`, the title bar of a page: the name at the title size, the bar's parts
      nearer each other, and as high as an AppFrame's `topBar` is with a control in it (buttons may be of size `m`). */
  bar?: 'default' | 'page';
  /** `large`: the name at the headline size, as a PageHeader's, 1.7 times the text or more: the title of a whole screen. */
  scale?: 'default' | 'large';
  /** Where the tabs stand: `below` gives them a line of their own under the name in the phone form; `beside` keeps them
      on the name's line in every form. Where there is no room for both, the name is cut and the tabs scroll sideways.
      Buttons with words leave little of a phone's line: give them an icon alone there. */
  tabsPlace?: 'below' | 'beside';
  /** What the bar and the panes lie on: `page`, the white page with hairlines; `recessed`, one grey ground
      without lines, as an AppFrame's of the same name; `panels`, the same ground, on which each pane is a panel with an
      edge, apart from the other. Left out, the look decides, as for an AppFrame. */
  ground?: 'page' | 'recessed' | 'panels';
  /** On the recessed ground, the pane that is the white sheet: the one with what is open. `none` where nothing is. With
      `panes="one"` the one pane is, unless `none`. */
  sheet?: 'end' | 'start' | 'none';
  /** The narrow pane's width in pixels, 480 by default. Moved by the user, it is kept here until this changes. */
  width?: number;
  /** The narrow pane is never narrower than this: 320 by default, 300 with `form="place"`. */
  least?: number;
  /** Nor wider than this, when it is moved. */
  most?: number;
  /** The other pane keeps this much as long as the narrow one can still give way: 384 by default, 372 with
      `form="place"`. */
  otherLeast?: number;
  /** Called with the new width when a move is over, so the page can keep it. */
  onWidthChange?: (width: number) => void;
  /** What a screen reader calls the bar between the panes. */
  dividerLabel?: string;
  /** What stands in the bar before the name: a logo, an icon-only Button (size `s`) that opens a list. */
  leading?: ReactNode;
  /** The bar over the panes: what the screen is, its tabs (TopTabs with `panel="none"`, in no other element) and its
      buttons (size `s`). */
  heading?: ReactNode;
  headingLevel?: 1 | 2 | 3;
  tabs?: ReactNode;
  actions?: ReactNode;
  /** The notices of the whole screen, between the bar and the panes: a Banner, or several under one another, in no
      other element. Once nothing is left of them their place is gone too. */
  banner?: ReactNode;
  /** The two panes: SplitPanes. */
  start?: ReactNode;
  end?: ReactNode;
}

/** Whether a slot was filled: `undefined`, `null`, a boolean and `''` count as not given, as in AppFrame. */
const given = (node: ReactNode): boolean =>
  node != null && typeof node !== 'boolean' && node !== '';

export function SplitView({
  panes = 'two',
  narrow = 'start',
  resizable = 'false',
  form = 'auto',
  show = 'start',
  bar = 'default',
  scale = 'default',
  tabsPlace = 'below',
  ground,
  sheet = 'end',
  width = 480,
  least = form === 'place' ? 300 : 320,
  most = 720,
  otherLeast = form === 'place' ? 372 : 384,
  onWidthChange,
  dividerLabel = '두 칸의 너비',
  leading,
  heading,
  headingLevel = 2,
  tabs,
  actions,
  banner,
  start,
  end,
  className,
  style,
  ...rest
}: SplitViewProps) {
  const root = useRef<HTMLDivElement>(null);
  const divider = useRef<HTMLSpanElement>(null);
  const tabsBox = useRef<HTMLDivElement>(null);
  const [asked, setAsked] = useState({ width, from: width, moved: false });
  if (asked.from !== width) setAsked({ width, from: width, moved: false });
  const one = panes === 'one';
  const moves = resizable === 'true' && narrow !== 'none' && !one;
  const at = Math.round(Math.max(least, Math.min(most, asked.width)));

  // the listeners are put on once; they read what is true now
  const live = useRef({ narrow, width, least, most, otherLeast, onWidthChange, moved: at });
  useEffect(() => {
    live.current = { narrow, width, least, most, otherLeast, onWidthChange, moved: at };
  });
  useEffect(() => {
    if (!moves || !divider.current) return;
    const way = narrow === 'end' ? -1 : 1;
    /** As wide as it is drawn: the window may have no room for what was asked. */
    const drawn = () =>
      root.current?.querySelector(`:scope > [data-side="${narrow}"]`)?.getBoundingClientRect()
        .width ?? live.current.moved;
    const set = (v: number, moved = true) => {
      const l = live.current;
      const sides = root.current?.querySelectorAll(':scope > [data-side]') ?? [];
      const both = [...sides].reduce((sum, e) => sum + e.getBoundingClientRect().width, 0);
      const room = both - l.otherLeast;
      const to = Math.round(Math.max(l.least, Math.min(l.most, room, v)));
      l.moved = to;
      setAsked((a) => ({ ...a, width: to, moved }));
    };
    return wireDivider(divider.current, {
      now: drawn,
      set,
      perPixel: () => way,
      step: 16 * way,
      home: () => set(live.current.width, false),
      end: () => set(live.current.most),
      done: () => live.current.onWidthChange?.(live.current.moved),
    });
  }, [moves, narrow]);
  const beside = tabsPlace === 'beside' && tabs != null;
  useEffect(() => {
    if (beside && tabsBox.current) return wireTabsRow(tabsBox.current);
  }, [beside]);

  const barred = given(leading) || heading != null || tabs != null || actions != null;
  return (
    <div
      ref={root}
      className={cx('ui-split-view', className)}
      {...dataProps({ panes, narrow, resizable, form, show, bar, scale, 'tabs-place': tabsPlace })}
      {...(ground ? { 'data-ground': ground } : {})}
      {...(ground === 'recessed' && sheet !== 'end' ? { 'data-sheet': sheet } : {})}
      style={
        {
          '--_width': form === 'place' && !asked.moved ? `min(40%, ${at}px)` : `${at}px`,
          '--_least': `${least}px`,
          '--_other': `${otherLeast}px`,
          ...style,
        } as CSSProperties
      }
      {...rest}
    >
      {barred && (
        <header className="ui-split-view__bar">
          {given(leading) && <div className="ui-split-view__leading">{leading}</div>}
          {heading != null &&
            createElement(`h${headingLevel}`, { className: 'ui-split-view__heading' }, heading)}
          {tabs != null && (
            <div ref={tabsBox} className="ui-split-view__tabs">
              {tabs}
            </div>
          )}
          {actions != null && <div className="ui-split-view__actions">{actions}</div>}
        </header>
      )}
      {given(banner) && <div className="ui-split-view__banner">{banner}</div>}
      {start}
      {moves && (
        <span
          ref={divider}
          className="ui-split-view__divider"
          role="separator"
          tabIndex={0}
          aria-orientation="vertical"
          aria-label={dividerLabel}
          aria-valuemin={least}
          aria-valuemax={most}
          aria-valuenow={at}
        />
      )}
      {!one && end}
    </div>
  );
}

/** What is seen only where a SplitView shows one pane: in `leading` the way back to the list (a DetailPanel's own
    close button is then left out there), in a pane in short what the other one says. */
export function SplitAlone({ children }: { children?: ReactNode }) {
  return <div className="ui-split-view__alone">{children}</div>;
}

/** One pane of a SplitView: a head and a foot that stay, and what is between them, which scrolls. Name it with
    `aria-label`. A DetailPanel may be its whole content: it then has its own head and foot. */
export interface SplitPaneProps extends HTMLAttributes<HTMLElement> {
  side: 'start' | 'end';
  /** Stays at the top: the pane's name, a search field, a BackNavigation on a phone. */
  head?: ReactNode;
  /** At the end of the head: the menu of what the pane shows, a DropdownMenu (`align="end"`) with a Kebab of size `s` as
      its trigger. A head that is a PageHeader has a place of its own for it (`actions`). */
  menu?: ReactNode;
  /** Stays at the bottom: a CommentBox, buttons. */
  foot?: ReactNode;
}

export function SplitPane({
  side,
  head,
  menu,
  foot,
  children,
  className,
  ...rest
}: SplitPaneProps) {
  return (
    <section className={cx('ui-split-view__pane', className)} data-side={side} {...rest}>
      {(head != null || given(menu)) && (
        <header className="ui-split-view__head">
          {head}
          {given(menu) && <div className="ui-split-view__menu">{menu}</div>}
        </header>
      )}
      <div className="ui-split-view__body">{children}</div>
      {foot != null && <footer className="ui-split-view__foot">{foot}</footer>}
    </section>
  );
}
