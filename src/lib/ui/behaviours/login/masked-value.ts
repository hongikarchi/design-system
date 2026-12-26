/* masked-value.ts: on the row: 보기 asks the page for the value and shows it for some seconds, 복사 asks for it and puts it
   on the clipboard. The value is only ever the text of one element, and only while it is shown: it is kept in no
   variable that outlives the press, in no attribute, and never in a field made for copying (so copy.ts is not used). */
import { $, on, type El } from '../../dom';

export interface MaskedValueOptions {
  /** Gives the value, asked anew at every press: to show it or to copy it. Null leaves it masked (the person was asked
      for a password and stopped); a refusal says that it could not be had. */
  ask: (why: 'show' | 'copy') => string | null | Promise<string | null>;
  /** How long the value stays, in seconds. */
  seconds?: number;
}

/** Returns what ends it: the value is taken out of the page, the clock and the buttons stop. */
export function wireMaskedValue(el: El, { ask, seconds = 20 }: MaskedValueOptions): () => void {
  const show: El | null = $('[data-show]', el),
    copy: El | null = $('[data-copy]', el),
    text = $('.ui-masked-value__text', el),
    left = $('.ui-masked-value__left', el),
    status = $('[role="status"]', el),
    ended = new AbortController();
  let clock: ReturnType<typeof setTimeout> | undefined,
    copied: ReturnType<typeof setTimeout> | undefined;
  const word = (b: El | null, words: string) => {
    if (b) $('[data-word]', b).textContent = words;
  };
  const set = (state: 'masked' | 'waiting' | 'shown' | 'failed', words: string, said: string) => {
    clearTimeout(clock);
    el.dataset.state = state;
    text.textContent = words;
    left.textContent = '';
    status.textContent = said;
    word(show, state === 'shown' ? '가리기' : '보기');
  };
  const count = (end: number) => {
    const now = Math.ceil((end - Date.now()) / 1000);
    if (now <= 0) return set('masked', '', '다시 가려졌습니다');
    left.textContent = `${now}초 남음`;
    clock = setTimeout(() => count(end), end - Date.now() - (now - 1) * 1000);
  };
  const press = async (b: El, why: 'show' | 'copy') => {
    if (why === 'show' && el.dataset.state === 'shown') return set('masked', '', '가려졌습니다');
    if ($('[aria-busy="true"]', el)) return;
    const was = el.dataset.state === 'shown';
    b.setAttribute('aria-busy', 'true');
    if (!was) set('waiting', '', '');
    try {
      const value = await ask(why);
      if (ended.signal.aborted) return;
      if (value === null) {
        if (el.dataset.state === 'waiting') set('masked', '', '');
      } else if (why === 'show') {
        set('shown', value, `값이 보입니다. ${seconds}초 뒤 다시 가려집니다`);
        count(Date.now() + seconds * 1000);
      } else {
        await navigator.clipboard.writeText(value);
        if (ended.signal.aborted) return;
        if (el.dataset.state === 'waiting') set('masked', '', '');
        status.textContent = '복사했습니다';
        word(copy, '복사됨');
        clearTimeout(copied);
        copied = setTimeout(() => word(copy, '복사'), 1600);
      }
    } catch {
      if (ended.signal.aborted) return;
      const failed = why === 'show' ? '가져오지 못했습니다' : '복사하지 못했습니다';
      set('failed', failed, failed);
    } finally {
      b.removeAttribute('aria-busy');
    }
  };
  const { signal } = ended;
  if (show) on(show, 'click', () => press(show, 'show'), { signal });
  if (copy) on(copy, 'click', () => press(copy, 'copy'), { signal });
  return () => {
    ended.abort();
    clearTimeout(copied);
    word(copy, '복사');
    set('masked', '', '');
  };
}
