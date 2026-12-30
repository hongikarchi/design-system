import { useEffect, useId, useRef, type HTMLAttributes, type ReactNode } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/feedback.css';
import { aboveKeyboard } from '../../lib/ui/above-keyboard';
import { Button } from '../button/Button';
import { dialogKeys, FOCUSABLE, keepsKeys } from '../../lib/ui/dialog-tab';
import { cx, dataProps, uiIcon } from '../../lib/ui/react';
import { showRefused } from '../../lib/ui/refused-field';

/** 모달 (Modal): holds the screen back for one task. Registry: `modal` in src/lib/ui/topics/feedback.ts.
    Open is the caller's state: `open` shows it, `onClose` is called by the close button, the scrim and Escape.
    It is drawn in place, not in a portal: a `<div role="dialog">` fixed to the middle of the window over its own
    scrim (feedback.css). On open the focus moves to the first control of the body and stays inside (Tab wraps);
    on close it goes back to where it was. */
export interface ModalProps extends HTMLAttributes<HTMLDivElement> {
  /** `l` holds a diff: two right-hand columns of the frame wide. */
  size?: 'm' | 's' | 'l';
  open?: boolean;
  onClose?: () => void;
  /** The title, in the head beside the close button. */
  header?: ReactNode;
  /** The answers, usually a secondary and a primary `Button`, at the right of the foot. To send them with the body as
      one form, put the `<form>` around the Modal. The title scrolls away with a long body (not in `l`), and while typing
      on a phone on its side; with fewer than two buttons here the head with the close button stays. */
  footer?: ReactNode;
  /** `none`: no button of the foot leaves without saving ("넣고 하나 더" and "넣기"), so the head with the close button
      stays with two of them too. Left out, two buttons are taken to have one to leave by. */
  footerExit?: 'none';
  /** The body. */
  children?: ReactNode;
}

export function Modal({
  size = 'm',
  open = false,
  onClose,
  header,
  footer,
  footerExit,
  children,
  className,
  onKeyDown,
  ...rest
}: ModalProps) {
  const box = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useEffect(() => {
    if (!open || !box.current) return;
    const back = document.activeElement as HTMLElement | null;
    const end = keepsKeys(box.current);
    const first = [...box.current.querySelectorAll<HTMLElement>(FOCUSABLE)].find(
      (el) => !el.closest('.ui-modal__head'),
    );
    (first ?? box.current).focus();
    const down = aboveKeyboard(box.current);
    const done = showRefused(box.current);
    return () => {
      end();
      down();
      done();
      back?.focus?.();
    };
  }, [open]);
  if (!open) return null;
  return (
    <>
      <div
        ref={box}
        className={cx('ui-modal ui-layer', className)}
        {...dataProps({ size, 'footer-exit': footerExit })}
        role="dialog"
        aria-modal="true"
        aria-labelledby={header ? titleId : undefined}
        tabIndex={-1}
        onKeyDown={dialogKeys(onKeyDown, onClose)}
        {...rest}
      >
        <header className="ui-modal__head">
          <h2 id={titleId}>{header}</h2>
          <Button
            variant="ghost"
            size="s"
            icon="only"
            iconContent={uiIcon('close')}
            aria-label="닫기"
            onClick={onClose}
          />
        </header>
        <div className="ui-modal__body">{children}</div>
        {footer && <footer className="ui-modal__foot">{footer}</footer>}
      </div>
      <div
        className="ui-modal__scrim"
        aria-hidden="true"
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
