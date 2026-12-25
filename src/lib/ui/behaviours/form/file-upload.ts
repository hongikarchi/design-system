/* file-upload.ts: shows the chosen or dropped file; the cross brings the dropzone back. Turned off
   (data-disabled="true", which may change while the page is open), it takes no file and keeps the one shown: the
   input and the cross follow it as their own `disabled`, and a drop is refused, not opened by the browser. */
import { $, esc, on, type El } from '../../dom';
import { icon } from '../../icons';

export function wireFileUpload(el: El): void {
  const off = () => el.dataset.disabled === 'true';
  const sync = () =>
    el.querySelectorAll<HTMLInputElement | HTMLButtonElement>('input, button').forEach((b) => {
      b.disabled = off();
    });
  new MutationObserver(sync).observe(el, { attributes: true, attributeFilter: ['data-disabled'] });
  const input = $('input', el),
    empty = el.innerHTML;
  const size = (b: number) =>
    b > 1048576 ? (b / 1048576).toFixed(1) + 'MB' : Math.max(1, Math.round(b / 1024)) + 'KB';
  const show = (files: FileList | null) => {
    if (!files || !files.length) return;
    const f = files[0]!;
    el.dataset.state = 'filled';
    el.innerHTML = `<span class="ui-file-upload__file">${icon('file')}<span>${esc(f.name)}${files.length > 1 ? ` 외 ${files.length - 1}개` : ''}</span><i>${size(f.size)}</i><button type="button" aria-label="${esc(f.name)} 빼기">${icon('close', 's')}</button></span>`;
    sync();
  };
  on(el, 'change', (e) => {
    if (e.target.type === 'file' && !off()) show(e.target.files);
  });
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
    el.dataset.state = 'default';
    show(e.dataTransfer.files);
  });
  on(el, 'click', (e) => {
    if (!e.target.closest('.ui-file-upload__file button')) {
      if (el.dataset.state === 'filled') e.preventDefault();
      return;
    }
    e.preventDefault();
    if (off()) return;
    el.innerHTML = empty;
    el.dataset.state = 'default';
    sync();
  });
  void input;
}
