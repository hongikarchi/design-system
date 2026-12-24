import {
  cloneElement,
  useEffect,
  useId,
  useRef,
  type HTMLAttributes,
  type KeyboardEvent,
  type ReactElement,
  type ReactNode,
} from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/basics.css';
import '../../lib/ui/topics/login.css';
import { cx, dataProps, uiIcon } from '../../lib/ui/react';
import { Button } from '../button/Button';

const WAYS = {
  fingerprint: {
    glyph: 'fingerprint',
    title: '지문으로 로그인',
    wait: '센서에 손가락을 올려 주세요',
    press: '지문 인식',
  },
  face: {
    glyph: 'scan-face',
    title: '얼굴로 로그인',
    wait: '화면을 바라봐 주세요',
    press: '얼굴 인식',
  },
};
const SAYS: Record<string, string> = {
  scanning: '확인하는 중',
  success: '확인했습니다',
  failed: '인식하지 못했습니다. 다시 해 주세요',
};

/** 생체 인증 (Biometric prompt): asks for a finger or a face. Registry: `biometric-prompt` in
    src/lib/ui/topics/login.ts. Open and how far the reading is are the caller's state: `open` shows it, `state` says
    what the sensor did, `onClose` is called by 취소 and Escape. Drawn in place, a `<div role="dialog">` fixed near the
    window's lower edge over its own scrim (login.css); the focus moves to the sensor and stays inside, and goes back on
    close. */
export interface BiometricPromptProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  type?: 'fingerprint' | 'face';
  state?: 'waiting' | 'scanning' | 'success' | 'failed';
  open?: boolean;
  onClose?: () => void;
  /** A press on the sensor, to read or to read again; not called while it reads or once it has. */
  onScan?: () => void;
  /** The other way in, a secondary `Button` beside 취소 (비밀번호 사용). */
  fallbackAction?: ReactNode;
}

export function BiometricPrompt({
  type = 'fingerprint',
  state = 'waiting',
  open = false,
  onClose,
  onScan,
  fallbackAction,
  className,
  onKeyDown,
  ...rest
}: BiometricPromptProps) {
  const box = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = box.current;
    if (!open || !dialog) return;
    const back = document.activeElement as HTMLElement | null;
    dialog.querySelector<HTMLElement>('.ui-biometric-prompt__sensor')?.focus();
    return () => {
      // the caller may have moved it on (비밀번호 사용 goes to the password)
      const now = document.activeElement;
      if (!now || now === document.body || dialog.contains(now)) back?.focus?.();
    };
  }, [open]);
  if (!open) return null;
  const way = WAYS[type];
  const sign = uiIcon(state === 'success' ? 'check' : way.glyph) as ReactElement<{
    className: string;
  }>;
  const keys = (e: KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(e);
    if (e.defaultPrevented) return;
    if (e.key === 'Escape') {
      e.stopPropagation();
      onClose?.();
    } else if (e.key === 'Tab') {
      const list = [...e.currentTarget.querySelectorAll<HTMLElement>('button:not([disabled])')];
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
  return (
    <>
      <div
        ref={box}
        className={cx('ui-biometric-prompt ui-layer', className)}
        {...dataProps({ type, state })}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onKeyDown={keys}
        {...rest}
      >
        <h2 className="ui-biometric-prompt__title" id={titleId}>
          {way.title}
        </h2>
        <button
          type="button"
          className="ui-biometric-prompt__sensor"
          aria-label={way.press}
          onClick={() => {
            if (state === 'waiting' || state === 'failed') onScan?.();
          }}
        >
          {cloneElement(sign, { className: 'ui-icon ui-biometric-prompt__glyph' })}
        </button>
        <p className="ui-biometric-prompt__text" aria-live="polite">
          {SAYS[state] ?? way.wait}
        </p>
        <div className="ui-biometric-prompt__foot">
          <Button variant="secondary" onClick={onClose}>
            취소
          </Button>
          {fallbackAction}
        </div>
      </div>
      <div
        className="ui-biometric-prompt__scrim"
        aria-hidden="true"
        // a press on the scrim does not take the focus out of the dialog
        onMouseDown={(e) => e.preventDefault()}
      />
    </>
  );
}
