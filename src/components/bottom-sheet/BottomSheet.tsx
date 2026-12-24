import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  type ButtonHTMLAttributes,
  type HTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
} from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/feedback.css';
import { cx, dataProps, uiIcon } from '../../lib/ui/react';

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** 바텀시트 (Bottom sheet): a panel that rises from the bottom of a phone screen. Registry: `bottom-sheet` in
    src/lib/ui/topics/feedback.ts. Open is the caller's state: `open` shows it, `onClose` is called by the scrim and
    Escape. It is drawn in place, not in a portal: a `<div role="dialog">` fixed to the bottom of the window over its
    own scrim (feedback.css). On open the focus moves to the first control and stays inside (Tab wraps); on close it
    goes back to where it was. Opened from a spot that fades or clips what is in it (the tools of a `comment-item`), it
    takes `topLayer`. `actions` holds a column of `BottomSheetOption`s; `content` holds a short text. */
export interface BottomSheetProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  type?: 'actions' | 'content';
  open?: boolean;
  onClose?: () => void;
  /** Drawn in the browser's top layer with its scrim, so the spot it stands in neither fades nor clips it. It then
      lies over everything drawn in place, whatever its z-index: a toast or a dialog shown while it is open is under it. */
  topLayer?: boolean;
  /** The title, under the handle; it names the dialog. (The element's own `title` tooltip is not offered.) */
  title?: ReactNode;
  /** The body: `BottomSheetOption`s for `actions`, the text for `content`. */
  children?: ReactNode;
  ref?: Ref<HTMLDivElement>;
}

export function BottomSheet({
  type = 'actions',
  open = false,
  onClose,
  topLayer = false,
  title,
  children,
  className,
  onKeyDown,
  ref,
  ...rest
}: BottomSheetProps) {
  const box = useRef<HTMLDivElement>(null);
  const scrim = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const entered = useRef(false);
  const enter = (sheet: HTMLElement) =>
    (sheet.querySelector<HTMLElement>(FOCUSABLE) ?? sheet).focus();
  /* Shown before the focus moves in: what is not shown takes none. Looked at after every render: a list that moves the
     row it stands in takes it off the page for a moment, and the browser then closes it and drops its focus. */
  useLayoutEffect(() => {
    const sheet = box.current;
    if (!topLayer || !sheet?.showPopover || sheet.matches(':popover-open')) return;
    if (!scrim.current!.matches(':popover-open')) scrim.current!.showPopover();
    sheet.showPopover();
    if (entered.current) enter(sheet);
  });
  useEffect(() => {
    if (!open || !box.current) return;
    const back = document.activeElement as HTMLElement | null;
    enter(box.current);
    entered.current = true;
    return () => {
      entered.current = false;
      back?.focus?.();
    };
  }, [open]);
  if (!open) return null;
  const keys = (e: KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(e);
    if (e.defaultPrevented) return;
    if (e.key === 'Escape') {
      e.stopPropagation();
      onClose?.();
    } else if (e.key === 'Tab') {
      const list = [...e.currentTarget.querySelectorAll<HTMLElement>(FOCUSABLE)];
      // Safari's Tab passes over a button or a link without a tabindex of its own, and so out of the layer
      for (const el of list) if (!el.hasAttribute('tabindex')) el.tabIndex = 0;
      const at = list.indexOf(document.activeElement as HTMLElement);
      if (e.shiftKey && at <= 0) {
        e.preventDefault();
        list[list.length - 1]?.focus();
      } else if (!e.shiftKey && at === list.length - 1) {
        e.preventDefault();
        list[0]?.focus();
      }
    }
  };
  const popover = topLayer ? 'manual' : undefined;
  const text = typeof children === 'string' || typeof children === 'number';
  return (
    <>
      <div
        ref={(el) => {
          // the component's own ref and the caller's, if any
          box.current = el;
          if (typeof ref === 'function') ref(el);
          else if (ref) ref.current = el;
        }}
        className={cx('ui-bottom-sheet ui-layer', className)}
        {...dataProps({ type })}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title !== undefined ? titleId : undefined}
        tabIndex={-1}
        popover={popover}
        onKeyDown={keys}
        {...rest}
      >
        <span className="ui-bottom-sheet__handle"></span>
        {title !== undefined && (
          <p className="ui-bottom-sheet__title" id={titleId}>
            {title}
          </p>
        )}
        {type === 'content' ? (
          text ? (
            <p className="ui-bottom-sheet__text">{children}</p>
          ) : (
            <div className="ui-bottom-sheet__text">{children}</div>
          )
        ) : (
          children
        )}
      </div>
      <div
        ref={scrim}
        className="ui-bottom-sheet__scrim"
        aria-hidden="true"
        popover={popover}
        // a press on the scrim leaves the field it was in, but not the dialog: Escape and Tab go on
        onMouseDown={(e) => {
          e.preventDefault();
          // the cast: TypeScript before 6 does not know the option
          box.current?.focus({ focusVisible: false } as FocusOptions);
        }}
        onClick={onClose}
      />
    </>
  );
}

/** One row of an `actions` sheet: a line icon (a name of src/lib/ui/icons.ts) and what it does. */
export interface BottomSheetOptionProps extends Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  'type'
> {
  icon?: string;
  /** `danger` for an option that removes something; put it last, after a Divider. */
  tone?: 'danger';
  /** An option that is turned on and off, with a tick while it is on. */
  checked?: boolean;
  children?: ReactNode;
}

export function BottomSheetOption({
  icon,
  tone,
  checked,
  children,
  className,
  ...rest
}: BottomSheetOptionProps) {
  return (
    <button
      type="button"
      className={cx('ui-opt', className)}
      {...(tone ? { 'data-tone': tone } : {})}
      {...(checked === undefined ? {} : { role: 'checkbox', 'aria-checked': checked })}
      {...rest}
    >
      {icon && uiIcon(icon)}
      {children}
    </button>
  );
}
