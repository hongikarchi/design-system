import type { CSSProperties, HTMLAttributes, ReactNode } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/basics.css';
import '../../lib/ui/topics/list-views.css';
import { cx, dataProps, uiCountWords, uiIcon, type Category } from '../../lib/ui/react';

/** 작업 카드 (Task card): what the card of a board says of one task: whose it is and its number, its title, what comes next
    and who does it, how far it is and when it is due. It is the content of a `KanbanBoard` card (its `title`, with an
    `aria-label` on the card), so it holds words and signs only and is not pressed itself. A line that has nothing to say is
    not drawn. Registry: `task-card` in src/lib/ui/topics/list-views.ts. */
export interface TaskCardProps extends Omit<HTMLAttributes<HTMLSpanElement>, 'title'> {
  /** The category it belongs to, by its number: the bar of its steps takes the hue. */
  category?: Category;
  /** The category in words: a `Tag` with the same `category`. */
  tag?: ReactNode;
  /** Its number or code (#42). */
  number?: ReactNode;
  /** How many comments it has; none is drawn for 0. */
  comments?: number;
  /** What comes next, up to two lines. */
  next?: ReactNode;
  /** Who does that, as a sign (an `Icon`), and that person in words for a screen reader. */
  nextIcon?: ReactNode;
  nextBy?: string;
  /** Its steps, done and all; not drawn without `total`. */
  done?: number;
  total?: number;
  /** When it is due: a `DueDate`. */
  due?: ReactNode;
  /** The title, up to two lines. */
  children?: ReactNode;
}

export function TaskCard({
  category,
  tag,
  number,
  comments = 0,
  next,
  nextIcon,
  nextBy,
  done = 0,
  total = 0,
  due,
  children,
  className,
  ...rest
}: TaskCardProps) {
  return (
    <span
      className={cx('ui-task-card', className)}
      {...dataProps({ category: category == null ? undefined : String(category) })}
      {...rest}
    >
      {(tag != null || number != null || comments > 0) && (
        <span className="ui-task-card__head">
          {tag}
          {number != null && <span className="ui-task-card__number">{number}</span>}
          {comments > 0 && (
            <span className="ui-task-card__comments">
              {uiIcon('message')}
              {uiCountWords(comments, (n) => `댓글 ${n}개`)}
            </span>
          )}
        </span>
      )}
      <span className="ui-task-card__title">{children}</span>
      {next != null && (
        <span className="ui-task-card__next">
          {nextIcon}
          <span className="ui-task-card__words">
            {nextBy && <span className="ui-vh">{nextBy}: </span>}
            {next}
          </span>
        </span>
      )}
      {(total > 0 || due != null) && (
        <span className="ui-task-card__foot">
          {total > 0 && (
            <span className="ui-task-card__steps">
              <i
                className="ui-task-card__bar"
                aria-hidden="true"
                data-done={done > 0 ? '' : undefined}
                style={{ '--_at': `${Math.min(100, (done / total) * 100)}%` } as CSSProperties}
              />
              <span className="ui-vh">끝난 단계 </span>
              {`${done} / ${total}`}
            </span>
          )}
          {due}
        </span>
      )}
    </span>
  );
}
