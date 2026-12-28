/* masked-value.ts: on the row: 보기 asks the page for the value and shows it for some seconds, 복사 asks for it and puts it
   on the clipboard. The value is only ever the text of one element, and only while it is shown: it is kept in no
   variable that outlives the press, in no attribute, and never in a field made for copying (so copy.ts is not used).
   Where the page decides when a value is seen (after a fingerprint, two rows at once), wireMaskedValueByPage: there a
   button only tells the page that it was pressed.
   A row with data-disabled="true" is off: its buttons are faint and answer nothing, but 가리기 does. They say so with
   aria-disabled, not disabled, so the focus stays on the one that was pressed: after a change of data-disabled, markOff
   writes that.
   What a page puts under a row (.ui-masked-value__below: the seconds left, a field) is the page's own: nothing here reads
   it or writes into it. No masked value goes in there: its own buttons would count as the page's. */
import { $, $$, on, type El } from '../../dom';

export interface MaskedValueOptions {
  /** Gives the value, asked anew at every press: to show it or to copy it. Null leaves it masked (the person was asked
      for a password and stopped); a refusal says that it could not be had. */
  ask: (why: 'show' | 'copy') => string | null | Promise<string | null>;
  /** How long the value stays, in seconds. */
  seconds?: number;
}

/** What a row shows now, where the page decides. */
export interface MaskedValueNow {
  /** The value, while it is to be seen. Left out, null or empty the row is masked, and the value is out of the page. It is
      taken only while the row is on the page: an answer that comes when the row is gone is written nowhere. */
  value?: string | null;
  /** The page is on its way to the value: the dots are faint and no button answers but 가리기. */
  waiting?: boolean;
  /** Why it could not be opened or copied, written under the row until a call without it. */
  error?: string;
  /** It cannot be opened or copied now: the buttons are faint and are not pressed. A value that is seen can still be
      hidden. */
  disabled?: boolean;
}

/** What ends the wiring a row has now. */
const wired = new WeakMap<El, () => void>();

/** Not what the page put under the row. */
const OWN = ':not(.ui-masked-value__below *)';
const SHOW = `[data-show]${OWN}`,
  COPY = `[data-copy]${OWN}`,
  STATUS = `[role="status"]${OWN}`;

/** Says that the value came or went, by the name the buttons call it, which may be more than the row shows (관리자
    비밀번호). */
function sayer(el: El): (words: string) => string {
  const name = $(`:is(${SHOW}, ${COPY}) > .ui-vh`, el) ?? $('.ui-masked-value__name', el);
  return (words) => `${name.textContent!.trim()} 값이 ${words}`;
}

const isOff = (el: El, b: El) =>
  el.dataset.disabled === 'true' && !(el.dataset.state === 'shown' && b.matches('[data-show]'));
/** Writes on the buttons which of them are off, from the row's data-disabled and data-state. */
export function markOff(el: El): void {
  for (const b of $$(`${SHOW}, ${COPY}`, el))
    if (isOff(el, b)) b.setAttribute('aria-disabled', 'true');
    else b.removeAttribute('aria-disabled');
}
/** `press` at a click, but where the button is off: that is no press, for what the row stands in either. Enter held presses
    a button again and again, and each press is a question to the page or to the person: only the first counts. */
function wire(el: El, b: El | null, press: (b: El) => void, signal: AbortSignal): void {
  if (!b) return;
  const click = (e: Event) => {
    if (!isOff(el, b)) return press(b);
    e.preventDefault();
    e.stopPropagation();
  };
  on(b, 'click', click, { signal });
  on(b, 'keydown', (e) => e.repeat && e.key === 'Enter' && e.preventDefault(), { signal });
}

/** Returns what ends it: the value is taken out of the page, the clock and the buttons stop, and an answer that is still
    to come is thrown away. A row that becomes another record's (a panel that goes from one record to the next) is ended,
    or wired again, which ends the one before: its name may stay the same, and only the page knows whose value it is. */
export function wireMaskedValue(el: El, { ask, seconds = 20 }: MaskedValueOptions): () => void {
  wired.get(el)?.();
  const show: El | null = $(SHOW, el),
    copy: El | null = $(COPY, el),
    text = $('.ui-masked-value__text', el),
    left = $('.ui-masked-value__left', el),
    status = $(STATUS, el),
    say = sayer(el),
    ended = new AbortController();
  let clock: ReturnType<typeof setTimeout> | undefined,
    copied: ReturnType<typeof setTimeout> | undefined;
  // the page may have put another row's content in its place, and not said so
  const gone = () => ended.signal.aborted || !text.isConnected;
  const word = (b: El | null, words: string) => {
    if (!b) return;
    $('[data-word]', b).textContent = words;
    b.toggleAttribute('data-done', words === '복사됨'); // where the button is a sign, the sign changes
  };
  const set = (state: 'masked' | 'waiting' | 'shown' | 'failed', words: string, said: string) => {
    clearTimeout(clock);
    el.dataset.state = state;
    text.textContent = words;
    left.textContent = '';
    status.textContent = said;
    word(show, state === 'shown' ? '가리기' : '보기');
    markOff(el);
  };
  const count = (end: number) => {
    const now = Math.ceil((end - Date.now()) / 1000);
    if (now <= 0) return set('masked', '', say('다시 가려졌습니다'));
    left.textContent = `${now}초 남음`;
    clock = setTimeout(() => count(end), end - Date.now() - (now - 1) * 1000);
  };
  const press = async (b: El, why: 'show' | 'copy') => {
    if (why === 'show' && el.dataset.state === 'shown')
      return set('masked', '', say('가려졌습니다'));
    if ($(`[aria-busy="true"]${OWN}`, el)) return;
    const was = el.dataset.state === 'shown';
    b.setAttribute('aria-busy', 'true');
    if (!was) set('waiting', '', '');
    try {
      const value = await ask(why);
      if (gone()) return;
      if (value === null) {
        if (el.dataset.state === 'waiting') set('masked', '', '');
      } else if (why === 'show') {
        set('shown', value, say(`보입니다. ${seconds}초 뒤 다시 가려집니다`));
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
  wire(el, show, (b) => press(b, 'show'), signal);
  wire(el, copy, (b) => press(b, 'copy'), signal);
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

/** The page decides: a press on 보기, 가리기 or 복사 only calls `onPress`, and what is returned writes the row, all of it at
    every call: `set({ value })` shows it, `set({})` masks it, also in a row that is off the page. Give two rows their
    values in one go to open both with one press. A row that becomes another record's is wired again: that masks it, and
    leaves the calls of the wiring before without effect, so an answer that comes late is not written into it.
    The page copies: with `navigator.clipboard.writeText(value)` itself, not with copyText (copy.ts), which puts the value
    into a hidden field where the clipboard refuses. Where it does refuse, say so (`error`, or a toast). */
export function wireMaskedValueByPage(
  el: El,
  { onPress }: { onPress?: (what: 'show' | 'hide' | 'copy') => void } = {},
): (now: MaskedValueNow) => void {
  wired.get(el)?.();
  const show: El | null = $(SHOW, el),
    copy: El | null = $(COPY, el),
    text = $('.ui-masked-value__text', el),
    status = $(STATUS, el),
    say = sayer(el),
    ended = new AbortController(),
    { signal } = ended;
  const seen = () => el.dataset.state === 'shown';
  const mark = (name: 'disabled' | 'error', is: boolean) => {
    if (is) el.dataset[name] = 'true';
    else delete el.dataset[name];
  };
  const set = ({ value, waiting, error, disabled }: MaskedValueNow) => {
    if (signal.aborted) return;
    const was = seen(),
      is = !!value && text.isConnected;
    el.dataset.state = is ? 'shown' : waiting ? 'waiting' : 'masked';
    mark('disabled', !!disabled);
    mark('error', !!error);
    text.textContent = is ? value : '';
    if (was !== is) status.textContent = say(is ? '보입니다' : '가려졌습니다');
    if (show) $('[data-word]', show).textContent = is ? '가리기' : '보기';
    for (const b of [show, copy])
      if (waiting && !(is && b === show)) b?.setAttribute('aria-busy', 'true');
      else b?.removeAttribute('aria-busy');
    markOff(el);
    const before = $('.ui-masked-value__error', el);
    if ((before?.textContent ?? '') === (error ?? '')) return; // read out once, not at every call
    before?.remove();
    if (!error) return;
    const why = document.createElement('p');
    why.className = 'ui-masked-value__error';
    why.setAttribute('role', 'alert');
    why.textContent = error;
    status.before(why);
  };
  const tell = (b: El, what: 'show' | 'hide' | 'copy') =>
    b.getAttribute('aria-busy') !== 'true' && onPress?.(what);
  wire(el, show, (b) => tell(b, seen() ? 'hide' : 'show'), signal);
  wire(el, copy, (b) => tell(b, 'copy'), signal);
  wired.set(el, () => {
    set({});
    ended.abort();
  });
  return set;
}
