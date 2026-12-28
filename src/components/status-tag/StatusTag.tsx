import { createContext, useContext, type HTMLAttributes, type ReactNode } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/basics.css';
import { cx, dataProps, uiIcon } from '../../lib/ui/react';

/** The status of a work item: seven open ones and closed. `ask` waits for the answer of the one looking, `waiting` for
    someone outside; `blocked` waits for someone to clear it; `hold` was set aside on purpose, so it has no hue. */
export type WorkStatus =
  'todo' | 'doing' | 'review' | 'ask' | 'waiting' | 'blocked' | 'hold' | 'closed';

/** The sign of each status, as the registry's status tag draws it. */
export const statusSigns: Record<WorkStatus, string> = {
  todo: 'circle',
  doing: 'clock',
  review: 'eye',
  ask: 'help',
  waiting: 'hourglass',
  blocked: 'x-circle',
  hold: 'pause',
  closed: 'check-circle',
};

/** The signs as pies that fill as the work goes on, for the statuses that are a step of it; the others keep theirs. */
export const statusPies: Partial<Record<WorkStatus, string>> = {
  todo: 'pie-empty',
  doing: 'pie-quarter',
  review: 'pie-half',
  waiting: 'pie-three-quarters',
  ask: 'pie-dot',
};

/** Which signs the statuses under it have, given once around a project's screens: `icon` (the default) or `pie`. */
export const StatusSigns = createContext<'icon' | 'pie'>('icon');

/** The name of a status's icon where it is drawn. */
export const useStatusSign = (status: WorkStatus, sign?: 'icon' | 'pie'): string => {
  const all = useContext(StatusSigns);
  return ((sign ?? all) === 'pie' && statusPies[status]) || (statusSigns[status] ?? 'circle');
};

/** The word of each status, as the registry writes it. */
export const statusWords: Record<WorkStatus, string> = {
  todo: '할 일',
  doing: '진행 중',
  review: '검토 중',
  ask: '확인 필요',
  waiting: '외부 대기',
  blocked: '막힘',
  hold: '보류',
  closed: '닫힘',
};

/** A project's own words for the statuses (`{ closed: '완료' }`), given once around its screens: every status tag and
    status count under it says them where it has no label of its own. A status left out keeps its word. */
export const StatusWords = createContext<Partial<Record<WorkStatus, string>>>({});

/** The word of a status where it is drawn. */
export const useStatusWord = (status: WorkStatus): string =>
  useContext(StatusWords)[status] ?? statusWords[status];

/** 작업 상태 태그 (Status tag): the status of one work item; the word, its sign and its hue always come together; not
    pressed. Registry: `status-tag` in src/lib/ui/topics/basics.ts. */
export interface StatusTagProps extends HTMLAttributes<HTMLSpanElement> {
  status?: WorkStatus;
  /** The pill by default. `quiet`: the heading of a group of items on a dense screen, the sign and the word at a
      title's weight with no pill round them. `text`: in a row of text, the sign and the word as the row's own words are,
      in their size, weight and colour. `sign`: the sign alone, for a dense row; its word is still read. */
  look?: 'default' | 'quiet' | 'text' | 'sign';
  /** The sign: the status's own `icon`, or a `pie` that fills as the work goes on. Left out, what `StatusSigns` says. */
  sign?: 'icon' | 'pie';
  /** The label; by default (or when empty) the status word, the project's own where `StatusWords` gives one. */
  children?: ReactNode;
}

export function StatusTag({
  status = 'todo',
  look = 'default',
  sign,
  children,
  className,
  ...rest
}: StatusTagProps) {
  const word = useStatusWord(status);
  const drawn = useStatusSign(status, sign);
  const label = children === '' || children == null ? word : children;
  return (
    <span
      className={cx('ui-status-tag', className)}
      {...dataProps({
        status,
        look: look === 'default' ? undefined : look,
        sign: sign === 'pie' ? sign : undefined,
      })}
      {...rest}
    >
      {uiIcon(drawn)}
      {look === 'sign' ? <span className="ui-vh">{label}</span> : label}
    </span>
  );
}
