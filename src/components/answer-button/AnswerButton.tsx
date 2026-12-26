import type {
  ButtonHTMLAttributes,
  HTMLAttributes,
  KeyboardEvent,
  MouseEvent,
  ReactNode,
} from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/form.css';
import '../../lib/ui/topics/loading.css';
import { cx, dataProps } from '../../lib/ui/react';

/** 답 버튼 (Answer button): one answer to a question, as wide as its place: what is chosen, and under it what follows.
    Registry: `answer-button` in src/lib/ui/topics/form.ts. A question's answers stand together in an AnswerGroup. */
export interface AnswerButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** The one answer that is advised: a dark edge and the word 추천. One in a group at most. */
  recommended?: 'false' | 'true';
  /** `true`: filled as the screen's main button, for a question with one answer. Not beside another answer, nor beside
      another main button, and without `recommended`. */
  filled?: 'false' | 'true';
  /** What follows when it is chosen, in one line (고칠 도면이 없습니다.). */
  note?: ReactNode;
  /** `sending` while the answer is on its way: the button says so, and a press does nothing. `disabled` turns it off.
      `hover`, `pressed` and `focus` are for pictures; on a live screen they come from CSS. */
  state?: 'default' | 'hover' | 'pressed' | 'focus' | 'disabled' | 'sending';
  /** The answer (남쪽에 둔다). */
  children?: ReactNode;
}

export function AnswerButton({
  recommended = 'false',
  filled = 'false',
  note,
  state = 'default',
  disabled,
  children,
  className,
  onClick,
  onKeyDown,
  ...rest
}: AnswerButtonProps) {
  const sending = state === 'sending';
  return (
    <button
      type="button"
      className={cx('ui-answer-button', className)}
      {...dataProps({ recommended, filled: filled === 'true' ? filled : undefined, state })}
      aria-busy={sending || undefined}
      disabled={disabled || state === 'disabled'}
      onClick={(e: MouseEvent<HTMLButtonElement>) => {
        if (!sending) onClick?.(e);
      }}
      onKeyDown={(e: KeyboardEvent<HTMLButtonElement>) => {
        // Enter held presses a button again and again: after each refusal the answer would be sent anew
        if (e.repeat && e.key === 'Enter') e.preventDefault();
        onKeyDown?.(e);
      }}
      {...rest}
    >
      <span className="ui-answer-button__title">{children}</span>
      {sending ? (
        <span className="ui-answer-button__mark">
          <span className="ui-spinner" data-size="s" aria-hidden="true" />
          보내는 중
        </span>
      ) : (
        recommended === 'true' && <span className="ui-answer-button__mark">추천</span>
      )}
      {note != null && <span className="ui-answer-button__note">{note}</span>}
    </button>
  );
}

/** One answer of an AnswerGroup. */
export interface Answer {
  value: string;
  /** The answer (남쪽에 둔다). */
  title: ReactNode;
  /** What follows when it is chosen. */
  note?: ReactNode;
  /** The one that is advised, one at most. */
  recommended?: boolean;
  /** Filled as the screen's main button: for the answer that is the only one. */
  filled?: boolean;
  disabled?: boolean;
}

/** The answers to one question, one under another. While one is being sent (`sending`) none of the others can be
    pressed. Name it by the question: `aria-label`, or `aria-labelledby` with the id of its heading. */
export interface AnswerGroupProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  answers: Answer[];
  /** The `value` of the answer that is on its way. */
  sending?: string;
  /** Called with the `value` of the answer that is pressed. */
  onAnswer?: (value: string) => void;
}

export function AnswerGroup({ answers, sending, onAnswer, className, ...rest }: AnswerGroupProps) {
  return (
    <div className={cx('ui-answer-group', className)} role="group" {...rest}>
      {answers.map(({ value, title, note, recommended, filled, disabled }) => (
        <AnswerButton
          key={value}
          recommended={recommended ? 'true' : 'false'}
          filled={filled ? 'true' : 'false'}
          note={note}
          state={value === sending ? 'sending' : 'default'}
          disabled={disabled || (sending !== undefined && value !== sending)}
          onClick={() => onAnswer?.(value)}
        >
          {title}
        </AnswerButton>
      ))}
      <span className="ui-vh" role="status">
        {sending !== undefined && '보내는 중'}
      </span>
    </div>
  );
}
