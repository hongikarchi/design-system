/* otp-input.ts: one digit per box. Typing moves on, Backspace moves back, a paste fills the row. Sends ui-change on
   every edit and ui-complete (detail: the code) when every box is filled */
import { $$, on, type El } from '../../dom';

export function wireOtpInput(el: El): void {
  const boxes = $$('.ui-otp-input__box', el);
  const tell = () => {
    const code = boxes.map((b) => b.value).join('');
    el.dispatchEvent(new CustomEvent('ui-change', { bubbles: true, detail: code }));
    if (code.length === boxes.length)
      el.dispatchEvent(new CustomEvent('ui-complete', { bubbles: true, detail: code }));
  };
  const fill = (from: number, digits: string) => {
    let i = from;
    digits.split('').forEach((d) => {
      if (i < boxes.length) boxes[i++]!.value = d;
    });
    boxes[Math.min(i, boxes.length - 1)]!.focus();
    tell();
  };
  boxes.forEach((b, i) => {
    on(b, 'focus', () => b.select());
    on(b, 'input', (e) => {
      /* one typed key replaces what the box held; anything longer (autofill) spreads over the row */
      const d = (e.inputType === 'insertText' && e.data ? e.data : b.value).replace(/\D/g, '');
      b.value = '';
      if (d) fill(i, d);
      else tell();
    });
    on(b, 'keydown', (e) => {
      if (e.key === 'Backspace') {
        e.preventDefault();
        if (b.value) b.value = '';
        else if (i) {
          boxes[i - 1]!.value = '';
          boxes[i - 1]!.focus();
        }
        tell();
      } else if (e.key === 'ArrowLeft' && i) {
        e.preventDefault();
        boxes[i - 1]!.focus();
      } else if (e.key === 'ArrowRight' && i < boxes.length - 1) {
        e.preventDefault();
        boxes[i + 1]!.focus();
      }
    });
    on(b, 'paste', (e) => {
      e.preventDefault();
      const d = ((e.clipboardData && e.clipboardData.getData('text')) || '').replace(/\D/g, '');
      if (!d) return;
      if (d.length >= boxes.length)
        boxes.forEach((x) => {
          x.value = '';
        });
      fill(d.length >= boxes.length ? 0 : i, d);
    });
  });
}
