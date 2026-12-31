// What only the window in C# lets a check see: it is made and asked here, without its program around it, for moments
// nobody is quick enough for from outside. Of packed-program.ts, for as long as release.yml packs that window.
import path from 'node:path';
import { powershell } from './shell-window.ts';

interface Trial {
  exe: string;
  temp: string;
  port: number;
  ok(cond: unknown, what: string): void;
  until(what: () => unknown, ms?: number): Promise<boolean>;
  running(): string[];
}

export async function oldWindow({ exe, temp, port, ok, until, running }: Trial): Promise<void> {
  // minimised before its page is there, as a shortcut may start it: the browser is told to use little memory all the
  // same, and what it needs once the window is open (issue #576). What it told is undone here by hand, to see that it is
  // told a second time while the window is away, and no more once it is open. Only the window knows what it told, so it
  // is made and asked here, without its program around it.
  const levels = powershell(`
    $env:DESIGN_SYSTEM_DATA = '${path.join(temp, 'minimised')}'
    $env:DESIGN_SYSTEM_PORT = '${port}'
    $env:DESIGN_SYSTEM_REST_AGAIN = '3'
    [AppDomain]::CurrentDomain.SetData('APPBASE', '${path.dirname(exe)}\\')
    Add-Type -AssemblyName System.Windows.Forms
    $type = [Reflection.Assembly]::LoadFrom('${exe}').GetType('DesignSystem.Desktop.ShellForm')
    $window = [Activator]::CreateInstance($type, [object[]]@($false, $null))
    $view = $type.GetField('view', [Reflection.BindingFlags]'Instance, NonPublic').GetValue($window)
    $window.WindowState = 'Minimized'
    $step = 0
    $began = Get-Date
    $look = New-Object Windows.Forms.Timer
    $look.add_Tick({
      $level = $view.CoreWebView2.MemoryUsageTargetLevel
      $passed = ((Get-Date) - $script:began).TotalSeconds
      if ($script:step -lt 2 -and $level -ne 'Low' -and $passed -lt 20) { return }
      if ($script:step -eq 2 -and $passed -lt 5) { return }
      Write-Host $level
      if ($script:step -eq 0) { $view.CoreWebView2.MemoryUsageTargetLevel = 'Normal' }
      if ($script:step -eq 1) { $window.ComeForward() }
      if ($script:step -eq 2) { $look.Stop(); $window.Quit() }
      $script:step++
      $script:began = Get-Date
    })
    $look.Start()
    [Windows.Forms.Application]::Run($window)
  `).split(/\s+/);
  ok(
    levels.join() === 'Low,Low,Normal',
    `started minimised its page rests, and once more, until the window opens: ${levels.join()}`,
  );

  // started in the tray, with Windows or after an update of its own: its menu says how the AI connection stands, though
  // the window was never opened. The menu's words come escaped, since a console may not have their letters.
  const words = decodeURIComponent(
    powershell(`
    $env:DESIGN_SYSTEM_DATA = '${path.join(temp, 'tray')}'
    $env:DESIGN_SYSTEM_PORT = '${port}'
    [AppDomain]::CurrentDomain.SetData('APPBASE', '${path.dirname(exe)}\\')
    Add-Type -AssemblyName System.Windows.Forms
    $type = [Reflection.Assembly]::LoadFrom('${exe}').GetType('DesignSystem.Desktop.ShellForm')
    $inside = [Reflection.BindingFlags]'Instance, NonPublic'
    $window = [Activator]::CreateInstance($type, [object[]]@($true, $null))
    [void]$window.Handle
    $menu = $type.GetField('tray', $inside).GetValue($window).ContextMenuStrip
    $item = $type.GetField('aiItem', $inside).GetValue($window)
    $first = $item.Text
    $began = Get-Date
    $look = New-Object Windows.Forms.Timer
    $look.add_Tick({
      if (-not $menu.Visible) { $menu.Show(0, 0) }
      if ($item.Text -eq $first -and ((Get-Date) - $began).TotalSeconds -lt 20) { return }
      $look.Stop()
      Write-Host ([Uri]::EscapeDataString($item.Text))
      $menu.Close()
      $window.Quit()
    })
    $look.Start()
    [Windows.Forms.Application]::Run()
  `),
  );
  ok(
    words === `AI 연결 켜짐 · ${port}`,
    `started in the tray and never opened, its menu knows the AI connection: ${words}`,
  );

  /** A window made and driven here, for moments nobody is quick enough for from outside: `tick` runs every 20 ms, with
      `$phase`, which begins as 'opening', and `$since`, the seconds it has lasted. Gives the words it wrote. */
  const driven = (name: string, before: string, tick: string): string =>
    powershell(
      `
    $env:DESIGN_SYSTEM_DATA = '${path.join(temp, name)}'
    $env:DESIGN_SYSTEM_PORT = '${port}'
    $env:DESIGN_SYSTEM_ENGINE_OFF = '1'
    [AppDomain]::CurrentDomain.SetData('APPBASE', '${path.dirname(exe)}\\')
    Add-Type -AssemblyName System.Windows.Forms
    $type = [Reflection.Assembly]::LoadFrom('${exe}').GetType('DesignSystem.Desktop.ShellForm')
    $inside = [Reflection.BindingFlags]'Instance, NonPublic'
    $window = [Activator]::CreateInstance($type, [object[]]@($false, $null))
    function Read-Field($name) { $type.GetField($name, $inside).GetValue($window) }
    function Test-Open { (Read-Field 'there') -and (Read-Field 'told') -and -not (Read-Field 'covered') }
    function Set-Phase($next) { $script:phase = $next; $script:began = Get-Date }
    Set-Phase 'opening'
    ${before}
    $look = New-Object Windows.Forms.Timer
    $look.Interval = 20
    $look.add_Tick({
      $since = ((Get-Date) - $script:began).TotalSeconds
      if ($since -gt 30) { Write-Host "stuck, $phase, $((Read-Field 'said').Text)"; $look.Stop(); $window.Quit(); return }
      ${tick}
    })
    $look.Start()
    [Windows.Forms.Application]::Run($window)
  `,
      120_000,
    )
      .split(/\s+/)
      .join();

  // its browser is ended and the window opened in the same moment, five times, once closed again before its page is
  // there; and it is quit with the browser ended. What is said over the page goes when something is drawn under it, and
  // the page stays as large as it was.
  const again = driven(
    'again',
    `
    $times = 0
    $drawn = 'performance.timeOrigin + (performance.getEntriesByName("first-contentful-paint")[0] || { startTime: NaN }).startTime'`,
    `
      if ($phase -eq 'opening' -and (Test-Open)) {
        $script:open = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
        $script:asked = (Read-Field 'view').CoreWebView2.ExecuteScriptAsync($drawn)
        Set-Phase 'asked'
      } elseif ($phase -eq 'asked' -and $asked.IsCompleted) {
        if ($asked.Result -eq 'null') { $script:asked = (Read-Field 'view').CoreWebView2.ExecuteScriptAsync($drawn); return }
        $early = [double]$asked.Result - $open
        Write-Host $(if ($early -lt 50) { 'drawn' } else { "empty:$early" })
        if ($times -eq 0) { (Read-Field 'view').ZoomFactor = 1.25 }
        if ($times -eq 4) { Write-Host (Read-Field 'view').ZoomFactor }
        $window.Close()
        Set-Phase 'closed'
      } elseif ($phase -eq 'closed' -and (Read-Field 'view').CoreWebView2 -eq $null) {
        $script:times++
        if ($times -eq 5) { $look.Stop(); $window.Quit(); return }
        $window.ComeForward()
        Write-Host (Read-Field 'said').Visible
        if ($times -eq 3) { $window.Close(); Set-Phase 'shut' } else { Set-Phase 'opening' }
      } elseif ($phase -eq 'shut' -and (Read-Field 'there')) {
        $window.ComeForward()
        Set-Phase 'opening'
      }`,
  );
  ok(
    again === 'drawn,True,drawn,True,drawn,True,drawn,True,drawn,1.25',
    `opened as its browser ends, it says that it opens until its page is drawn, as large as before: ${again}`,
  );
  ok(
    await until(() => !running().length, 20000),
    'quit with its browser ended, it leaves nothing running: ' + running().join(', '),
  );

  // its browser hangs, here because it is stopped: one that does not answer is not ended, and one that hangs as it ends
  // is killed. The window waits for neither longer than that.
  const hung = driven(
    'hung',
    `
    Add-Type -Namespace Win -Name Hang -MemberDefinition '[DllImport("ntdll.dll")] public static extern int NtSuspendProcess(IntPtr p); [DllImport("ntdll.dll")] public static extern int NtResumeProcess(IntPtr p);'`,
    `
      if ($phase -eq 'opening' -and (Test-Open)) {
        $window.Close()
        $script:browser = @(Get-CimInstance Win32_Process -Filter "Name='msedgewebview2.exe'" | Where-Object { $_.CommandLine -like '*${path.join(temp, 'hung')}*' } | ForEach-Object { Get-Process -Id $_.ProcessId })
        $browser | ForEach-Object { [void][Win.Hang]::NtSuspendProcess($_.Handle) }
        $script:last = Get-Date
        $script:gap = 0
        Set-Phase 'hanging'
      } elseif ($phase -eq 'hanging') {
        $script:gap = [Math]::Max($gap, ((Get-Date) - $last).TotalSeconds)
        $script:last = Get-Date
        if ($since -lt 6) { return }
        Write-Host $(if ((Read-Field 'view').CoreWebView2 -eq $null) { 'ended' } elseif ($gap -gt 1) { "stood:$gap" } else { 'kept' })
        $from = Get-Date
        [void]$type.GetMethod('EndBrowser', $inside).Invoke($window, $null)
        $took = ((Get-Date) - $from).TotalSeconds
        Write-Host "killed:$([Math]::Round($took, 1))"
        $browser | Where-Object { -not $_.HasExited } | ForEach-Object { [void][Win.Hang]::NtResumeProcess($_.Handle) }
        $window.ComeForward()
        Set-Phase 'again'
      } elseif ($phase -eq 'again' -and (Test-Open)) {
        Write-Host 'open'
        $look.Stop()
        $window.Quit()
      }`,
  );
  ok(
    /^kept,killed:[3-5](\.\d)?,open$/.test(hung),
    `a browser that hangs does not hold the window, and its page comes again: ${hung}`,
  );
  ok(
    await until(() => !running().length, 20000),
    'and nothing of it stays: ' + running().join(', '),
  );
}
