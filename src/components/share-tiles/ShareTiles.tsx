import { useLayoutEffect, type CSSProperties, type HTMLAttributes } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/charts.css';
import { moveMark } from '../../lib/ui/figures';
import { useOneStop } from '../../lib/ui/one-stop';
import { cx, dataProps } from '../../lib/ui/react';
import { placeTiles, shareFigure, type ShareGiven } from '../../lib/ui/share-figure';
import { FigureTable } from '../table/FigureTable';
import { Tooltip } from '../tooltip/Tooltip';

/** 몫 네모 (Share tiles): which is the large part of a whole of 5 to 12 parts. One rectangle cut into tiles whose areas are
    the amounts, the largest first, each with its name, amount and share. A tile with no room for its words has a number,
    and a list under the tiles says the rest. A small change of the amounts moves no tile to another place. Up to four
    parts are a `split-bar`, amounts close to one another `rank-bars`.
    Each tile says its amount in full on hover, on focus and on a tap; the arrow keys go from one to the next. With
    `href` a part is a link, in its tile and, where the tile has no room for its name, in the list.
    Registry: `share-tiles` in src/lib/ui/topics/charts.ts. */
export interface ShareTilesProps
  extends Omit<HTMLAttributes<HTMLDivElement>, 'children'>, ShareGiven {
  /** What the whole is, for a screen reader (한 달에 쓴 돈). */
  label: string;
  /** `plain`: no patterns, the parts are told by colour alone; the theme value `--figure-pattern: 0` says so for a whole
      product. High contrast keeps them. */
  fill?: 'pattern' | 'plain';
  /** `fill` takes the height of the place it stands in, down to what can be read. */
  height?: 'own' | 'fill';
  /** With `height="fill"`, for a low place: the tiles go down to 6rem, not to 14rem. More of them are then named in the
      list, as many as have room, and the last row says how many more there are (외 3개). */
  low?: boolean;
  /** `table`: the same figures as a table, every part in full, also those gathered in 그 밖. A page puts a
      SegmentedControl (차트, 표) in the panel's head and gives its value here. */
  view?: 'chart' | 'table';
}

export function ShareTiles({
  label,
  parts,
  unit,
  mark: given,
  limit,
  digits,
  amounts,
  lead,
  fill,
  height,
  low,
  view = 'chart',
  className,
  onKeyDown,
  ...others
}: ShareTilesProps) {
  const { tiles, mark, none, unknown, table } = shareFigure({
    parts,
    unit,
    mark: given,
    limit,
    digits,
    amounts,
    lead,
  });
  const root = useOneStop();
  useLayoutEffect(() => placeTiles(root.current!));
  const filled = height === 'fill' ? height : undefined;
  if (view === 'table')
    return (
      <div
        ref={root}
        className={cx('ui-share-tiles', className)}
        {...dataProps({ height: filled, view })}
        onKeyDown={onKeyDown}
        {...others}
      >
        <FigureTable label={label} {...table} />
      </div>
    );
  return (
    <div
      ref={root}
      className={cx('ui-share-tiles', className)}
      {...dataProps({
        height: filled,
        fill: fill === 'plain' ? fill : undefined,
        low: low ? 'true' : undefined,
        lead: lead === 'share' ? lead : undefined,
      })}
      onKeyDown={(e) => {
        onKeyDown?.(e);
        moveMark(e);
      }}
      {...others}
    >
      <div className="ui-share-tiles__body">
        {tiles.length > 0 && (
          <ul className="ui-share-tiles__tiles" aria-label={label}>
            {tiles.map((t, i) => {
              const Tile = t.href === undefined ? 'span' : 'a';
              return (
                <li
                  key={t.name}
                  {...dataProps({ words: t.words, marked: t.marked ? 'true' : undefined })}
                  style={
                    {
                      '--_x': t.x,
                      '--_y': t.y,
                      '--_w': t.w,
                      '--_h': t.h,
                      '--_part': t.part,
                    } as CSSProperties
                  }
                >
                  <Tile
                    className="ui-share-tiles__tile ui-tooltip-anchor"
                    data-category={t.category}
                    {...(Tile === 'a' ? { href: t.href } : { role: 'img' })}
                    aria-label={t.said.replaceAll('\n', ', ')}
                    tabIndex={i ? -1 : 0}
                  >
                    <span className="ui-share-tiles__words">
                      <b>{t.name}</b>
                      {t.amount && <span>{t.amount}</span>}
                      <span>{t.share}</span>
                    </span>
                    <i className="ui-share-tiles__number">{t.number}</i>
                    <Tooltip>{t.said}</Tooltip>
                  </Tile>
                </li>
              );
            })}
          </ul>
        )}
        <ul className="ui-share-tiles__list">
          {tiles.map((t) => (
            <li
              key={t.name}
              className="ui-share-tiles__row"
              data-words={t.words}
              hidden={t.words === 'full'}
              aria-hidden="true"
            >
              <i className="ui-share-tiles__sign" data-category={t.category}>
                {t.number}
              </i>
              <b>
                {t.href === undefined ? (
                  t.name
                ) : (
                  <a href={t.href} tabIndex={-1}>
                    {t.name}
                  </a>
                )}
              </b>
              <span>{t.listed}</span>
            </li>
          ))}
          {low && filled && (
            <li className="ui-share-tiles__row" data-more="" hidden aria-hidden="true" />
          )}
          {none.map((words) => (
            <li key={words} className="ui-share-tiles__row" data-none="">
              {words}
            </li>
          ))}
          {mark && (
            <li className="ui-share-tiles__row" aria-hidden="true">
              <i className="ui-share-tiles__sign" data-marked="true" />
              {mark}
            </li>
          )}
        </ul>
        {unknown && <p className="ui-share-tiles__unknown">{unknown}</p>}
      </div>
    </div>
  );
}
