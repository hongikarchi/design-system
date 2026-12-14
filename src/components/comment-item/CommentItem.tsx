import type { HTMLAttributes, ReactNode } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/basics.css';
import '../../lib/ui/topics/content.css';
import { cx, dataProps, uiIcon } from '../../lib/ui/react';
import { MarkdownView } from '../markdown-view/MarkdownView';

/** One photo put on a comment: a picture by its address, or a node of the caller's (a picture component). */
export interface CommentPhoto {
  src?: string;
  /** What the photo shows; the button that opens it is named "<alt> 크게 보기", or "사진 N 크게 보기" without it. */
  alt?: string;
  node?: ReactNode;
}

/** One file put on a comment. */
export interface CommentFile {
  name: ReactNode;
  /** Its size, set in tabular figures ("2.4MB"). */
  size?: ReactNode;
  /** Where it opens. Without it the file is shown, not a link. */
  href?: string;
}

/** 댓글 한 개 (Comment item): what one person wrote, with who and when, the text as a small read-only markdown view,
    then the photos (each opens large) or a file. Registry: `comment-item` in src/lib/ui/topics/content.ts. */
export interface CommentItemProps extends Omit<HTMLAttributes<HTMLElement>, 'children'> {
  /** What is put on the comment; the caller gives the photos or the file it names. */
  media?: 'none' | 'photos' | 'file';
  /** `selected` is the comment pointed at (a link to it was opened); which one is the caller's state. */
  state?: 'default' | 'selected';
  /** The avatar's content; by default the first letter of `author` when it is text. Hidden from screen readers, as
      the name follows it. */
  avatar?: ReactNode;
  /** Who wrote it. */
  author?: ReactNode;
  /** When, as people read it ("2시간 전"). */
  time?: ReactNode;
  /** When, as a machine reads it: the time element's dateTime ("2026-12-14T09:20"). */
  dateTime?: string;
  /** The text as a markdown renderer's HTML; or give it as `children`. Only HTML the host trusts or has sanitised:
      it is put in as it is. */
  html?: string;
  /** The text as a markdown renderer's React output. */
  children?: ReactNode;
  /** The photos, shown when `media` is `photos`. */
  photos?: CommentPhoto[];
  /** Called with the photo's place (from 0) when it is pressed, to open it large. */
  onPhotoOpen?: (index: number) => void;
  /** The file, shown when `media` is `file`. */
  file?: CommentFile;
}

export function CommentItem({
  media = 'none',
  state = 'default',
  avatar,
  author,
  time,
  dateTime,
  html,
  children,
  photos = [],
  onPhotoOpen,
  file,
  className,
  ...rest
}: CommentItemProps) {
  return (
    <article
      className={cx('ui-comment-item', className)}
      {...dataProps({ media, state })}
      {...rest}
    >
      <span className="ui-avatar" data-size="m" aria-hidden="true">
        {avatar ?? (typeof author === 'string' ? author[0] : null)}
      </span>
      <div className="ui-comment-item__main">
        <header className="ui-comment-item__head">
          <b className="ui-comment-item__author">{author}</b>
          <time className="ui-comment-item__time" dateTime={dateTime}>
            {time}
          </time>
        </header>
        <MarkdownView density="compact" tasks="read-only" html={html}>
          {children}
        </MarkdownView>
        {media === 'photos' && photos.length > 0 && (
          <div className="ui-comment-item__photos">
            {photos.map((ph, i) => (
              <button
                key={i}
                type="button"
                className="ui-comment-item__photo"
                aria-label={`${ph.alt || `사진 ${i + 1}`} 크게 보기`}
                onClick={() => onPhotoOpen?.(i)}
              >
                {ph.node ?? <img src={ph.src} alt={ph.alt ?? ''} />}
              </button>
            ))}
          </div>
        )}
        {media === 'file' && file && <FileLink file={file} />}
      </div>
    </article>
  );
}

/** The file: a link when it has an address, otherwise the same row as text. */
function FileLink({ file }: { file: CommentFile }) {
  const inner = (
    <>
      {uiIcon('file')}
      <span className="ui-comment-item__file-name">{file.name}</span>
      {file.size != null && <i className="ui-tabular">{file.size}</i>}
    </>
  );
  return file.href ? (
    <a href={file.href} className="ui-comment-item__file">
      {inner}
    </a>
  ) : (
    <span className="ui-comment-item__file">{inner}</span>
  );
}
