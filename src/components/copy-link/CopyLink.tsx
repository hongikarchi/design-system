import { useEffect, useRef, useState, type HTMLAttributes, type MouseEvent } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/basics.css';
import '../../lib/ui/topics/share.css';
import { cx, dataProps, uiIcon } from '../../lib/ui/react';

/** 링크 복사 (Copy link): copies an address in one press. Registry: `copy-link` in src/lib/ui/topics/share.ts.
    `field` shows the address (without its scheme) in a read-only field beside a 복사 button; `button` is the button
    alone (a `button.ui-button`). A press copies `url` to the clipboard, shows 복사됨 for a moment and calls
    `onCopied(true)`; the caller confirms with a Toast. When the clipboard refuses, or `url` is empty,
    `onCopied(false)` is called and the field's address is selected, so it can be copied by hand. */
export interface CopyLinkProps extends Omit<HTMLAttributes<HTMLElement>, 'children'> {
  type?: 'field' | 'button';
  /** The look of the button alone (`button`), as `Button`'s: with its edge, or (`ghost`) words alone, as among a phone's
      quiet buttons. */
  variant?: 'secondary' | 'ghost';
  /** A shown state, for pictures (`copied` draws the 복사됨 look); on a live screen hover and focus come from CSS,
      and 복사됨 is shown for a moment after a press. */
  state?: 'default' | 'hover' | 'focus' | 'copied';
  /** The address copied, written as the root's data-link. */
  url: string;
  /** Called after a press: `true` when the address is on the clipboard. */
  onCopied?: (ok: boolean) => void;
  /** The button's words; by default 링크 복사 (`button`) or 복사 (`field`). A string, as it is read out. */
  label?: string;
  /** The words shown for a moment once it is copied; by default 복사됨. */
  copiedLabel?: string;
  /** How long 복사됨 stays, in ms (1600, as the registry). */
  duration?: number;
}

export function CopyLink({
  type = 'field',
  variant = 'secondary',
  state = 'default',
  url,
  onCopied,
  label = type === 'button' ? '링크 복사' : '복사',
  copiedLabel = '복사됨',
  duration = 1600,
  className,
  onClick,
  ...rest
}: CopyLinkProps) {
  const [copied, setCopied] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const pressed = useRef(false);
  const keep = useRef(false);
  const mouse = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const done = state === 'copied' || copied;
  const shown = done ? 'copied' : state;
  const press = (e: MouseEvent<HTMLButtonElement>) => {
    onClick?.(e as MouseEvent<HTMLElement>);
    if (e.defaultPrevented || state === 'copied') return;
    const write = (url && navigator.clipboard?.writeText(url)) || Promise.reject();
    write.then(
      () => {
        setCopied(true);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => setCopied(false), duration);
        onCopied?.(true);
      },
      () => {
        field.current?.focus();
        field.current?.select();
        onCopied?.(false);
      },
    );
  };
  if (type === 'button')
    return (
      <button
        type="button"
        className={cx('ui-copy-link ui-button', className)}
        {...dataProps({ type, variant: variant === 'ghost' ? variant : undefined, state: shown })}
        data-link={url}
        onClick={press}
        {...rest}
      >
        {uiIcon(done ? 'check' : 'link')}
        <span className="ui-copy-link__label">{done ? copiedLabel : label}</span>
      </button>
    );
  return (
    <div
      className={cx('ui-copy-link', className)}
      {...dataProps({ type, state: shown })}
      data-link={url}
      {...rest}
    >
      <input
        ref={field}
        className="ui-copy-link__url"
        readOnly
        value={url.replace(/^[a-z]+:\/\//i, '')}
        aria-label="공유 링크"
        onFocus={(e) => e.currentTarget.select()}
        onBlur={() => {
          pressed.current = false;
        }}
        onPointerDown={(e) => {
          // the press that brings the focus keeps all of it selected; so does, as in Chrome, the first tap on one that had
          // it already. The next places the caret
          keep.current =
            !e.currentTarget.matches(':focus') || (!pressed.current && e.pointerType === 'touch');
          pressed.current = true;
          mouse.current = e.pointerType === 'mouse';
        }}
        onMouseDown={(e) => {
          // a mouse that moves as it presses would select a part or drag the text away, and the end of a press puts the
          // caret where it was: Safari's after a finger, every browser's where a press before had put one
          if (!keep.current || !mouse.current) return;
          e.preventDefault();
          e.currentTarget.focus({ preventScroll: true });
        }}
        onMouseUp={(e) => keep.current && e.preventDefault()}
      />
      <button type="button" className="ui-copy-link__button" onClick={press}>
        {uiIcon(done ? 'check' : 'copy')}
        <span className="ui-copy-link__label">{done ? copiedLabel : label}</span>
      </button>
    </div>
  );
}
