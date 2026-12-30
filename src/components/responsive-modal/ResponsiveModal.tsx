import { BottomSheet, type BottomSheetProps } from '../bottom-sheet/BottomSheet';
import { cx } from '../../lib/ui/react';

/** 반응형 모달 (Responsive modal): one layer for a phone and a PC. In a window narrower than 40rem it is a bottom
    sheet, from there on a window in the middle, as a Modal. Registry: `responsive-modal` in
    src/lib/ui/topics/feedback.ts. It is one BottomSheet whose form the stylesheet alone changes: the focus, Escape, a
    phone's keyboard and a refused save are the sheet's, and what was typed stays while the window changes its width.
    `open` shows it; the close button, the scrim and Escape call `onClose`. The body is a column, as the Modal's. */
export interface ResponsiveModalProps extends Omit<BottomSheetProps, 'type' | 'closable'> {
  /** The width of the window form: `m` for a few fields, `s` for something narrow (a calendar), `l` for two
      calendars side by side. */
  size?: 'm' | 's' | 'l';
  /** Where the window form stands. `bottom`: at the foot of the page, as the sheet on a phone does. The page behind stays
      in its own colours, on a phone too, for a choice whose effect is watched there (the period of a chart). A press on
      the page still closes the window. */
  place?: 'middle' | 'bottom';
}

export function ResponsiveModal({
  size = 'm',
  place = 'middle',
  className,
  ...rest
}: ResponsiveModalProps) {
  return (
    <BottomSheet
      type="content"
      closable="true"
      className={cx('ui-responsive-modal', className)}
      data-size={size}
      data-place={place === 'bottom' ? place : undefined}
      {...rest}
    />
  );
}
