import type { HTMLAttributes, ReactNode } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/basics.css';
import { cx, dataProps } from '../../lib/ui/react';

/** 카드 (Card): a picture and words held as one thing. Registry: `card` in src/lib/ui/topics/basics.ts. */
export interface CardProps extends HTMLAttributes<HTMLElement> {
  layout?: 'horizontal' | 'vertical';
  /** A shown state, for pictures; `selected` is also the live chosen card (a chosen preset). */
  state?: 'default' | 'hover' | 'selected';
  /** The picture, in the card's picture frame; left out, the card has no frame. */
  media?: ReactNode;
  /** The words under the title. */
  meta?: ReactNode;
  /** Where the card goes: the title is a link that covers the whole card. Left out, the title is plain text. */
  href?: string;
  /** The icon of the card's one action (a bookmark), drawn as a small button in the corner. */
  action?: ReactNode;
  /** The action button's name; required with `action`. */
  actionLabel?: string;
  /** For an action that toggles: whether it is on (aria-pressed). */
  actionPressed?: boolean;
  /** Called when the action button is pressed. */
  onAction?: () => void;
  /** The title. */
  children?: ReactNode;
}

export function Card({
  layout = 'horizontal',
  state = 'default',
  media,
  meta,
  href,
  action,
  actionLabel,
  actionPressed,
  onAction,
  children,
  className,
  ...rest
}: CardProps) {
  return (
    <article className={cx('ui-card', className)} {...dataProps({ layout, state })} {...rest}>
      {media != null && <span className="ui-card__pic">{media}</span>}
      <span className="ui-card__body">
        {href !== undefined ? (
          <a href={href} className="ui-card__title">
            {children}
          </a>
        ) : (
          <span className="ui-card__title">{children}</span>
        )}
        {meta != null && <span className="ui-card__meta">{meta}</span>}
      </span>
      {action != null && (
        <button
          type="button"
          className="ui-card__action"
          {...(actionPressed !== undefined ? { 'aria-pressed': actionPressed } : {})}
          aria-label={actionLabel}
          onClick={onAction}
        >
          {action}
        </button>
      )}
    </article>
  );
}
