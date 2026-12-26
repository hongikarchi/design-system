import type { HTMLAttributes } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/basics.css';
import { cx, dataProps } from '../../lib/ui/react';
import { AvatarPicture } from '../avatar/Avatar';

/** 로고 (Logo): a company or a project as a small rounded square, so that it is not taken for a person's circle: its
    picture, or the first letter of its name. Registry: `logo` in src/lib/ui/topics/basics.ts. */
export interface LogoProps extends Omit<HTMLAttributes<HTMLSpanElement>, 'children'> {
  /** The full name. Its first letter stands in the square without a picture, or while the picture does not open. */
  name: string;
  /** `s` for the icon's place in a side menu's row, `m` beside a small name, `l` beside a screen's title. */
  size?: 's' | 'm' | 'l';
  /** The picture's address. */
  src?: string;
  /** What it is read as where no name stands beside it. Left out, a screen reader passes over the logo. */
  alt?: string;
}

export function Logo({ name, size = 'm', src, alt, className, ...rest }: LogoProps) {
  const letter = [...name.trim()][0]?.toUpperCase();
  return (
    <span
      className={cx('ui-logo', className)}
      {...dataProps({ type: src ? 'picture' : 'letter', size })}
      {...(alt ? { role: 'img', 'aria-label': alt } : { 'aria-hidden': true })}
      {...rest}
    >
      {src ? (
        <AvatarPicture className="ui-logo__picture" src={src}>
          {letter}
        </AvatarPicture>
      ) : (
        letter
      )}
    </span>
  );
}
