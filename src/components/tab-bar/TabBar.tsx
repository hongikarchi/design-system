import { useState, type HTMLAttributes, type MouseEvent } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/feedback.css';
import '../../lib/ui/topics/navigation.css';
import { cx, dataProps, uiIcon } from '../../lib/ui/react';

/** One place of the bar: its key, its name, its line icon (a name of src/lib/ui/icons.ts) and, with the bar's
    `badge` on, its mark: `true` draws the dot that says something new is there, a number draws a count of what
    waits there. The other props go to the place's own element: with `href` it is a link (`<a>`), otherwise a
    button; `onClick`, `aria-*`, `data-*` and the rest are written on it. */
export interface TabBarItem extends Omit<HTMLAttributes<HTMLElement>, 'id' | 'children'> {
  id: string;
  label: string;
  icon: string;
  badge?: boolean | number;
  /** Where the place leads: the item is drawn as a link. */
  href?: string;
  target?: string;
  rel?: string;
  [data: `data-${string}`]: string | number | boolean | undefined;
}

/** 탭 바 (Tab bar): the three or four big places of an app, always in sight; a row at the bottom of a phone or a
    rail at the left of a window. Registry: `tab-bar` in src/lib/ui/topics/navigation.ts. Without words (`labels`
    `false`, and always on the left rail) each place is named by its `aria-label` (with its count) and `title`. */
export interface TabBarProps extends Omit<HTMLAttributes<HTMLElement>, 'children'> {
  labels?: 'true' | 'false';
  /** `true` draws each place's mark: the dot on the places marked `badge: true`, the count on those given a number. */
  badge?: 'false' | 'true';
  side?: 'bottom' | 'left';
  /** The places, in order. */
  items: TabBarItem[];
  /** The current place's id. Given, the bar is controlled; left out, it keeps its own, starting at
      `defaultSelected` or the first place. */
  selected?: string;
  defaultSelected?: string;
  /** Called with the id of the place pressed, after the place's own `onClick`. */
  onSelectedChange?: (id: string) => void;
  /** What the bar is called, for a screen reader. */
  'aria-label'?: string;
}

export function TabBar({
  labels = 'true',
  badge = 'false',
  side = 'bottom',
  items,
  selected,
  defaultSelected,
  onSelectedChange,
  className,
  'aria-label': name = '주 메뉴',
  ...rest
}: TabBarProps) {
  const [own, setOwn] = useState(defaultSelected ?? items[0]?.id);
  const current = selected ?? own;
  const bare = labels === 'false' || side === 'left'; /* a rail has no room for words */
  return (
    <nav
      className={cx('ui-tab-bar', className)}
      {...dataProps({ labels, badge, side })}
      aria-label={name}
      {...rest}
    >
      {items.map(
        ({ id, label, icon, badge: mark, href, className: itemClass, onClick, ...props }) => {
          const on = badge === 'true' ? mark : undefined;
          const count = typeof on === 'number' && on > 0 ? on : undefined;
          const shared = {
            className: cx('ui-tab-bar__item', itemClass),
            'aria-current': id === current ? ('page' as const) : undefined,
            /* without words the count is said in the place's name */
            'aria-label': bare ? (count ? `${label} ${count}` : label) : undefined,
            title: bare ? label : undefined,
            onClick: (e: MouseEvent<HTMLElement>) => {
              onClick?.(e);
              if (selected === undefined) setOwn(id);
              onSelectedChange?.(id);
            },
            ...props,
          };
          const inside = (
            <>
              {uiIcon(icon)}
              {on === true && <span className="ui-badge ui-tab-bar__badge" data-type="dot"></span>}
              {count && (
                <span className="ui-badge ui-tab-bar__badge" data-type="count">
                  {count}
                </span>
              )}
              {!bare && <span>{label}</span>}
            </>
          );
          return href !== undefined ? (
            <a key={id} href={href} {...shared}>
              {inside}
            </a>
          ) : (
            <button key={id} type="button" {...shared}>
              {inside}
            </button>
          );
        },
      )}
    </nav>
  );
}
