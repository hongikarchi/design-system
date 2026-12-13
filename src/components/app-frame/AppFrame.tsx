import type { HTMLAttributes, ReactNode } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/navigation.css';
import { cx, dataProps } from '../../lib/ui/react';

/** 앱 틀 (App frame): the window of a program. It fills the window: the side column the full height, the top bar over
    the screen, and only the screen (and a column that runs long) scrolls. The screen and the aside stack what is put
    in them in a column, a role gap apart, so a page needs no layout code; a StickyHeader put first in the screen is
    its title row. Registry: `app-frame` in src/lib/ui/topics/navigation.ts. */
export interface AppFrameProps extends HTMLAttributes<HTMLDivElement> {
  /** A column at the right, `--screen-aside` wide, filled with `asideContent`. */
  aside?: 'none' | 'right';
  /** The side column (`--screen-side` wide): the places of the program, a nav. */
  side?: ReactNode;
  /** The top bar over the screen. */
  topBar?: ReactNode;
  /** The column at the right, shown with `aside="right"`. */
  asideContent?: ReactNode;
  /** The screen. */
  children?: ReactNode;
}

export function AppFrame({
  aside = 'none',
  side,
  topBar,
  asideContent,
  children,
  className,
  ...rest
}: AppFrameProps) {
  return (
    <div className={cx('ui-app-frame', className)} {...dataProps({ aside })} {...rest}>
      <nav className="ui-app-frame__side">{side}</nav>
      <header className="ui-app-frame__top">{topBar}</header>
      <main className="ui-app-frame__screen">{children}</main>
      {aside === 'right' && <aside className="ui-app-frame__aside">{asideContent}</aside>}
    </div>
  );
}
