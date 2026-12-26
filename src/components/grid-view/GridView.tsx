import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/list-views.css';
import { cx, dataProps } from '../../lib/ui/react';

/** 그리드 뷰 (Grid view): things as tiles of one size, the picture over the name; its tiles are GridViewTiles.
    Registry: `grid-view` in src/lib/ui/topics/list-views.ts. */
export interface GridViewProps extends HTMLAttributes<HTMLDivElement> {
  size?: 'm' | 's';
  /** A shown state of a tile, for pictures; a live tile is selected with GridViewTile's `selected`. */
  state?: 'default' | 'hover' | 'selected';
  /** Whether the tiles have menus, for pictures (no rule reads it); a live tile's is its own `menu`. */
  menu?: 'false' | 'true';
  /** What stands on the content's line at both ends of a row. `tile` (the default): the tile, so a picture starts a
      little further in than the words above it. `picture`: the picture and its name; a tile's ground when it is pointed
      at, pressed or selected goes out of the content by 0.375rem (0.25rem at size `s`), so give the grid that much room
      at its sides, as an AppFrame's screen and a SplitPane do; at size `s` with menus also 0.375rem, since under a
      finger a menu is pressed a little outside its tile. */
  edge?: 'tile' | 'picture';
  /** The tiles: GridViewTiles. */
  children?: ReactNode;
}

export function GridView({
  size = 'm',
  state = 'default',
  menu = 'false',
  edge = 'tile',
  children,
  className,
  ...rest
}: GridViewProps) {
  return (
    <div
      className={cx('ui-grid-view', className)}
      {...dataProps({
        size,
        state,
        menu: menu === 'true' ? menu : undefined,
        edge: edge === 'picture' ? edge : undefined,
      })}
      {...rest}
    >
      {children}
    </div>
  );
}

/** One tile of a GridView: a button with the picture in a hairline frame and the name under it. */
export interface GridViewTileProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** The picture: an <img> or an <svg>, cut to the frame. */
  thumbnail?: ReactNode;
  /** The current tile: written as aria-current="true", as the registry's pick does. */
  selected?: boolean;
  /** A shown state of this tile, for pictures. */
  state?: 'default' | 'hover' | 'selected';
  /** What can be done with this tile: a DropdownMenu (`align="end"`) with a Kebab of size `s` as its trigger, named for
      the tile (`aria-label`, 배치도 메뉴). It lies on the picture's top corner, beside the tile's button and not in it, so
      pressing it does not press the tile; the next Tab stop after the tile. With it the tile stands in a cell of its
      own; the class, the ref and every other attribute stay the button's. For a menu that comes and goes give `false`
      while there is none, not `undefined`: the cell stays, and the tile keeps the focus. */
  menu?: ReactNode;
  /** The name. */
  children?: ReactNode;
}

export function GridViewTile({
  thumbnail,
  selected,
  state = 'default',
  menu,
  children,
  className,
  type = 'button',
  ...rest
}: GridViewTileProps) {
  const tile = (
    <button
      type={type}
      className={cx('ui-grid-view__tile', className)}
      {...(state !== 'default' ? { 'data-state': state } : {})}
      {...(selected ? { 'aria-current': true } : {})}
      {...rest}
    >
      <span className="ui-grid-view__pic">{thumbnail}</span>
      <span className="ui-grid-view__name">{children}</span>
    </button>
  );
  if (menu === undefined) return tile;
  return (
    <div className="ui-grid-view__cell">
      {tile}
      {menu != null && menu !== false && <span className="ui-grid-view__menu">{menu}</span>}
    </div>
  );
}
