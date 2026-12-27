/* shell.ts: what the page asks of the program's own window (desktop/): the system's folder dialog, which a page cannot
   open for itself. In a browser there is no such window, and a path is typed (docs/SPEC.md, "프로젝트 연결"). */

interface Shell {
  /** Windows, WebView2. */
  chrome?: {
    webview?: {
      postMessage(message: string): void;
      addEventListener(type: 'message', listen: (e: MessageEvent) => void): void;
      removeEventListener(type: 'message', listen: (e: MessageEvent) => void): void;
    };
  };
  /** macOS, WKWebView: it answers with an event of the name `shell` on the window. */
  webkit?: { messageHandlers?: { shell?: { postMessage(message: string): void } } };
}
const shell = (): Shell => window as unknown as Shell;

/** Whether the page stands in the program's own window. */
export const inWindow = (): boolean =>
  !!(shell().chrome?.webview ?? shell().webkit?.messageHandlers?.shell);

/** Opens the system's folder dialog; gives the chosen folder's whole path, or null when none was chosen. */
export function pickFolder(): Promise<string | null> {
  const windows = shell().chrome?.webview;
  const mac = shell().webkit?.messageHandlers?.shell;
  return new Promise((done) => {
    const listen = (e: Event) => {
      const answer = (e as MessageEvent).data as { type?: string; folder?: string | null } | null;
      if (answer?.type !== 'folder') return;
      windows?.removeEventListener('message', listen);
      window.removeEventListener('shell', listen);
      done(answer.folder ?? null);
    };
    if (windows) windows.addEventListener('message', listen);
    else if (mac) window.addEventListener('shell', listen);
    else return done(null);
    (windows ?? mac)!.postMessage('pick-folder');
  });
}

/** What the window says of itself: its version, its update, whether it starts with the computer. */
export interface ShellState {
  version: string;
  /** `idle`: not looked yet; `ready`: a newer one is fetched and waits; `unavailable`: a copy that is not
      installed has none. On macOS the updates are Sparkle's, which says nothing before it is asked: `ask`. */
  update:
    'idle' | 'checking' | 'downloading' | 'current' | 'ready' | 'unavailable' | 'error' | 'ask';
  /** The version found newer, while it is fetched and once it waits. */
  available: string | null;
  /** When the last look answered (ISO), on Windows. */
  checkedAt?: string | null;
  /** When this version put itself in place, without the person (ISO); null when they did it. On Windows. */
  updatedAt?: string | null;
  autostart: boolean;
}

/** Sends the window one thing to do; its answer, and any later change, comes as a `state`. */
function tell(message: string): void {
  (shell().chrome?.webview ?? shell().webkit?.messageHandlers?.shell)?.postMessage(message);
}

/** Listens to what the window says of itself; asks for it at once. Gives what stops listening. */
export function shellState(listen: (state: ShellState) => void): () => void {
  const windows = shell().chrome?.webview;
  const take = (e: Event) => {
    const answer = (e as MessageEvent).data as ({ type?: string } & ShellState) | null;
    if (answer?.type === 'state') listen(answer);
  };
  if (windows) windows.addEventListener('message', take);
  else window.addEventListener('shell', take);
  tell('state');
  return () => {
    windows?.removeEventListener('message', take);
    window.removeEventListener('shell', take);
  };
}
/** 업데이트 확인 and 지금 업데이트: the window looks now, or puts a fetched version in place and starts again. */
export const updateNow = () => tell('update-now');
export const setAutostart = (on: boolean) => tell(on ? 'autostart-on' : 'autostart-off');
export const openAccountSwitch = () => tell('open-accountswitch');
/** What here is not saved: `changed` values, which are still there when the program starts again, or something
    `unsaved` that ends with the page. */
export type Unsaved = 'changed' | 'unsaved' | 'saved';
/** The window on Windows updates the program by itself, and ends a page that was closed long ago, but not while something
    here is unsaved (unsaved.ts). */
export const tellUnsaved = (now: Unsaved) => shell().chrome?.webview?.postMessage(now);

/** The window on Windows covers its page until something is drawn: the second frame comes when the first is on screen. */
export const tellDrawn = () =>
  requestAnimationFrame(() =>
    requestAnimationFrame(() => shell().chrome?.webview?.postMessage('drawn')),
  );

/** The window's tray menu asks for the settings: the page opens that screen. */
export function onOpenSettings(open: () => void): () => void {
  const windows = shell().chrome?.webview;
  const take = (e: Event) => {
    if (((e as MessageEvent).data as { type?: string } | null)?.type === 'open-settings') open();
  };
  if (windows) windows.addEventListener('message', take);
  else window.addEventListener('shell', take);
  return () => {
    windows?.removeEventListener('message', take);
    window.removeEventListener('shell', take);
  };
}
