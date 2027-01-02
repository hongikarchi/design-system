/* file-upload.ts: shows the chosen or dropped file; the cross brings the dropzone back. What is shown is what the file
   input holds, so a form sends it: a dropped file is put in the input and told as a chosen one is, by one `change`. The
   input stays in the page while a file is shown, hidden. Turned off (data-disabled="true", which may change while the
   page is open), it takes no file and keeps the one shown: the input and the cross follow it as their own `disabled`,
   and a drop is refused, not opened by the browser. With `webkitdirectory` on the input a whole folder is chosen, and a
   drop is left to the page's own listener. */
import { $, esc, on, type El } from '../../dom';
import { droppedFiles } from '../../dropped-files';
import { icon } from '../../icons';

export function wireFileUpload(el: El): void {
  const off = () => el.dataset.disabled === 'true';
  const sync = () =>
    el.querySelectorAll<HTMLInputElement | HTMLButtonElement>('input, button').forEach((b) => {
      b.disabled = off();
    });
  new MutationObserver(sync).observe(el, { attributes: true, attributeFilter: ['data-disabled'] });
  const input = $<HTMLInputElement>('input', el),
    others = () => [...el.childNodes].filter((n) => n !== input),
    empty = others();
  const size = (b: number) =>
    b > 1048576 ? (b / 1048576).toFixed(1) + 'MB' : Math.max(1, Math.round(b / 1024)) + 'KB';
  /** Draws what the input holds. */
  const show = () => {
    const files = input.files!,
      f = files[0];
    el.dataset.state = f ? 'filled' : 'default';
    input.hidden = !!f;
    others().forEach((n) => n.remove());
    if (f)
      el.insertAdjacentHTML(
        'beforeend',
        `<span class="ui-file-upload__file">${icon('file')}<span>${esc(f.name)}${files.length > 1 ? ` 외 ${files.length - 1}개` : ''}</span><i>${size(f.size)}</i><button type="button" aria-label="${esc(f.name)} 빼기">${icon('close', 's')}</button></span>`,
      );
    else el.append(...empty);
    sync();
  };
  on(el, 'change', show);
  on(el, 'dragover', (e) => {
    e.preventDefault();
    if (off()) {
      e.dataTransfer.dropEffect = 'none';
      return;
    }
    if (el.dataset.state !== 'filled') el.dataset.state = 'dragover';
  });
  on(el, 'dragleave', () => {
    if (el.dataset.state === 'dragover') el.dataset.state = 'default';
  });
  on(el, 'drop', (e) => {
    e.preventDefault();
    if (off()) return;
    if (input.webkitdirectory) return show(); // what lies in a folder is for the page's own `drop`
    const files = droppedFiles(e.dataTransfer, input.multiple);
    if (!files) return show(); // a text, a link, a folder: as it was
    input.files = files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });
  on(el, 'click', (e) => {
    if (!e.target.closest('.ui-file-upload__file button')) {
      if (el.dataset.state === 'filled') e.preventDefault();
      return;
    }
    e.preventDefault();
    if (off()) return;
    input.value = '';
    show();
    input.focus(); // the cross that had it is gone
  });
  if (input.form) on(input.form, 'reset', () => setTimeout(show)); // the form empties the input after the event
  if (input.files!.length) show(); // chosen before this script was there
  input.autocomplete = 'off'; // or the browser fills it again, unseen, when a person goes back to the page
}
