import {
  useId,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type HTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/navigation.css';
import { cx, dataProps } from '../../lib/ui/react';

/** One tab: its key and its label (the label may hold a badge with a count). */
export interface TopTab {
  id: string;
  label: ReactNode;
  /** More attributes for the tab's button (a `data-*` mark, a handler run before the tab is picked). */
  tabProps?: ButtonHTMLAttributes<HTMLButtonElement> & Record<`data-${string}`, string | undefined>;
}

/** 탭 (Tabs): titles in a row over one panel; pressing a title changes the panel. Registry: `top-tabs` in
    src/lib/ui/topics/navigation.ts. */
export interface TopTabsProps extends HTMLAttributes<HTMLDivElement> {
  type?: 'underline' | 'boxed';
  /** A shown state of the second tab, for pictures; on a live screen hover and focus come from CSS. */
  state?: 'default' | 'hover' | 'focus';
  /** The tabs, in order. */
  tabs: TopTab[];
  /** The current tab's id. Given, the tabs are controlled; left out, they keep their own, starting at
      `defaultSelected` or the first tab. */
  selected?: string;
  defaultSelected?: string;
  /** Called with the id of the tab pressed or reached with the arrow keys. */
  onSelectedChange?: (id: string) => void;
  /** What the row of tabs is called, for a screen reader (the tablist's aria-label). */
  listLabel?: string;
  /** The panel of the current tab. */
  children?: ReactNode;
}

export function TopTabs({
  type = 'underline',
  state = 'default',
  tabs,
  selected,
  defaultSelected,
  onSelectedChange,
  listLabel,
  children,
  className,
  ...rest
}: TopTabsProps) {
  const base = useId();
  const [own, setOwn] = useState(defaultSelected ?? tabs[0]?.id);
  const current = selected ?? own;
  const list = useRef<HTMLDivElement>(null);
  const at = Math.max(
    0,
    tabs.findIndex((t) => t.id === current),
  );
  const pick = (i: number, focus = false) => {
    const t = tabs[i];
    if (!t) return;
    if (selected === undefined) setOwn(t.id);
    onSelectedChange?.(t.id);
    if (focus) list.current?.querySelectorAll<HTMLButtonElement>('[role=tab]')[i]?.focus();
  };
  /* the arrow keys move to the next or previous tab and open it, round the ends */
  const keys = (e: KeyboardEvent<HTMLDivElement>) => {
    const k = ({ ArrowRight: 1, ArrowLeft: -1 } as Record<string, number>)[e.key];
    if (!k || !tabs.length) return;
    e.preventDefault();
    pick((at + k + tabs.length) % tabs.length, true);
  };
  return (
    <div className={cx('ui-top-tabs', className)} {...dataProps({ type, state })} {...rest}>
      <div
        ref={list}
        className="ui-top-tabs__list"
        role="tablist"
        aria-label={listLabel}
        onKeyDown={keys}
      >
        {tabs.map((t, i) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`${base}-t${i}`}
            aria-controls={i === at ? `${base}-p` : undefined}
            aria-selected={i === at}
            tabIndex={i === at ? 0 : -1}
            {...t.tabProps}
            onClick={(e) => {
              t.tabProps?.onClick?.(e);
              pick(i);
            }}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div
        className="ui-top-tabs__panel"
        role="tabpanel"
        id={`${base}-p`}
        aria-labelledby={`${base}-t${at}`}
      >
        {children}
      </div>
    </div>
  );
}
