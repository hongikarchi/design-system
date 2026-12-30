import { useEffect, useId, useRef, useState, type HTMLAttributes, type ReactNode } from 'react';
import '../../lib/ui/ui.css';
import '../../lib/ui/topics/basics.css';
import '../../lib/ui/topics/button-states.css';
import '../../lib/ui/topics/content.css';
import { dialogKeys, keepsKeys } from '../../lib/ui/dialog-tab';
import { keyStep, onSwipe } from '../../lib/ui/photo-steps';
import { cx, dataProps, uiIcon } from '../../lib/ui/react';
import { Button } from '../button/Button';

/** 사진 크게 보기 (Photo viewer): one photo opened large over the page, with its name, what can be done with it,
    its caption, and who put it up when. Registry: `photo-viewer` in src/lib/ui/topics/content.ts.
    Open is the caller's state: `open` shows it; `onClose` is called by the close button, the scrim and Escape. As the
    `Modal` component, it is drawn in place over its own scrim; focus goes to the close button and stays inside (Tab
    wraps), and goes back where it was on close. The fit button "실제 크기" is a toggle (aria-pressed): pressed, the
    photo is shown at its actual size and its ground scrolls; each opening starts again from `fit`.
    Of several photos one goes on to the next while it is open: `count` says how many, `index` which one is shown, and
    the page gives that one's photo, name and words when `onIndexChange` asks for it. The two buttons at the photo's
    sides, the arrow keys and a swipe go on; the foot says the place (2 / 3). */
export interface PhotoViewerProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  /** The fit it opens with: `contain` fits the photo to the window, `actual` shows it at its own size. */
  fit?: 'contain' | 'actual';
  open?: boolean;
  onClose?: () => void;
  /** Called when the fit button switches the fit. */
  onFitChange?: (fit: 'contain' | 'actual') => void;
  /** The photo: an `<img>` with its alt text. */
  children?: ReactNode;
  /** The photo's name, in the head; it names the dialog. */
  title: string;
  /** What can be done besides fitting and closing, as ghost `Button`s (download, delete), in the head. */
  actions?: ReactNode;
  /** What the person who put it up wrote about it. */
  caption?: ReactNode;
  /** Who put it up; the avatar shows its first letter. */
  uploader?: string;
  /** When, usually a `<time dateTime>`. */
  time?: ReactNode;
  /** How many photos there are; with more than one the viewer goes from one to the next. */
  count?: number;
  /** Which of them is shown, from 0. */
  index?: number;
  /** Called with the place of the photo to show. */
  onIndexChange?: (index: number) => void;
}

export function PhotoViewer({
  fit = 'contain',
  open = false,
  onClose,
  onFitChange,
  children,
  title,
  actions,
  caption,
  uploader,
  time,
  count = 1,
  index = 0,
  onIndexChange,
  className,
  onKeyDown,
  ...rest
}: PhotoViewerProps) {
  const box = useRef<HTMLDivElement>(null);
  const tools = useRef<HTMLSpanElement>(null);
  const titleId = useId();
  const [shown, setShown] = useState(fit);
  const stage = useRef<HTMLDivElement>(null);
  /* each opening, and each photo gone on to, starts again from the given fit */
  useEffect(() => {
    if (open) setShown(fit);
    stage.current?.scrollTo(0, 0);
  }, [open, fit, index]);
  const several = count > 1;
  const step = (k: number) => {
    const to = index + k;
    if (k && to >= 0 && to < count) onIndexChange?.(to);
  };
  const go = useRef(step);
  useEffect(() => {
    go.current = step;
  });
  useEffect(() => {
    if (open && several) return onSwipe(stage.current!, (k) => go.current(k));
  }, [open, several]);
  useEffect(() => {
    if (!open || !box.current) return;
    const back = document.activeElement as HTMLElement | null;
    const end = keepsKeys(box.current);
    /* the close button is the last of the head's buttons */
    ((tools.current?.lastElementChild as HTMLElement | null) ?? box.current).focus();
    return () => {
      end();
      back?.focus?.();
    };
  }, [open]);
  if (!open) return null;
  const actual = shown === 'actual';
  const toggle = () => {
    const next = actual ? 'contain' : 'actual';
    setShown(next);
    onFitChange?.(next);
  };
  const photo = (
    <div
      ref={stage}
      className="ui-photo-viewer__stage"
      role="region"
      /* only a scrolling stage needs the keyboard (arrow keys scroll it) */
      tabIndex={actual ? 0 : undefined}
      aria-label={`사진, ${actual ? '실제 크기' : '창에 맞춤'}`}
    >
      {children}
    </div>
  );
  return (
    <>
      <div
        ref={box}
        className={cx('ui-photo-viewer ui-layer', className)}
        {...dataProps({ fit: shown, count: several ? String(count) : undefined })}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onKeyDown={dialogKeys((e) => {
          onKeyDown?.(e);
          if (several && !e.defaultPrevented) step(keyStep(e.nativeEvent));
        }, onClose)}
        {...rest}
      >
        <header className="ui-photo-viewer__head">
          <h2 className="ui-photo-viewer__title" id={titleId}>
            {title}
          </h2>
          <span className="ui-photo-viewer__actions" ref={tools}>
            <Button
              variant="ghost"
              size="s"
              icon="start"
              iconContent={uiIcon('maximize')}
              className="ui-state-selected"
              aria-pressed={actual}
              onClick={toggle}
            >
              실제 크기
            </Button>
            {actions}
            <Button
              variant="ghost"
              size="s"
              icon="only"
              iconContent={uiIcon('close')}
              aria-label="닫기"
              onClick={onClose}
            />
          </span>
        </header>
        {several ? (
          <div className="ui-photo-viewer__view">
            {photo}
            {[-1, 1].map((k) => (
              <button
                key={k}
                type="button"
                className="ui-photo-viewer__step"
                data-step={k}
                aria-label={k < 0 ? '이전 사진' : '다음 사진'}
                /* not disabled: the focus stays on it at the last photo */
                aria-disabled={index + k < 0 || index + k >= count || undefined}
                onClick={() => step(k)}
              >
                {uiIcon(k < 0 ? 'chevron-left' : 'chevron-right')}
              </button>
            ))}
          </div>
        ) : (
          photo
        )}
        {(caption != null || uploader != null || time != null || several) && (
          <footer className="ui-photo-viewer__foot">
            {caption != null && <p className="ui-photo-viewer__caption">{caption}</p>}
            {(uploader != null || time != null || several) && (
              <span className="ui-photo-viewer__by">
                {uploader != null && (
                  <>
                    <span className="ui-avatar" data-size="s" aria-hidden="true">
                      {uploader.slice(0, 1)}
                    </span>
                    <b>{uploader}</b>
                  </>
                )}
                {time}
                {several && (
                  <>
                    <span className="ui-photo-viewer__place" aria-hidden="true">
                      {index + 1} / {count}
                    </span>
                    <span className="ui-vh" role="status">
                      {title}, {count}장 중 {index + 1}번째
                    </span>
                  </>
                )}
              </span>
            )}
          </footer>
        )}
      </div>
      <div
        className="ui-photo-viewer__scrim"
        aria-hidden="true"
        // a press on the scrim leaves the field it was in, but not the dialog: Escape and Tab go on
        onMouseDown={(e) => {
          e.preventDefault();
          // the cast: TypeScript before 6 does not know the option
          box.current?.focus({ focusVisible: false } as FocusOptions);
        }}
        onClick={onClose}
      />
    </>
  );
}
