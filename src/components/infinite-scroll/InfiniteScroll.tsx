import { useEffect, useRef, type HTMLAttributes, type ReactNode } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/navigation.css';
import { cx, dataProps, uiIcon } from '../../lib/ui/react';
import { Button } from '../button/Button';
import { InlineError } from '../inline-error/InlineError';

/** 무한 스크롤 (Infinite scroll): a list that is read on when its end comes into sight, with the line at its end that
    says what is happening. Registry: `infinite-scroll` in src/lib/ui/topics/navigation.ts. `children` is the list, a
    `List` as a rule. The page holds the `state`: `onMore` is called when the end is seen while it is `idle`, and by
    the button of `failed`; the page then sets `loading`, and after the answer `idle` (rows came), `failed` or `end`.
    An answer without rows is `end`, not `idle`: the end is still in sight, so `idle` would ask at once again. */
export interface InfiniteScrollProps extends HTMLAttributes<HTMLDivElement> {
  /** `none`: the page scrolls, for a screen that is the list. `box`: the list scrolls in a frame of its own, as high
      as `--_max` (a style) says. */
  frame?: 'box' | 'none';
  state?: 'idle' | 'loading' | 'failed' | 'end';
  /** Reads the next rows. */
  onMore?: () => void;
  /** What the end says, with the number when it is known: 10권을 모두 보았습니다. */
  endText?: ReactNode;
  /** The name of the list, for a screen reader. */
  'aria-label': string;
  children?: ReactNode;
}

export function InfiniteScroll({
  frame = 'box',
  state = 'idle',
  onMore,
  endText = '모두 보았습니다',
  children,
  className,
  ...rest
}: InfiniteScrollProps) {
  const box = useRef<HTMLDivElement>(null);
  const status = useRef<HTMLParagraphElement>(null);
  const more = useRef(onMore);
  useEffect(() => {
    more.current = onMore;
  });
  useEffect(() => {
    if (state !== 'idle') return;
    const seen = new IntersectionObserver((told) => {
      if (told.at(-1)!.isIntersecting) more.current?.();
    });
    seen.observe(status.current!);
    return () => seen.disconnect();
  }, [state]);
  const boxed = frame === 'box';
  const line = {
    idle: (
      <>
        {uiIcon('arrow-down', 's')}
        내리면 더 불러옵니다
      </>
    ),
    loading: (
      <>
        <i className="ui-infinite-scroll__spin" />
        불러오는 중
      </>
    ),
    failed: (
      <>
        <InlineError>더 불러오지 못했습니다.</InlineError>
        <Button
          variant="secondary"
          size="s"
          className="ui-infinite-scroll__retry"
          onClick={() => {
            box.current?.focus({ preventScroll: true }); // the button goes away
            onMore?.();
          }}
        >
          다시 시도
        </Button>
      </>
    ),
    end: (
      <>
        {endText}
        {boxed && (
          <button
            type="button"
            className="ui-infinite-scroll__again"
            onClick={() => {
              box.current!.scrollTop = 0;
              box.current!.focus({ preventScroll: true });
            }}
          >
            처음으로
          </button>
        )}
      </>
    ),
  };
  return (
    <div
      ref={box}
      className={cx('ui-infinite-scroll', className)}
      {...dataProps({ frame: boxed ? undefined : frame, state })}
      tabIndex={boxed ? 0 : -1}
      role="region"
      {...rest}
    >
      <div className="ui-infinite-scroll__list">{children}</div>
      <p ref={status} className="ui-infinite-scroll__status" role="status">
        <span data-when={state}>{line[state]}</span>
      </p>
    </div>
  );
}
