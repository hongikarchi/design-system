// The program's window on Windows as a check sees and drives it from outside, of a released version too: found
// by its title, since tao keeps a tiny window besides that Windows takes for the main one. Nothing here presses a key
// or moves the mouse; what a person does with them comes as a message to the window.
import { execFile, execFileSync } from 'node:child_process';
import { promisify } from 'node:util';

export const powershell = (script: string, timeout?: number): string =>
  execFileSync('powershell', ['-NoProfile', '-NonInteractive', '-Command', script], {
    encoding: 'utf8',
    windowsHide: true,
    timeout,
  }).trim();

/** The same while the check goes on: a check that does several things side by side stands still in the other. */
export const powershellBeside = async (script: string): Promise<string> => {
  const args = ['-NoProfile', '-NonInteractive', '-Command', script];
  const { stdout } = await promisify(execFile)('powershell', args, { windowsHide: true });
  return stdout.trim();
};

const USER = `Add-Type -Namespace Trial -Name User -MemberDefinition @'
  delegate bool Each(IntPtr window, IntPtr given);
  [DllImport("user32.dll")] static extern bool EnumWindows(Each each, IntPtr given);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr window, System.Text.StringBuilder text, int size);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr window, out uint process);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr window);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr window, int[] place);
  [DllImport("user32.dll")] public static extern bool MoveWindow(IntPtr window, int x, int y, int wide, int high, bool draw);
  [DllImport("user32.dll")] public static extern IntPtr GetWindow(IntPtr window, int which);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetWindowText(IntPtr window, System.Text.StringBuilder text, int size);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetMenuString(IntPtr menu, uint item, System.Text.StringBuilder text, int size, uint by);
  [DllImport("user32.dll")] public static extern int GetMenuItemCount(IntPtr menu);
  [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr window, uint message, IntPtr wide, IntPtr narrow);
  [DllImport("user32.dll")] public static extern bool SendNotifyMessage(IntPtr window, uint message, IntPtr wide, IntPtr narrow);
  [DllImport("user32.dll")] public static extern IntPtr SendMessageTimeout(IntPtr window, uint message, IntPtr wide, IntPtr narrow, uint how, uint within, out IntPtr answer);
  // all at once: a walk from one window to the next ends early when another program's window comes or goes meanwhile
  public static IntPtr[] Of(int[] own, string kind, string title) {
    var found = new System.Collections.Generic.List<IntPtr>();
    EnumWindows((window, given) => {
      uint process; GetWindowThreadProcessId(window, out process);
      if (Array.IndexOf(own, (int)process) < 0) return true;
      var text = new System.Text.StringBuilder(500);
      GetClassName(window, text, 500);
      if (kind != null && text.ToString() != kind) return true;
      text.Clear(); GetWindowText(window, text, 500);
      if (title == null || text.ToString() == title) found.Add(window);
      return true;
    }, IntPtr.Zero);
    return found.ToArray();
  }
'@
function Find-Of($own, $kind, $title) { [Trial.User]::Of([int[]]$own, $kind, $title) }
function Notify-To($window, $message, $wide) { [void][Trial.User]::SendNotifyMessage($window, $message, [IntPtr]$wide, [IntPtr]0) }
function Send-To($window, $message, $wide, $narrow) { [void][Trial.User]::PostMessage($window, $message, [IntPtr]$wide, [IntPtr]$narrow) }
`;

const ALL = (own: string) =>
  `${USER}$window = @(Find-Of @(${own}) ([NullString]::Value) 'Design System')[0]; `;
const SHOWN = (own: string) =>
  `${USER}$window = @(Find-Of @(${own}) ([NullString]::Value) 'Design System' | Where-Object { [Trial.User]::IsWindowVisible($_) })[0]; `;
const SHOWS = (own: string) => `${SHOWN(own)}if ($window) { "$window" } else { '0' }`;
// a menu that a person's Alt opened is left first (WM_CANCELMODE): it would keep the command from being heard. Sent, as a
// press on the title bar sends it, and not posted: a command that is posted while the program waits for an answer of its
// browser is thrown away by Windows
const COMMAND = (own: string, what: number) =>
  `${SHOWN(own)}if ($window) { Notify-To $window 0x1F 0; Notify-To $window 0x112 ${what} }`;
const CROSS = 0xf060;
const MINIMISE = 0xf020;

/** What a check that does several things side by side needs of `shellWindow`. */
export const windowBeside = (own: string) => ({
  shows: async (): Promise<boolean> => (await powershellBeside(SHOWS(own))) !== '0',
  cross: () => powershellBeside(COMMAND(own, CROSS)),
  minimise: () => powershellBeside(COMMAND(own, MINIMISE)),
});

/** The windows of a program. `own` is PowerShell that gives the numbers of its processes. */
export function shellWindow(own: string) {
  /** Reads into $said what it says around or over its page. */
  const read = (press = false) => `
          $said = ''
          $part = [Trial.User]::GetWindow($window, 5)
          while ($part -ne [IntPtr]::Zero) {
            $text = New-Object System.Text.StringBuilder 500
            [void][Trial.User]::GetWindowText($part, $text, 500)
            if ([Trial.User]::IsWindowVisible($part)) {
              $said += $text.ToString()
              if ($${press} -and $text.ToString().Contains('[')) { Send-To $part 0xF5 0 0 }
            }
            $part = [Trial.User]::GetWindow($part, 2)
          }`;
  return {
    /** Its number while it shows, minimised too; else '0'. */
    shows: (): string => powershell(SHOWS(own)),
    /** As its cross does it. A bare WM_CLOSE is the task manager's to a window of 0.30 and before, which then ends. */
    cross: () => void powershell(COMMAND(own, CROSS)),
    minimise: () => void powershell(COMMAND(own, MINIMISE)),
    /** Where it stands, on the screen's grid of 96 dots; moved there first when a place is given. */
    place: (...to: [number, number, number, number] | []): string =>
      powershell(`${SHOWN(own)}
        ${to.length ? `[void][Trial.User]::MoveWindow($window, ${to.join()}, $true)` : ''}
        $place = [int[]]::new(4); [void][Trial.User]::GetWindowRect($window, $place); $place -join ' '`),
    /** Whether it answers within a second. */
    answers: (): boolean =>
      powershell(
        `${ALL(own)}$answer = [IntPtr]::Zero
        [Trial.User]::SendMessageTimeout($window, 0, [IntPtr]::Zero, [IntPtr]::Zero, 2, 1000, [ref]$answer) -ne [IntPtr]::Zero`,
      ) === 'True',
    /** What it says itself around or over its page. Escaped on its way, since a console may not have the letters.
        `press`: also presses the button among it. */
    says: (press = false): string =>
      decodeURIComponent(
        powershell(`${ALL(own)}${read(press)}
          [Uri]::EscapeDataString($said)`),
      ),
    /** All it says from now on for ten seconds, looked at often enough to see what stands for a moment only. */
    hears: async (): Promise<string> => {
      const script = `${ALL(own)}$heard = ''
        for ($end = (Get-Date).AddSeconds(10); (Get-Date) -lt $end; Start-Sleep -Milliseconds 20) {${read()}
          if ($said -and -not $heard.Contains($said)) { $heard += $said }
        }
        [Uri]::EscapeDataString($heard)`;
      return decodeURIComponent(await powershellBeside(script));
    },
    /** The words of its tray menu, opened as by a right click and closed again; not of a window of 0.30 and before. */
    menu: (): string[] =>
      JSON.parse(
        decodeURIComponent(
          powershell(`${USER}
            $own = @(${own})
            $tray = @(Find-Of $own 'tray_icon_app' ([NullString]::Value))[0]
            Send-To $tray 6002 1 0x204
            Start-Sleep -Milliseconds 700
            Send-To $tray 6002 1 0x205
            $words = @()
            for ($i = 0; $i -lt 40 -and -not $words; $i++) {
              Start-Sleep -Milliseconds 100
              $open = @(Find-Of $own '#32768' ([NullString]::Value) | Where-Object { [Trial.User]::IsWindowVisible($_) })[0]
              if (-not $open) { continue }
              $menu = [IntPtr]::Zero
              [void][Trial.User]::SendMessageTimeout($open, 0x1E1, [IntPtr]::Zero, [IntPtr]::Zero, 2, 1000, [ref]$menu)
              $words = @(for ($at = 0; $at -lt [Trial.User]::GetMenuItemCount($menu); $at++) {
                $text = New-Object System.Text.StringBuilder 200
                [void][Trial.User]::GetMenuString($menu, $at, $text, 200, 0x400)
                $text.ToString()
              })
            }
            Send-To $tray 0x1F 0 0
            [Uri]::EscapeDataString((ConvertTo-Json -Compress @($words)))`),
        ),
      ) as string[],
  };
}
