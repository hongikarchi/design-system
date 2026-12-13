/* content-path.ts: how the file-path part of content.ts cuts a path, names its button and copies. No DOM at import,
   so the registry (content.ts) and the React component (src/components/file-path/) share one rule. */

/** The button's name: what it copies, by the path's last name, so several paths in a list are told apart. */
export const copyLabel = (last: string) => `경로 복사: ${last}`;
export const copiedLabel = '복사됨';
/** What is said when a press copied the path, or could not. */
export const copySaid = (ok: boolean) => (ok ? '경로를 복사했습니다' : '복사하지 못했습니다');

/** A path cut for the line: the folders (they shrink first, to an ellipsis), the last name's head (it shrinks
    next), and its tail, kept whole: the extension, or the closing slash of a folder. "/" and "\" both divide. */
export function splitPath(full: string): { dir: string; head: string; tail: string; last: string } {
  const trimmed = full.replace(/[\\/]$/, '');
  const cut = Math.max(trimmed.lastIndexOf('/'), trimmed.lastIndexOf('\\')) + 1;
  const last = full.slice(cut);
  const m = /(\.[^.\\/]{1,8}|[\\/])$/.exec(last);
  const tail = m && m.index > 0 ? m[0] : '';
  return { dir: full.slice(0, cut), head: last.slice(0, last.length - tail.length), tail, last };
}

/** Copies a text: the clipboard API where the page may use it, else the old copy command (a page opened from disk),
    whose hidden field goes into the open dialog around `from`, since all outside a modal dialog is inert. Resolves to
    true only when something was copied. The same steps as copy-link's (share.ts). */
export async function copyText(text: string, from?: Element | null): Promise<boolean> {
  const legacy = () => {
    const last = document.activeElement as HTMLElement | null;
    const area = document.createElement('textarea');
    area.value = text;
    area.readOnly = true;
    area.className = 'ui-vh';
    area.style.position = 'fixed';
    area.style.top = '0';
    (from?.closest('dialog[open]') ?? document.body).append(area);
    area.focus({ preventScroll: true });
    area.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    area.parentNode?.removeChild(area);
    last?.focus({ preventScroll: true });
    return ok;
  };
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* not allowed here: the old command below */
  }
  return legacy();
}
