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

/** What ends the wiring a row has now. */
const wired = new WeakMap<El, () => void>();

/** Returns what ends it: the value is taken out of the page, the clock and the buttons stop, and an answer that is still
    to come is thrown away. A row that becomes another record's (a panel that goes from one record to the next) is ended,
    or wired again, which ends the one before: its name may stay the same, and only the page knows whose value it is. */
export function wireMaskedValue(el: El, { ask, seconds = 20 }: MaskedValueOptions): () => void {
  wired.get(el)?.();
  const show: El | null = $('[data-show]', el),
    copy: El | null = $('[data-copy]', el),
    text = $('.ui-masked-value__text', el),
    left = $('.ui-masked-value__left', el),
    status = $('[role="status"]', el),
    ended = new AbortController();
  let clock: ReturnType<typeof setTimeout> | undefined,
    copied: ReturnType<typeof setTimeout> | undefined;
  // the page may have put another row's content in its place, and not said so
  const gone = () => ended.signal.aborted || !text.isConnected;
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
      if (gone()) return;
      if (value === null) {
        if (el.dataset.state === 'waiting') set('masked', '', '');
      } else if (why === 'show') {
        set('shown', value, `값이 보입니다. ${seconds}초 뒤 다시 가려집니다`);
        count(Date.now() + seconds * 1000);
      } else {
        await navigator.clipboard.writeText(value);
        if (gone()) return;
        if (el.dataset.state === 'waiting') set('masked', '', '');
        status.textContent = '복사했습니다';
        word(copy, '복사됨');
        clearTimeout(copied);
        copied = setTimeout(() => word(copy, '복사'), 1600);
      }
    } catch {
      if (gone()) return;
      const failed = why === 'show' ? '가져오지 못했습니다' : '복사하지 못했습니다';
      set('failed', failed, failed);
    } finally {
      // ended, the button may be waiting for the next record's answer
      if (!ended.signal.aborted) b.removeAttribute('aria-busy');
    }
  };
  const { signal } = ended;
  const wire = (b: El | null, why: 'show' | 'copy') => {
    if (!b) return;
    on(b, 'click', () => press(b, why), { signal });
    // Enter held presses a button again and again, and each press is a question to the page: only the first counts
    on(b, 'keydown', (e) => e.repeat && e.key === 'Enter' && e.preventDefault(), { signal });
  };
  wire(show, 'show');
  wire(copy, 'copy');
  const stop = () => {
    if (signal.aborted) return;
    ended.abort();
    clearTimeout(copied);
    word(copy, '복사');
    for (const b of [show, copy]) b?.removeAttribute('aria-busy');
    set('masked', '', '');
  };
  wired.set(el, stop);
  return stop;
}
