import {
  cloneElement,
  isValidElement,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type AnchorHTMLAttributes,
  type ButtonHTMLAttributes,
  type KeyboardEvent,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
} from 'react';
import { Fragment } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/web-nav.css';
import { besideOpener, type Beside } from '../../lib/ui/beside-opener';
import { menuStart } from '../../lib/ui/menu-start';
import { escapeOutside } from '../../lib/ui/press-focus';
import { cx, dataProps, uiIcon } from '../../lib/ui/react';
import { hangWhereRoom } from '../../lib/ui/hang-side';

type State = 'closed' | 'open';

/** 드롭다운 메뉴 (Dropdown menu): a trigger that opens a short list under it; its items are DropdownMenuItems.
    Registry: `dropdown-menu` in src/lib/ui/topics/web-nav.ts. */
export interface DropdownMenuProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'type'> {
  /** Whether the list is open. Given, the menu is controlled; left out, it keeps its own state. */
  state?: State;
  /** The first value of `state` when the menu keeps its own state. */
  defaultState?: State;
  /** Called with the new value when the menu opens or closes. */
  onStateChange?: (state: State) => void;
  /** Text (or a fragment) is the label of the menu bar's trigger, drawn with its chevron as the registry does. An
      element (a Kebab, for the actions of a row) is the trigger itself and must be a button: the menu adds its press,
      aria-haspopup and aria-expanded, and its list opens in the top layer (a popover placed by the trigger, as the
      registry's mi-pop does), so a scrolling frame around the row (a table) does not cut it. */
  trigger?: ReactNode;
  /** Which edge of the trigger the list lines up with; `end` for a trigger at the end of a row. */
  align?: 'start' | 'end';
  /** The list's name for assistive technology. */
  menuLabel?: string;
  /** The items: DropdownMenuItems. */
  children?: ReactNode;
}

const items = (panel: HTMLElement | null) =>
  panel ? Array.from(panel.querySelectorAll<HTMLElement>('[role^=menuitem]')) : [];

export function DropdownMenu({
  state,
  defaultState = 'closed',
  onStateChange,
  trigger,
  align = 'start',
  menuLabel,
  children,
  className,
  onClick,
  onKeyDown,
  ...rest
}: DropdownMenuProps) {
  const [own, setOwn] = useState<State>(defaultState);
  const shown = state ?? own;
  const open = shown === 'open';
  const root = useRef<HTMLSpanElement>(null);
  const panel = useRef<HTMLSpanElement>(null);
  const beside = useRef<Beside>(null);
  const focusOnOpen = useRef<'first' | 'last'>(null); // its end where nothing is chosen
  const custom = isValidElement(trigger) && trigger.type !== Fragment;

  const set = (next: State, focusTrigger = false) => {
    if (state === undefined) setOwn(next);
    onStateChange?.(next);
    if (focusTrigger) root.current?.querySelector<HTMLElement>('[aria-haspopup]')?.focus();
  };

  /* while open: a press outside closes it, and Escape wherever the focus is; a list in the top layer also closes when
     the page under it scrolls */
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => {
      if (root.current && !e.composedPath().includes(root.current)) set('closed'); // in a shadow root the target is its host
    };
    const scrolled = (e: Event) => {
      if (!beside.current?.stays(e)) away(e);
    };
    const moved = (e: Event) => {
      if (!beside.current?.stays(e)) set('closed');
    };
    const endEscape = escapeOutside(panel.current!, (back) => set('closed', back));
    document.addEventListener('pointerdown', away);
    if (custom) {
      addEventListener('scroll', scrolled, true);
      addEventListener('resize', moved);
    }
    return () => {
      endEscape();
      document.removeEventListener('pointerdown', away);
      removeEventListener('scroll', scrolled, true);
      removeEventListener('resize', moved);
    };
  });

  /* a list in the top layer: shown and hidden with the state, and placed under its trigger (as mi-pop places it); one in
     its trigger's box opens over it where only there is room */
  useLayoutEffect(() => {
    const el = panel.current;
    if (!custom && open) return hangWhereRoom(el!);
    if (!custom || !el?.showPopover) return;
    if (!open) {
      if (el.matches(':popover-open')) el.hidePopover();
      return;
    }
    el.showPopover();
    const opener = root.current!.querySelector<HTMLElement>('[aria-haspopup]')!;
    return (beside.current = besideOpener(opener, el)).end;
  }, [open, custom, align]);

  /* opened by the keyboard or a press: an item takes the focus */
  useEffect(() => {
    if (open && focusOnOpen.current)
      menuStart(panel.current!, focusOnOpen.current === 'last')?.focus({ preventScroll: true });
    focusOnOpen.current = null;
  }, [open]);

  const triggerProps = {
    ...rest,
    'aria-haspopup': 'menu' as const,
    'aria-expanded': open,
    onClick: (e: MouseEvent<HTMLButtonElement>) => {
      onClick?.(e);
      focusOnOpen.current = open ? null : 'first';
      set(open ? 'closed' : 'open');
    },
    onKeyDown: (e: KeyboardEvent<HTMLButtonElement>) => {
      onKeyDown?.(e);
      if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && !open) {
        e.preventDefault();
        focusOnOpen.current = e.key === 'ArrowUp' ? 'last' : 'first';
        set('open');
      }
    },
  };

  const triggerEl = custom ? (
    cloneElement(trigger as ReactElement<Record<string, any>>, {
      ...triggerProps,
      onClick: (e: MouseEvent<HTMLButtonElement>) => {
        (trigger as ReactElement<Record<string, any>>).props.onClick?.(e);
        triggerProps.onClick(e);
      },
    })
  ) : (
    <button type="button" className="ui-gnb__item" {...triggerProps}>
      {trigger}
      {uiIcon('chevron-down')}
    </button>
  );

  return (
    <span ref={root} className={cx('ui-dropdown-menu', className)} {...dataProps({ state: shown })}>
      {triggerEl}
      <span
        ref={panel}
        className="ui-float"
        role="menu"
        {...(menuLabel ? { 'aria-label': menuLabel } : {})}
        {...(align === 'end' ? { 'data-align': 'end' } : {})}
        {...(custom
          ? { popover: 'manual' as const }
          : open
            ? { 'data-static': '' }
            : { hidden: true })}
        onKeyDown={(e) => {
          if (e.currentTarget.contains((e.target as Element).closest('dialog'))) return; // one in it closes before it
          const list = items(panel.current);
          const i = list.indexOf(document.activeElement as HTMLElement);
          const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
          if (step) {
            e.preventDefault();
            list[(i + step + list.length) % list.length]?.focus();
          } else if (e.key === 'Home' || e.key === 'End') {
            e.preventDefault();
            list[e.key === 'Home' ? 0 : list.length - 1]?.focus();
          } else if (e.key === 'Escape') {
            e.preventDefault();
            set('closed', true);
          } else if (e.key === 'Tab') set('closed');
        }}
        onClick={(e) => {
          const it = (e.target as HTMLElement).closest('[role^=menuitem]');
          /* a row that is turned on and off leaves the menu open, so its tick is seen to change */
          if (it?.getAttribute('role') === 'menuitemcheckbox') return;
          if (it && it.getAttribute('aria-disabled') !== 'true') set('closed', true);
        }}
      >
        {children}
      </span>
    </span>
  );
}

/** The line between two kinds of items; before the one that removes something. */
export function DropdownMenuDivider() {
  return <span className="ui-sep" role="separator" />;
}

/** One item of a DropdownMenu: a link with `href` (a place to go), otherwise a button (an action of a row). */
export interface DropdownMenuItemProps extends Omit<
  ButtonHTMLAttributes<HTMLButtonElement> & AnchorHTMLAttributes<HTMLAnchorElement>,
  'type'
> {
  /** Where the item goes; left out, the item is a button. */
  href?: string;
  /** The icon before the label. */
  icon?: ReactNode;
  /** `danger` for an action that removes or breaks something; put it last, after a DropdownMenuDivider. */
  tone?: 'danger';
  /** A row that is turned on and off, with a tick while it is on; pressing it leaves the menu open. In a menu of one choice
      give `role="menuitemradio"` and `aria-checked` instead: the menu then opens at the chosen row. */
  checked?: boolean;
  children?: ReactNode;
}

export function DropdownMenuItem({
  href,
  icon,
  tone,
  checked,
  children,
  className,
  ...rest
}: DropdownMenuItemProps) {
  const props = {
    className: cx('ui-opt', className),
    role: checked === undefined ? 'menuitem' : 'menuitemcheckbox',
    ...(checked === undefined ? {} : { 'aria-checked': checked }),
    tabIndex: -1,
    ...(tone ? { 'data-tone': tone } : {}),
  };
  return href !== undefined ? (
    <a href={href} {...props} {...(rest as AnchorHTMLAttributes<HTMLAnchorElement>)}>
      {icon}
      {children}
    </a>
  ) : (
    <button type="button" {...props} {...(rest as ButtonHTMLAttributes<HTMLButtonElement>)}>
      {icon}
      {children}
    </button>
  );
}
