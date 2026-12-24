import type { HTMLAttributes } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/login.css';
import {
  PASSWORD_LEVELS,
  PASSWORD_RULES,
  passwordLevel,
  type PasswordLevel,
} from '../../lib/ui/login-rules';
import { cx, dataProps } from '../../lib/ui/react';

/** 비밀번호 강도 (Password strength): how strong a new password is, under its PasswordField, as it is typed. Registry:
    `password-strength` in src/lib/ui/topics/login.ts; what makes one strong is src/lib/ui/login-rules.ts. */
export interface PasswordStrengthProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** The password as typed. */
  value: string;
  /** Worked out from `value`; a given one wins, for pictures. */
  level?: PasswordLevel;
}

export function PasswordStrength({ value, level, className, ...rest }: PasswordStrengthProps) {
  const shown = level ?? passwordLevel(value);
  const [word, bars] = PASSWORD_LEVELS[shown];
  return (
    <div
      className={cx('ui-password-strength', className)}
      {...dataProps({ level: shown })}
      {...rest}
    >
      <div
        className="ui-password-strength__meter"
        role="meter"
        aria-label="비밀번호 강도"
        aria-valuemin={0}
        aria-valuemax={4}
        aria-valuenow={bars}
        aria-valuetext={word}
      >
        <span className="ui-password-strength__bars">
          <i />
          <i />
          <i />
          <i />
        </span>
        <span className="ui-password-strength__word">{word}</span>
      </div>
      <ul className="ui-password-strength__rules" aria-label="조건">
        {PASSWORD_RULES.map(([key, words, met]) => (
          <li key={key} data-rule={key} data-met={met(value)}>
            {words}
          </li>
        ))}
      </ul>
    </div>
  );
}
