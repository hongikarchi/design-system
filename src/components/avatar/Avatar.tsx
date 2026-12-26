import { Children, useEffect, useRef, useState, type HTMLAttributes, type ReactNode } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/basics.css';
import { cx, dataProps, uiIcon } from '../../lib/ui/react';

/** 아바타 (Avatar): a person as a small circle, with the first letter of their name, the short name people call them by,
    a person icon or their picture.
    Registry: `avatar` in src/lib/ui/topics/basics.ts. The letter alone does not name the person: beside a name it is a
    picture; alone, give it `aria-label` (and `role="img"`) with the full name. */
export interface AvatarProps extends HTMLAttributes<HTMLSpanElement> {
  /** `icon` draws a person icon in place of the letter. `picture` is what an avatar with a `src` is; it need not be
      said. `name` holds the short name people call each other by, two or three letters (도윤), or 외부 for someone from
      outside. `empty` is nobody yet, a dashed circle: say so in `alt` (담당자 없음) or in the words beside it. */
  type?: 'initial' | 'icon' | 'picture' | 'name' | 'empty';
  size?: 'm' | 's' | 'l';
  /** `online` adds the dot of someone connected now. */
  status?: 'none' | 'online';
  /** `solid` is me: the near-black ground, once among the others. A picture keeps it as its edge. `tint-1` to `tint-6`
      are six pale grounds (blue, violet, teal, green, lime, yellow) that help to find a person; which one is whose is
      the page's to say, and the same everywhere. `neutral` is also someone from outside. */
  tone?: 'neutral' | 'solid' | 'tint-1' | 'tint-2' | 'tint-3' | 'tint-4' | 'tint-5' | 'tint-6';
  /** Someone who does not take part, or is no longer here: a dashed edge and the quiet ink. What it means is said in
      words too, in the text beside it, the `aria-label` or the `alt` (김설계, 참여하지 않음). */
  faded?: 'false' | 'true';
  /** `3` makes room for three Hangul letters. An avatar of `type="name"` finds it out from a text child. */
  letters?: '2' | '3';
  /** The picture's address. While it cannot be opened, what the avatar is without it stands in its place: give the
      letter as well. */
  src?: string;
  /** What the picture is read as: the person's full name where it stands alone, nothing (the default) beside the name
      or in an AvatarGroup, which says every name itself. The letter in its place, of a picture that does not open or of
      someone without one (no `src`), is read the same. */
  alt?: string;
  /** The first letter of the name (김), or the short name (도윤) with `type="name"`. */
  children?: ReactNode;
}

export function Avatar({
  type = 'initial',
  size = 'm',
  status = 'none',
  tone = 'neutral',
  faded = 'false',
  letters,
  src,
  alt,
  children,
  className,
  ...rest
}: AvatarProps) {
  const drawn = type === 'icon' ? uiIcon('user') : children;
  const three =
    type === 'name' && typeof children === 'string' && /^\P{ASCII}{3,}$/u.test(children);
  return (
    <span
      className={cx('ui-avatar', className)}
      {...dataProps({
        type: src ? 'picture' : type,
        size,
        status,
        tone: tone === 'neutral' ? undefined : tone,
        faded: faded === 'true' ? faded : undefined,
        letters: (letters ?? (three ? '3' : '2')) === '3' ? '3' : undefined,
      })}
      {...rest}
    >
      {src ? (
        <AvatarPicture src={src} alt={alt}>
          {drawn}
        </AvatarPicture>
      ) : alt ? (
        <span role="img" aria-label={alt}>
          {drawn}
        </span>
      ) : (
        drawn
      )}
    </span>
  );
}

/** The picture of an Avatar, for a part that draws the circle itself (CommentItem's `avatar`): it fills the circle, and
    its children, the letter, stand in its place when it cannot be opened. */
export interface AvatarPictureProps {
  src: string;
  /** As Avatar's `alt`. */
  alt?: string;
  /** The look of another part that shows a picture so (Logo). */
  className?: string;
  children?: ReactNode;
}

export function AvatarPicture({
  src,
  alt = '',
  className = 'ui-avatar__picture',
  children,
}: AvatarPictureProps) {
  const [broken, setBroken] = useState(false);
  const img = useRef<HTMLImageElement>(null);
  // one that failed before the page's script ran (server-rendered HTML) told nobody: it is opened again
  useEffect(() => {
    const el = img.current;
    if (el?.complete && !el.naturalWidth) el.src = src;
  }, [src]);
  return (
    <>
      <img
        ref={img}
        className={className}
        src={src}
        alt={alt}
        hidden={broken}
        onError={() => setBroken(true)}
        onLoad={() => setBroken(false)}
      />
      <span
        hidden={!broken}
        {...(broken && (alt ? { role: 'img', 'aria-label': alt } : { 'aria-hidden': true }))}
      >
        {children}
      </span>
    </>
  );
}

/** Who is on a thing, in a place too small for names (a table's cell, a card): the first faces lying over each other, or
    side by side, and how many more. Where there is room use PersonGroup, which keeps every name. Named by everyone in it. */
export interface AvatarGroupProps extends HTMLAttributes<HTMLSpanElement> {
  /** Everyone's name, in order: what a screen reader hears and what the pointer shows. */
  names: string[];
  /** How many faces are drawn before +n; 3 by default. */
  max?: number;
  /** `false` keeps two or three faces apart, so that the short name in each stays whole. */
  overlap?: 'true' | 'false';
  /** The faces: Avatars of one size, in the order of `names`. */
  children?: ReactNode;
}

export function AvatarGroup({
  names,
  max = 3,
  overlap = 'true',
  children,
  className,
  ...rest
}: AvatarGroupProps) {
  const faces = Children.toArray(children);
  const more = Math.max(names.length, faces.length) - max;
  const all = names.join(', ');
  return (
    <span
      className={cx('ui-avatar-group', className)}
      {...dataProps({ overlap: overlap === 'false' ? overlap : undefined })}
      role="img"
      aria-label={all}
      title={all}
      {...rest}
    >
      {faces.slice(0, max)}
      {more > 0 && <span className="ui-avatar-group__more">{`+${more}`}</span>}
    </span>
  );
}
