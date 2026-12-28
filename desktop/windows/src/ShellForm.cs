using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using Microsoft.Win32;

namespace DesignSystem.Desktop
{
    /// <summary>
    /// The program's window: the server's page without a browser around it. Closing it keeps the program in the tray,
    /// where its menu opens it again and quits it (docs/SPEC.md, "Installing and running").
    /// </summary>
    internal sealed class ShellForm : Form
    {
        private const string Title = "Design System";
        private const int RestartsAtMost = 3;
        /// <summary>
        /// How many seconds without a call make the program unused, before it updates itself. A session that works calls
        /// again within them: of 8,094 pauses between two calls of one turn, measured on issue #576, 51 were longer. And
        /// a preview is held as long (server/src/write/writes.ts), so none that can still be written is lost.
        /// DESIGN_SYSTEM_QUIET: another number, for a trial.
        /// </summary>
        private static readonly int QuietFor = Trial("DESIGN_SYSTEM_QUIET", 600);
        /// <summary>DESIGN_SYSTEM_BETWEEN: seconds between the server's end and the program's, for a trial that opens the window then.</summary>
        private static readonly int Between = Trial("DESIGN_SYSTEM_BETWEEN", 0);
        /// <summary>
        /// How many seconds after the window was closed into the tray the browser that draws its page is ended (issue
        /// #612); the next opening starts it again. DESIGN_SYSTEM_ENGINE_OFF: another number, for a trial.
        /// </summary>
        private static readonly int DrawnFor = Trial("DESIGN_SYSTEM_ENGINE_OFF", 1800);
        /// <summary>A browser that does not answer, or does not end, for so many milliseconds hangs.</summary>
        private const int HangsAfter = 3000;
        private static int Trial(string name, int usual) =>
            int.TryParse(Environment.GetEnvironmentVariable(name), out int trial) ? trial : usual;

        private readonly ServerProcess server = new ServerProcess();
        private readonly Updater updater = new Updater();
        public bool Returns => updater.Returns;
        private readonly Timer updates = new Timer { Interval = 60_000 };
        private readonly Timer unused = new Timer { Interval = Math.Min(60, Math.Min(QuietFor, DrawnFor)) * 1000 };
        /// <summary>DESIGN_SYSTEM_REST_AGAIN: seconds until a page put away rests a second time, for a trial.</summary>
        private readonly Timer restAgain = new Timer { Interval = Trial("DESIGN_SYSTEM_REST_AGAIN", 270) * 1000 };
        /// <summary>The ground of the window, and of a page that is not drawn yet.</summary>
        private static readonly Color Ground = Color.FromArgb(0xfa, 0xfa, 0xf8);
        private WebView2 view;
        /// <summary>The process around everything the view draws with, held so that its number stays its own.</summary>
        private Process browser;
        /// <summary>How large the person has the page, kept here for when the browser dies.</summary>
        private double zoom = 1;
        /// <summary>The browser of this view is there. One that dies is still this until ProcessFailed has told so.</summary>
        private bool live;
        /// <summary>How often the browser has died, each time within DiesAgainWithin seconds of the time before.</summary>
        private int deaths;
        private DateTime diedAt;
        private const int DiesAgainWithin = 60;
        /// <summary>It died too often: it is started again only when the person opens the window again.</summary>
        private bool gaveUp;
        /// <summary>Something unsaved went with a page that died, and the person has not been told yet.</summary>
        private bool lost;
        /// <summary>Changed values were kept by a page that died: whether they are still there, the next page says.</summary>
        private bool changesAtDeath;
        private readonly Button lostNotice = new Button
        {
            Dock = DockStyle.Top,
            AutoSize = true,
            Padding = new Padding(8),
            FlatStyle = FlatStyle.Flat,
            BackColor = Color.White,
            ForeColor = Color.FromArgb(0x22, 0x22, 0x22),
            Font = new Font("Malgun Gothic", 10f),
            Text = "화면이 멈춰서 다시 열었습니다. 저장하지 않은 내용은 사라졌습니다.  [닫기]",
            Visible = false,
        };
        private readonly Label said = new Label
        {
            Dock = DockStyle.Fill,
            TextAlign = ContentAlignment.MiddleCenter,
            Font = new Font("Malgun Gothic", 11f),
            ForeColor = Color.FromArgb(0x55, 0x55, 0x55),
            Text = Opening,
        };
        private const string Opening = Title + "을 여는 중입니다…";
        /// <summary>The page is under what is said. One that never says that it is drawn is shown all the same.</summary>
        private bool covered;
        private readonly Timer undrawn = new Timer { Interval = 3000 };
        private readonly NotifyIcon tray = new NotifyIcon { Text = Title };
        private readonly ToolStripMenuItem updateItem = new ToolStripMenuItem();
        private readonly ToolStripMenuItem autostartItem = new ToolStripMenuItem("Windows 시작 시 실행");
        private readonly ToolStripMenuItem aiItem = new ToolStripMenuItem { Enabled = false };
        private readonly Startup startup = Startup.Load();
        private Task<string> address;
        private string origin;
        /// <summary>The page that is open, from its "/", or the one to open next.</summary>
        private string page;
        private bool updating;
        private int restarts;
        private bool picking;
        /// <summary>The page holds something unsaved that ends with it: text, choices, an open dialog.</summary>
        private bool holding;
        /// <summary>The page that is open is there, and has said what it holds.</summary>
        private bool there, told;
        /// <summary>The browser is being started and its page opened.</summary>
        private bool opening;
        /// <summary>Since when the window is closed into the tray.</summary>
        private DateTime? closedAt;
        /// <summary>The browser that was ended last is gone.</summary>
        private Task browserGone = Task.CompletedTask;
        private bool quitting;
        private bool begun;
        private bool settingsAsked;
        private Icon trayIcon;
        private int trayIconSize;

        /// <param name="page">The page to open first, from its "/"; given by a program that has updated itself.</param>
        public ShellForm(bool background = false, string page = null)
        {
            Text = Title;
            this.page = page ?? "/";
            if (page != null && startup.Tried != null && updater.Current == startup.Tried)
            {
                startup.UpdatedAt = DateTime.UtcNow;
                Keep();
            }
            using (var icon = typeof(ShellForm).Assembly.GetManifestResourceStream("app.ico")) Icon = new Icon(icon);
            BackColor = Ground;
            MinimumSize = new Size(420, 480);
            WindowPlace.Restore(this);
            Controls.Add(said); // before the page: it covers it until the page is drawn
            lostNotice.Click += (s, e) => lostNotice.Visible = false;
            Controls.Add(lostNotice);
            AddView();
            VisibleChanged += (s, e) => Rest();
            SizeChanged += (s, e) => Rest();
            restAgain.Tick += (s, e) => RestAgain();
            undrawn.Tick += (s, e) => Uncover();
            server.Ended += code => BeginInvoke(new Action(() => OnServerEnded(code)));
            updates.Tick += (s, e) =>
            {
                updates.Interval = 6 * 60 * 60_000;
                _ = updater.Check();
            };
            unused.Tick += (s, e) => _ = WhileUnused();
            updater.Changed += () => BeginInvoke(new Action(OnUpdateChanged));
            var menu = new ContextMenuStrip();
            var open = menu.Items.Add(Title + " 열기", null, (s, e) => ComeForward());
            open.Font = new Font(open.Font, FontStyle.Bold);
            menu.Items.Add("설정", null, (s, e) => OpenSettings());
            menu.Items.Add(new ToolStripSeparator());
            autostartItem.Click += (s, e) => SetAutostart(!startup.Autostart);
            autostartItem.Checked = startup.Autostart;
            menu.Items.Add(autostartItem);
            menu.Items.Add(new ToolStripSeparator());
            updateItem.Click += (s, e) => OnUpdateClick();
            menu.Items.Add(updateItem);
            menu.Items.Add(aiItem);
            menu.Items.Add(new ToolStripSeparator());
            menu.Items.Add("종료", null, (s, e) => Quit());
            menu.Opening += (s, e) => _ = ReadAiAccess();
            tray.ContextMenuStrip = menu;
            ShowTrayIcon();
            SystemEvents.UserPreferenceChanged += OnUserPreferenceChanged;
            tray.MouseClick += (s, e) =>
            {
                if (e.Button == MouseButtons.Left) ComeForward();
            };
            tray.Visible = true;
            OnUpdateChanged();
            aiItem.Text = "AI 연결 준비 중";
            // the server comes up at once, also when the window does not show yet
            if (background) Begin();
        }

        /// <summary>Starts the server and the look for updates; asked once.</summary>
        public void Begin()
        {
            if (begun) return;
            begun = true;
            updates.Start();
            unused.Start();
            address = server.Start();
            try
            {
                startup.Apply(); // the entry follows the program where an update moved it
            }
            catch (Exception error) when (error is UnauthorizedAccessException || error is System.Security.SecurityException)
            {
                /* A policy may keep the Run key closed. */
            }
        }

        protected override async void OnLoad(EventArgs e)
        {
            base.OnLoad(e);
            Begin();
            await OpenPage();
        }

        /// <summary>
        /// Starts the browser and opens the page in it: at the first opening, and once the browser was ended or died. One
        /// that dies meanwhile is started again here.
        /// </summary>
        private async Task OpenPage()
        {
            opening = true;
            gaveUp = false;
            // An exception here would end the program unsaid.
            try
            {
                while (!live && !gaveUp && !ended)
                {
                    Say(Opening);
                    try
                    {
                        await OpenBrowser();
                    }
                    catch (Exception error) when (IsGone(error))
                    {
                        BrowserDied();
                        continue;
                    }
                    string at = await address; // on its way since Begin
                    if (live) Show(at);
                }
            }
            catch (Exception error)
            {
                Say(Title + "을 열지 못했습니다.\n" + error.Message);
            }
            finally
            {
                opening = false;
            }
        }

        /// <summary>What a call to a browser that has died, or dies meanwhile, throws.</summary>
        private static bool IsGone(Exception error) =>
            error is System.Runtime.InteropServices.COMException || error is InvalidOperationException
            || error is OperationCanceledException || error is ArgumentException;

        /// <summary>Tells the browser something, if it is there. One that has died is told of by ProcessFailed.</summary>
        private void Tell(Action<CoreWebView2> what)
        {
            try
            {
                if (view.CoreWebView2 != null) what(view.CoreWebView2);
            }
            catch (Exception error) when (IsGone(error))
            {
                /* ProcessFailed is on its way. */
            }
        }

        private async Task OpenBrowser()
        {
            try
            {
                await browserGone; // one that is still ending has the folder
                // Beside the settings and not in the installation, which an update replaces.
                var environment = await CoreWebView2Environment.CreateAsync(null, Path.Combine(Paths.Data, "webview"));
                await view.EnsureCoreWebView2Async(environment);
            }
            catch (WebView2RuntimeNotFoundException)
            {
                throw new Exception("이 PC에 Microsoft Edge WebView2가 없습니다. Microsoft의 WebView2 런타임을 설치한 뒤 다시 여세요.");
            }
            var mine = view;
            mine.CoreWebView2.ProcessFailed += (s, e) =>
            {
                // the browser mends its other processes itself, and one that only hangs may come back
                if (e.ProcessFailedKind != CoreWebView2ProcessFailedKind.BrowserProcessExited
                    && e.ProcessFailedKind != CoreWebView2ProcessFailedKind.RenderProcessExited) return;
                // after this event: the view cannot be put away inside it
                BeginInvoke(new Action(() =>
                {
                    if (view != mine || ended) return; // told of twice
                    BrowserDied();
                    // in the tray the next opening starts it
                    if (Visible && !gaveUp && !opening) _ = OpenPage();
                }));
            };
            browser = Process.GetProcessById((int)mine.CoreWebView2.BrowserProcessId);
            _ = browser.Handle;
            live = true;
            Rest(); // the window may have been put away already, before there was a page to tell
            var core = view.CoreWebView2;
            core.Settings.IsStatusBarEnabled = false;
            core.Settings.AreDevToolsEnabled = Environment.GetEnvironmentVariable("DESIGN_SYSTEM_DEVTOOLS") == "1";
            // Only the program's own page is shown here; any other address opens in the person's browser.
            core.NewWindowRequested += (s, e) =>
            {
                e.Handled = true;
                OpenOutside(e.Uri);
            };
            core.NavigationStarting += (s, e) =>
            {
                if (IsOwn(e.Uri)) return;
                e.Cancel = true;
                OpenOutside(e.Uri);
            };
            core.WebMessageReceived += OnPageMessage;
            core.SourceChanged += (s, e) =>
            {
                if (IsOwn(core.Source)) page = core.Source.Substring(origin.Length);
            };
            core.ContentLoading += (s, e) => there = told = false; // another page, not another place in this one
            core.NavigationCompleted += (s, e) =>
            {
                there = e.IsSuccess;
                if (there) undrawn.Start();
                else if (address.IsCompleted) Uncover(); // else the server is coming back, and the page with it
                if (!there || !settingsAsked) return;
                settingsAsked = false;
                PostSettings();
            };
        }

        /// <summary>Opens the page at this address of the server: the one that is open, or the one to open next.</summary>
        private void Show(string at)
        {
            origin = at;
            Tell(core => // not opened yet, or ended: the next opening goes there
            {
                view.Visible = true;
                // to go where it is already would only move within the page
                if (core.Source == at + page) core.Reload();
                else core.Navigate(at + page);
            });
        }

        private void AddView()
        {
            view = NewView();
            view.ZoomFactorChanged += (s, e) => zoom = ((WebView2)s).ZoomFactor;
            Controls.Add(view);
            lostNotice.SendToBack(); // it takes its place first, and the page the rest
        }

        /// <summary>The control the browser draws in, at the zoom the person had.</summary>
        private WebView2 NewView()
        {
            var view = new WebView2 { Dock = DockStyle.Fill, Visible = false, DefaultBackgroundColor = Ground, ZoomFactor = zoom };
            // To the browser that zoom is now the usual one, and Ctrl+0 goes back to it. The browser waits for this
            // handler, so it is told afterwards.
            view.KeyDown += (s, e) =>
            {
                if (e.Modifiers != Keys.Control || (e.KeyCode != Keys.D0 && e.KeyCode != Keys.NumPad0)) return;
                e.Handled = true;
                view.BeginInvoke(new Action(() => zoom = view.ZoomFactor = 1)); // set from here, it raises no event
            };
            return view;
        }

        private async Task WhileUnused()
        {
            await UpdateByItself();
            await EndUnseen();
        }

        /// <summary>
        /// Whether what draws the page may end: the window was closed into the tray a while ago, and the page holds
        /// nothing unsaved. One that has not said so may hold something.
        /// </summary>
        private bool MayEndUnseen =>
            closedAt != null && (DateTime.UtcNow - closedAt.Value).TotalSeconds >= DrawnFor
            && there && told && startup.Unsaved == false && !holding && !opening && !updating && !ended;

        /// <summary>
        /// Ends the browser of a window nobody has seen for a while, and with it most of the program's memory (issue
        /// #612). The server runs on, for the agents. Asked again every minute.
        /// </summary>
        private async Task EndUnseen()
        {
            if (MayEndUnseen && await Answers() && MayEndUnseen) EndBrowser();
        }

        /// <summary>Whether the page answers. A browser that hangs does not, and the window would hang with it as it ends it.</summary>
        private async Task<bool> Answers()
        {
            try
            {
                var answer = view.CoreWebView2.ExecuteScriptAsync("1");
                return await Task.WhenAny(answer, Task.Delay(HangsAfter)) == answer && await answer == "1";
            }
            catch (Exception error) when (error is System.Runtime.InteropServices.COMException || error is InvalidOperationException)
            {
                return false;
            }
        }

        private void EndBrowser()
        {
            browserGone = browser == null ? Task.CompletedTask : Gone(browser);
            browser = null;
            try
            {
                zoom = view.ZoomFactor;
            }
            catch (Exception error) when (IsGone(error))
            {
                /* It died: what it said last holds. */
            }
            live = there = told = holding = false;
            restAgain.Stop();
            DropView();
            AddView();
            Say(Opening); // what the window shows when it is opened again, until the page is drawn
        }

        private void DropView()
        {
            try
            {
                view.Dispose();
            }
            catch (Exception error) when (IsGone(error))
            {
                Controls.Remove(view); // it died, or hung and was killed meanwhile
            }
        }

        /// <summary>
        /// The browser, or the part of it that draws the page, died (issue #621): a new view takes its place. What the page
        /// had said it holds went with it.
        /// </summary>
        private void BrowserDied()
        {
            if (ended) return;
            lost |= told && holding;
            changesAtDeath |= told && startup.Unsaved == true;
            EndBrowser();
            if ((DateTime.UtcNow - diedAt).TotalSeconds > DiesAgainWithin) deaths = 0;
            diedAt = DateTime.UtcNow;
            gaveUp = ++deaths > RestartsAtMost;
            if (gaveUp)
                Say("화면을 그리는 부분이 자꾸 멈춰서 화면을 열지 못했습니다.\n"
                    + "이 창을 닫고 다시 열어 보세요. 그래도 안 되면 PC를 다시 켜 보세요.\n"
                    + "프로젝트에 저장한 것은 그대로 있습니다.");
        }

        /// <summary>The first word of a page after one that died: only now is it known whether changed values are still there.</summary>
        private void SayLost(bool changed)
        {
            if (lost || (changesAtDeath && !changed)) lostNotice.Visible = true;
            lost = changesAtDeath = false;
        }

        /// <summary>Waits until the browser that is being ended is gone. One that hangs is killed: the window waits for it.</summary>
        private static Task Gone(Process browser) => Task.Run(() =>
        {
            using (browser)
            {
                if (browser.WaitForExit(HangsAfter)) return;
                try
                {
                    browser.Kill();
                    browser.WaitForExit(HangsAfter);
                }
                catch (Exception error) when (error is InvalidOperationException || error is System.ComponentModel.Win32Exception)
                {
                    /* It went by itself. */
                }
            }
        });

        private void Say(string text)
        {
            if (IsDisposed) return;
            undrawn.Stop();
            covered = true;
            said.Text = text;
            said.Visible = true;
            view.Visible = false;
        }

        /// <summary>The page is drawn: what was said over it goes.</summary>
        private void Uncover()
        {
            undrawn.Stop();
            if (!covered) return; // the person may be typing in it already
            covered = false;
            said.Visible = false;
            if (ContainsFocus) view.Focus();
        }

        private async void OnServerEnded(int code)
        {
            if (IsDisposed || Disposing) return;
            if (++restarts > RestartsAtMost)
            {
                string why = "프로그램의 서버가 자꾸 멈춥니다 (코드 " + code + "). 프로그램을 닫고 다시 여세요.";
                address = Task.FromException<string>(new Exception(why));
                Say(why);
                return;
            }
            Say("프로그램의 서버가 멈춰 다시 켜고 있습니다…");
            try
            {
                address = server.Start();
                string now = await address;
                if (opening) return; // it waits for the server too, and shows the page
                // a page that runs reads everything again by itself, and keeps what was typed in it
                if (there && told && now == origin)
                {
                    view.Visible = true;
                    Uncover();
                }
                else if (live) Show(now);
            }
            catch (Exception error)
            {
                Say("프로그램의 서버를 다시 켜지 못했습니다.\n" + error.Message);
            }
        }

        private bool IsOwn(string address) =>
            origin != null && address != null
            && (address == origin || address.StartsWith(origin + "/", StringComparison.Ordinal));

        private static void OpenOutside(string address)
        {
            if (!Uri.TryCreate(address, UriKind.Absolute, out var uri)) return;
            if (uri.Scheme != Uri.UriSchemeHttp && uri.Scheme != Uri.UriSchemeHttps) return;
            try
            {
                Process.Start(new ProcessStartInfo(uri.AbsoluteUri) { UseShellExecute = true })?.Dispose();
            }
            catch (System.ComponentModel.Win32Exception)
            {
                /* No browser takes it. */
            }
        }

        /// <summary>
        /// The one thing the page asks of the window (src/lib/program/shell.ts): the system's folder dialog, for
        /// 프로젝트 연결. It is answered with the folder, or null when none was chosen.
        /// </summary>
        private void OnPageMessage(object sender, CoreWebView2WebMessageReceivedEventArgs e)
        {
            if (picking || !IsOwn(e.Source)) return;
            string asked;
            try { asked = e.TryGetWebMessageAsString(); }
            catch (ArgumentException) { return; }
            switch (asked)
            {
                case "state":
                    PostState();
                    return;
                case "update-now":
                    OnUpdateClick();
                    return;
                case "autostart-on":
                case "autostart-off":
                    SetAutostart(asked == "autostart-on");
                    return;
                case "open-accountswitch":
                    OpenAccountSwitch();
                    return;
                case "drawn":
                    Uncover();
                    return;
                case "changed":
                case "unsaved":
                case "saved":
                    if (!told) SayLost(asked == "changed");
                    told = true;
                    holding = asked == "unsaved";
                    if (startup.Unsaved == (asked == "changed")) return;
                    startup.Unsaved = asked == "changed";
                    Keep();
                    return;
            }
            if (asked != "pick-folder") return;
            // After this message has been handled: a dialog inside the browser's own event would hold the browser up.
            BeginInvoke(new Action(() =>
            {
                string folder = null;
                picking = true;
                try { folder = FolderPicker.Pick(Handle, "연결할 프로젝트 폴더", "이 폴더 고르기"); }
                catch (System.Runtime.InteropServices.COMException) { /* As if none was chosen. */ }
                finally { picking = false; }
                if (IsDisposed) return;
                var answer = new Dictionary<string, object> { ["type"] = "folder", ["folder"] = folder };
                Tell(core =>
                {
                    if (IsOwn(core.Source)) core.PostWebMessageAsJson(new JavaScriptSerializer().Serialize(answer));
                });
            }));
        }

        /// <summary>
        /// The page gives memory back while nobody sees it, in the tray or minimised (issue #576). Its scripts and its
        /// event stream run on, so that it is up to date when the window comes back; a suspended page
        /// (TrySuspendAsync) would not be. One to four minutes after a page is hidden the browser tidies its scripts'
        /// memory once, and what it goes over for that comes back; so the page is told a second time after that.
        /// </summary>
        private void Rest()
        {
            closedAt = Visible ? null : closedAt ?? DateTime.UtcNow;
            if (!live) return;
            bool seen = Visible && WindowState != FormWindowState.Minimized;
            Tell(core => core.MemoryUsageTargetLevel = seen
                ? CoreWebView2MemoryUsageTargetLevel.Normal
                : CoreWebView2MemoryUsageTargetLevel.Low);
            restAgain.Stop();
            if (!seen) restAgain.Start();
        }

        private void RestAgain()
        {
            restAgain.Stop();
            Tell(core =>
            {
                core.MemoryUsageTargetLevel = CoreWebView2MemoryUsageTargetLevel.Normal; // Low on Low does nothing
                core.MemoryUsageTargetLevel = CoreWebView2MemoryUsageTargetLevel.Low;
            });
        }

        public void ComeForward()
        {
            if (ended) return; // the start that follows answers it
            Press.Answered();
            if (!Visible) Show();
            if (WindowState == FormWindowState.Minimized) WindowPlace.Unminimize(this);
            Activate();
            if (!live && !opening) _ = OpenPage();
        }

        private void OpenSettings()
        {
            ComeForward();
            if (there) PostSettings();
            else settingsAsked = true;
        }

        private void PostSettings() =>
            Tell(core => core.PostWebMessageAsJson("{\"type\":\"open-settings\"}"));

        /// <summary>What 설정 shows of the window: its version, its update and its start with Windows.</summary>
        private void PostState()
        {
            if (IsDisposed || !live) return;
            var state = new Dictionary<string, object>
            {
                ["type"] = "state",
                ["version"] = Paths.Version,
                ["update"] = updater.State,
                ["available"] = updater.Available,
                ["checkedAt"] = updater.CheckedAt?.ToString("o"),
                ["updatedAt"] = updater.Current == startup.Tried ? startup.UpdatedAt?.ToString("o") : null,
                ["autostart"] = startup.Autostart,
            };
            Tell(core => core.PostWebMessageAsJson(new JavaScriptSerializer().Serialize(state)));
        }

        /// <summary>The update in the tray, as AccountSwitch's: pressable but while it looks or fetches.</summary>
        private void OnUpdateChanged()
        {
            switch (updater.State)
            {
                case "ready":
                    updateItem.Text = "재시작하여 업데이트 (" + updater.Available + ")";
                    updateItem.Enabled = true;
                    if (begun) tray.ShowBalloonTip(5000, Title + " 업데이트 준비됨", updater.Available + " 버전을 설치할 수 있습니다. 종료하면 적용됩니다.", ToolTipIcon.Info);
                    break;
                case "checking": updateItem.Text = "업데이트 확인 중…"; updateItem.Enabled = false; break;
                case "downloading": updateItem.Text = "업데이트 내려받는 중 (" + updater.Available + ")…"; updateItem.Enabled = false; break;
                case "current": updateItem.Text = "업데이트 확인 (지금 " + Paths.Version + ")"; updateItem.Enabled = true; break;
                case "unavailable": updateItem.Text = "업데이트 없음 (설치본 아님)"; updateItem.Enabled = false; break;
                case "error": updateItem.Text = "업데이트 확인 실패 · 다시 시도"; updateItem.Enabled = true; break;
                default: updateItem.Text = "업데이트 확인"; updateItem.Enabled = true; break;
            }
            PostState();
        }

        // The event may come on another thread; any category may have changed the display scale.
        private void OnUserPreferenceChanged(object sender, UserPreferenceChangedEventArgs e)
        {
            if (IsHandleCreated && !IsDisposed) BeginInvoke(new Action(ShowTrayIcon));
        }

        /// <summary>
        /// The tray icon at the size the display scale asks for (16 px at 100 %, 20, 24, 32 at 200 % and above), from
        /// the sizes app.ico holds. AccountSwitch also tells a light from a dark taskbar; there is no such pair here yet.
        /// </summary>
        private void ShowTrayIcon()
        {
            int wanted = SystemInformation.SmallIconSize.Width;
            int size = wanted <= 16 ? 16 : wanted <= 20 ? 20 : wanted <= 24 ? 24 : 32;
            if (trayIcon != null && size == trayIconSize) return;
            Icon next;
            using (var stream = typeof(ShellForm).Assembly.GetManifestResourceStream("app.ico")) next = new Icon(stream, size, size);
            tray.Icon = next;
            trayIcon?.Dispose(); // only after the tray holds the new one
            trayIcon = next;
            trayIconSize = size;
        }

        /// <summary>Asks the server itself: a program that started in the tray has no page yet.</summary>
        private async Task ReadAiAccess()
        {
            try
            {
                using (var web = new System.Net.WebClient())
                {
                    web.Encoding = System.Text.Encoding.UTF8;
                    var answer = new JavaScriptSerializer().Deserialize<Dictionary<string, object>>(
                        await web.DownloadStringTaskAsync(await address + "/api/v1/ai_access"));
                    bool on = answer.TryGetValue("on", out var was) && was is bool yes && yes;
                    answer.TryGetValue("port", out var port);
                    aiItem.Text = on ? "AI 연결 켜짐 · " + port : "AI 연결 꺼짐: 다른 프로그램이 " + port + " 포트를 씁니다";
                }
            }
            catch (Exception)
            {
                aiItem.Text = "AI 연결 꺼짐"; // it does not answer, or did not start
            }
        }

        private void SetAutostart(bool on)
        {
            startup.Autostart = on;
            try
            {
                startup.Save();
                startup.Apply();
            }
            catch (Exception error) when (error is IOException || error is UnauthorizedAccessException || error is System.Security.SecurityException)
            {
                startup.Autostart = !on;
                tray.ShowBalloonTip(5000, Title, "PC를 켤 때 같이 켜기를 바꾸지 못했습니다: " + error.Message, ToolTipIcon.Warning);
            }
            autostartItem.Checked = startup.Autostart;
            PostState();
        }

        private static void OpenAccountSwitch()
        {
            string installed = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "AccountSwitch.App", "AccountSwitch.exe");
            try
            {
                Process.Start(new ProcessStartInfo(File.Exists(installed) ? installed : "https://github.com/hongikarchi/AccountSwitch/releases/latest") { UseShellExecute = true })?.Dispose();
            }
            catch (System.ComponentModel.Win32Exception)
            {
                /* Nothing opens it. */
            }
        }

        /// <summary>
        /// 업데이트 확인, from the tray or 설정: with a version fetched, the program ends and starts again as the new one;
        /// otherwise it looks now.
        /// </summary>
        private void OnUpdateClick()
        {
            if (updater.State != "ready")
            {
                _ = updater.Check();
                return;
            }
            End();
            updater.ApplyNow();
        }

        /// <summary>
        /// Whether the program may update itself as far as the window knows: a fetched version it has not tried yet, only
        /// the tray icon shown, nothing unsaved.
        /// </summary>
        private bool MayUpdate =>
            updater.State == "ready" && updater.Available != startup.Tried && startup.Unsaved == false && !holding && !lost
            && !Visible && !tray.ContextMenuStrip.Visible && !ended;

        /// <summary>
        /// Puts a fetched version in place while nobody uses the program, and comes back in the tray (docs/SPEC.md,
        /// "Installing and running"). The server is asked last, right before it ends; it finishes a call that comes in
        /// then. A person who opens the window until the program ends keeps it as it is.
        /// </summary>
        private async Task UpdateByItself()
        {
            if (updating || !MayUpdate) return;
            updating = true;
            try
            {
                if (!await IsUnused() || !MayUpdate) return;
                // a window opened from here on waits for the server that comes back
                var back = new TaskCompletionSource<string>();
                address = back.Task;
                try
                {
                    await Task.Run((Action)server.Stop);
                    await Task.Delay(Between * 1000);
                    if (ended) return; // 종료 or 지금 업데이트 was pressed meanwhile
                    tray.Visible = false;
                    await Task.Yield(); // a press on the icon that is still on its way comes first
                    if (MayUpdate && EndForUpdate()) return;
                }
                catch (Exception)
                {
                    if (ended) return;
                    /* Whatever it was, the program stays and needs its server. */
                }
                tray.Visible = true;
                string now = await StartAgain();
                // another program has taken the port meanwhile: a page that is open moves to the new address
                if (origin != null && origin != now && !opening) Show(now);
                back.SetResult(now);
            }
            finally
            {
                updating = false;
            }
        }

        /// <summary>Starts the server until it runs: in the tray nobody sees that it is gone.</summary>
        private async Task<string> StartAgain()
        {
            while (true)
                try
                {
                    return await server.Start();
                }
                catch (Exception error)
                {
                    // a page that is open says so itself
                    if (origin == null || !live) Say("프로그램의 서버를 다시 켜지 못했습니다. 곧 다시 해 봅니다.\n" + error.Message);
                    await Task.Delay(unused.Interval);
                }
        }

        /// <summary>Ends for the fetched version, or gives false when that cannot be kept from being tried again, or not begun.</summary>
        private bool EndForUpdate()
        {
            startup.Tried = updater.Available;
            startup.UpdatedAt = null;
            if (!Keep()) return false;
            try
            {
                updater.ApplyAtEnd(Startup.Background, page);
            }
            catch (Exception)
            {
                return false; // Velopack says no more than that
            }
            // Velopack waits for the end now, so it comes whatever happens
            try { End(); }
            finally { Application.ExitThread(); }
            return true;
        }

        /// <summary>Whether no call has run for a while, and no write waits for 저장 전으로 되돌리기, which ends with the server.</summary>
        private async Task<bool> IsUnused()
        {
            try
            {
                using (var web = new System.Net.WebClient())
                {
                    var answer = new JavaScriptSerializer().Deserialize<Dictionary<string, int>>(
                        await web.DownloadStringTaskAsync(await address + "/api/v1/quiet"));
                    return answer["seconds"] >= QuietFor && answer["undo"] == 0;
                }
            }
            catch (Exception)
            {
                return false; // it cannot say
            }
        }

        private bool Keep()
        {
            try
            {
                startup.Save();
                return true;
            }
            catch (Exception error) when (error is IOException || error is UnauthorizedAccessException)
            {
                return false;
            }
        }

        /// <summary>Ends the program: the window, the server, the tray icon. Started with Windows it has no window shown.</summary>
        public void Quit()
        {
            quitting = true;
            if (Visible) Close();
            else
            {
                End();
                updater.ApplyAtEnd(Press.Only);
                Application.ExitThread();
            }
        }

        protected override void OnFormClosing(FormClosingEventArgs e)
        {
            base.OnFormClosing(e);
            if (quitting || (e.CloseReason != CloseReason.UserClosing && e.CloseReason != CloseReason.None)) return;
            // the cross keeps the program, so that agents can still reach it
            e.Cancel = true;
            WindowPlace.Keep(this);
            bool page = view.Visible;
            Hide();
            // Windows Forms does not tell a control that the window around it was hidden, and the page would be drawn on
            // in the tray; shown inside a hidden window it is told so
            if (page) view.Visible = true;
            if (startup.TrayHintShown) return;
            startup.TrayHintShown = true;
            try { startup.Save(); } catch (IOException) { /* Told again next time. */ }
            tray.ShowBalloonTip(5000, Title, "창을 닫아도 알림 영역에서 계속 실행됩니다. 끝내려면 알림 영역 메뉴의 종료를 누르세요.", ToolTipIcon.Info);
        }

        private bool ended;
        private void End()
        {
            if (ended) return;
            ended = true;
            if (Visible) WindowPlace.Keep(this);
            updates.Stop();
            unused.Stop();
            SystemEvents.UserPreferenceChanged -= OnUserPreferenceChanged;
            tray.Visible = false;
            Hide();
            restAgain.Stop();
            undrawn.Stop();
            DropView();
            server.Stop();
        }

        protected override void OnFormClosed(FormClosedEventArgs e)
        {
            End();
            updater.ApplyAtEnd(Press.Only);
            tray.Dispose();
            trayIcon?.Dispose();
            base.OnFormClosed(e);
            Application.ExitThread();
        }
    }
}
