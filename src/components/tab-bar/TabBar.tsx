import { useState, type HTMLAttributes } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/feedback.css';
import '../../lib/ui/topics/navigation.css';
import { cx, dataProps, uiIcon } from '../../lib/ui/react';

/** One place of the bar: its key, its name, its line icon (a name of src/lib/ui/icons.ts) and whether it carries
    the dot that says something new is there. */
export interface TabBarItem {
  id: string;
  label: string;
  icon: string;
  badge?: boolean;
}

/** 탭 바 (Tab bar): the three or four big places of an app, always in sight; a row at the bottom of a phone or a
    rail at the left of a window. Registry: `tab-bar` in src/lib/ui/topics/navigation.ts. Without words (`labels`
    `false`, and always on the left rail) each place is named by its `aria-label` and `title`. */
export interface TabBarProps extends Omit<HTMLAttributes<HTMLElement>, 'children'> {
  labels?: 'true' | 'false';
  /** Whether the dot is drawn on the places marked `badge`; by default, whether any place is marked. */
  badge?: 'false' | 'true';
  side?: 'bottom' | 'left';
  /** The places, in order. */
  items: TabBarItem[];
  /** The current place's id. Given, the bar is controlled; left out, it keeps its own, starting at
      `defaultSelected` or the first place. */
  selected?: string;
  defaultSelected?: string;
  /** Called with the id of the place pressed. */
  onSelectedChange?: (id: string) => void;
  /** What the bar is called, for a screen reader. */
  'aria-label'?: string;
}

export function TabBar({
  labels = 'true',
  badge,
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
  const dots = badge ?? (items.some((t) => t.badge) ? 'true' : 'false');
  const bare = labels === 'false' || side === 'left'; /* a rail has no room for words */
  return (
    <nav
      className={cx('ui-tab-bar', className)}
      {...dataProps({ labels, badge: dots, side })}
      aria-label={name}
      {...rest}
    >
      {items.map((t) => (
        <button
          key={t.id}
          type="button"
          className="ui-tab-bar__item"
          aria-current={t.id === current ? 'page' : undefined}
          aria-label={bare ? t.label : undefined}
          title={bare ? t.label : undefined}
          onClick={() => {
            if (selected === undefined) setOwn(t.id);
            onSelectedChange?.(t.id);
          }}
        >
          {uiIcon(t.icon)}
          {dots === 'true' && t.badge && (
            <span className="ui-badge ui-tab-bar__badge" data-type="dot"></span>
          )}
          {!bare && <span>{t.label}</span>}
        </button>
      ))}
    </nav>
  );
}
