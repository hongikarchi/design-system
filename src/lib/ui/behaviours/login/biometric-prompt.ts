/* biometric-prompt.ts: on the dialog: a press on the sensor asks the page to read a finger or a face, and what it has
   read is shown by the sensor's sign and in words. Closed, it waits again */
import { $, on, type El } from '../../dom';
import { icon } from '../../icons';

export const BIO: Record<string, { glyph: string; title: string; wait: string; press: string }> = {
  fingerprint: {
    glyph: 'fingerprint',
    title: '지문으로 로그인',
    wait: '센서에 손가락을 올려 주세요',
    press: '지문 인식해 보기',
  },
  face: {
    glyph: 'scan-face',
    title: '얼굴로 로그인',
    wait: '화면을 바라봐 주세요',
    press: '얼굴 인식해 보기',
  },
};
export const BIO_SAYS: Record<string, string> = {
  scanning: '확인하는 중',
  success: '확인했습니다',
  failed: '인식하지 못했습니다. 다시 해 주세요',
};
export const glyph = (name: string) =>
  icon(name).replace('class="ui-icon"', 'class="ui-icon ui-biometric-prompt__glyph"');

export function wireBiometricPrompt(
  el: El,
  {
    onScan,
  }: {
    /** Called after a press on the sensor, with what shows how that reading went: 'success' or 'failed'. It counts
        until the dialog closes: what comes later is not shown. Left out, nothing is read and the prompt says that it
        is checking until it is closed. */
    onScan?: (set: (state: string) => void) => void;
  } = {},
): void {
  const t = BIO[el.dataset.type!]!,
    sensor = $('.ui-biometric-prompt__sensor', el),
    text = $('.ui-biometric-prompt__text', el);
  let reading = 0; // the one the sensor shows
  const set = (state: string) => {
    el.dataset.state = state;
    sensor.innerHTML = glyph(state === 'success' ? 'check' : t.glyph);
    text.textContent = BIO_SAYS[state] || t.wait;
  };
  on(sensor, 'click', () => {
    if (el.dataset.state === 'scanning' || el.dataset.state === 'success') return;
    const mine = ++reading;
    set('scanning');
    onScan?.((state) => {
      if (mine === reading) set(state);
    });
  });
  on(el, 'close', () => {
    reading++;
    set('waiting');
  });
}
