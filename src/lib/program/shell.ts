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
