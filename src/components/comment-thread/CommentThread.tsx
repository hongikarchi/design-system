import type { HTMLAttributes, ReactNode } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/content.css';
import { cx, dataProps } from '../../lib/ui/react';

/** 댓글 묶음 (Comment thread): a comment and the replies under it, a step in from its text. Give it CommentItems: the
    first is the comment, `replies` are those of size `s`, and `write` is a CommentBox for the next reply.
    Registry: `comment-thread` in src/lib/ui/topics/content.ts. */
export interface CommentThreadProps extends HTMLAttributes<HTMLDivElement> {
  /** The comment that is answered. */
  children?: ReactNode;
  /** The replies, oldest first. */
  replies?: ReactNode;
  /** What a screen reader calls the replies. */
  repliesLabel?: string;
  /** Where the next reply is written, shown while the caller wants it. */
  write?: ReactNode;
  /** `quiet`: on a dense screen, the authors at the text's own weight, so a name does not lead what is said. */
  look?: 'default' | 'quiet';
}

export function CommentThread({
  children,
  replies,
  repliesLabel = '답글',
  write,
  look = 'default',
  className,
  ...rest
}: CommentThreadProps) {
  return (
    <div
      className={cx('ui-comment-thread', className)}
      {...dataProps({ look: look === 'default' ? undefined : look })}
      {...rest}
    >
      {children}
      {(replies != null || write != null) && (
        <div className="ui-comment-thread__replies" role="group" aria-label={repliesLabel}>
          {replies}
          {write != null && <div className="ui-comment-thread__write">{write}</div>}
        </div>
      )}
    </div>
  );
}
