import {
  useRef,
  useState,
  type ClipboardEvent,
  type FormEvent,
  type HTMLAttributes,
  type KeyboardEvent,
} from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/form.css';
import '../../lib/ui/topics/login.css';
import { cx, dataProps } from '../../lib/ui/react';

const PLACES = [0, 1, 2, 3, 4, 5];
const digits = (s: string) => s.replace(/\D/g, '');
/** A code spread over the six boxes, from the first. */
const spread = (code: string) => PLACES.map((i) => digits(code)[i] ?? '');

/** @internal What the boxes hold once `text`, digits only, is put in from the box `at`; a whole code fills the row
    from its first box. `next` is the box that takes the focus. */
export const putDigits = (
  boxes: string[],
  at: number,
  text: string,
): { boxes: string[]; next: number } => {
  const whole = text.length >= boxes.length;
  const from = whole ? 0 : at;
  return {
    boxes: boxes.map((d, i) => text[i - from] ?? (whole ? '' : d)),
    next: Math.min(from + text.length, boxes.length - 1),
  };
};

/** 인증번호 입력 (OTP input): takes the six digits sent by text or mail, one to a box. Registry: `otp-input` in
    src/lib/ui/topics/login.ts. Typing moves on, Backspace moves back, the arrows walk, and a pasted or autofilled code
    fills the row. The root is the group of boxes: name what it waits for with `aria-label`, and point
    `aria-describedby` at the line under it that says what is wrong. */
export interface OtpInputProps extends Omit<
  HTMLAttributes<HTMLDivElement>,
  'defaultValue' | 'children'
> {
  /** Worked out from the digits (`filled`); a given one wins. `error` marks the boxes wrong, `disabled` turns them off,
      `focus` is a shown state, for pictures. */
  state?: 'default' | 'focus' | 'filled' | 'error' | 'disabled';
  /** The digits typed so far. Given, the row is controlled; left out, it keeps its own from `defaultValue`. */
  value?: string;
  defaultValue?: string;
  /** Called with the digits after every edit. */
  onValueChange?: (code: string) => void;
  /** Called with the code once it is whole: its last gap filled, its last box typed, or a whole code pasted. Going over
      a refused code from its first box calls it once, at the last. */
  onComplete?: (code: string) => void;
}

export function OtpInput({
  state,
  value,
  defaultValue = '',
  onValueChange,
  onComplete,
  className,
  ...rest
}: OtpInputProps) {
  const [own, setOwn] = useState(() => spread(value ?? defaultValue));
  const inputs = useRef<(HTMLInputElement | null)[]>([]);
  // the boxes may have a gap that the string does not show, so a controlled row is spread anew only when it differs
  const boxes = value !== undefined && digits(value) !== own.join('') ? spread(value) : own;
  const code = boxes.join('');
  const set = (next: string[]) => {
    setOwn(next);
    onValueChange?.(next.join(''));
  };
  const clear = (i: number) => set(boxes.map((d, k) => (k === i ? '' : d)));
  const put = (at: number, text: string) => {
    const r = putDigits(boxes, at, text);
    inputs.current[r.next]?.focus();
    set(r.boxes);
    const now = r.boxes.join('');
    const last = code.length < PLACES.length || at + text.length >= PLACES.length;
    if (last && now.length === PLACES.length) onComplete?.(now);
  };
  // onInput, not onChange: React leaves out the change when a box is given the digit it already holds
  const input = (i: number) => (e: FormEvent<HTMLInputElement>) => {
    const { inputType, data } = e.nativeEvent as InputEvent;
    // one typed key replaces what the box held; anything longer (autofill) spreads over the row
    const typed = inputType === 'insertText' && data ? data : e.currentTarget.value;
    if (digits(typed)) put(i, digits(typed));
    else if (!typed) clear(i);
  };
  const keys = (i: number) => (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      e.preventDefault();
      if (boxes[i]) clear(i);
      else if (i) {
        inputs.current[i - 1]?.focus();
        clear(i - 1);
      }
    } else if (e.key === 'ArrowLeft' && i) {
      e.preventDefault();
      inputs.current[i - 1]?.focus();
    } else if (e.key === 'ArrowRight' && i < PLACES.length - 1) {
      e.preventDefault();
      inputs.current[i + 1]?.focus();
    }
  };
  const paste = (i: number) => (e: ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const text = digits(e.clipboardData.getData('text'));
    if (text) put(i, text);
  };
  return (
    <div
      className={cx('ui-otp-input', className)}
      {...dataProps({ state: state ?? (code.length === PLACES.length ? 'filled' : 'default') })}
      role="group"
      aria-label="인증번호 6자리"
      {...rest}
    >
      {PLACES.map((i) => (
        <input
          key={i}
          ref={(el) => {
            inputs.current[i] = el;
          }}
          className="ui-input ui-otp-input__box"
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete={i ? 'off' : 'one-time-code'}
          aria-label={`${i + 1}번째 자리`}
          value={boxes[i]}
          aria-invalid={state === 'error' || undefined}
          {...(state === 'focus' && i === Math.min(code.length, PLACES.length - 1)
            ? { 'data-state': 'focus' }
            : {})}
          disabled={state === 'disabled'}
          onFocus={(e) => e.currentTarget.select()}
          onInput={input(i)}
          onKeyDown={keys(i)}
          onPaste={paste(i)}
        />
      ))}
    </div>
  );
}
