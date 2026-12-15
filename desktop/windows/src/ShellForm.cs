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

        private readonly ServerProcess server = new ServerProcess();
        private readonly Updater updater = new Updater();
        private readonly Timer updates = new Timer { Interval = 60_000 };
        private readonly WebView2 view = new WebView2 { Dock = DockStyle.Fill, Visible = false };
        private readonly Label said = new Label
        {
            Dock = DockStyle.Fill,
            TextAlign = ContentAlignment.MiddleCenter,
            Font = new Font("Malgun Gothic", 11f),
            ForeColor = Color.FromArgb(0x55, 0x55, 0x55),
            Text = Title + "을 여는 중입니다…",
        };
        private readonly NotifyIcon tray = new NotifyIcon { Text = Title };
        private readonly ToolStripMenuItem updateItem = new ToolStripMenuItem();
        private readonly ToolStripMenuItem aiItem = new ToolStripMenuItem { Enabled = false };
        private readonly Startup startup = Startup.Load();
        private Task<string> address;
        private string origin;
        private int restarts;
        private bool picking;
        private bool quitting;
        private bool begun;
        private bool settingsAsked;

        public ShellForm(bool background = false)
        {
            Text = Title;
            using (var icon = typeof(ShellForm).Assembly.GetManifestResourceStream("app.ico")) Icon = new Icon(icon);
            BackColor = Color.FromArgb(0xfa, 0xfa, 0xf8);
            MinimumSize = new Size(420, 480);
            WindowPlace.Restore(this);
            Controls.Add(view);
            Controls.Add(said);
            server.Ended += code => BeginInvoke(new Action(() => OnServerEnded(code)));
            updates.Tick += (s, e) =>
            {
                updates.Interval = 6 * 60 * 60_000;
                _ = updater.Check();
            };
            updater.Changed += () => BeginInvoke(new Action(OnUpdateChanged));
            var menu = new ContextMenuStrip();
            var open = menu.Items.Add(Title + " 열기", null, (s, e) => ComeForward());
            open.Font = new Font(open.Font, FontStyle.Bold);
            menu.Items.Add("설정", null, (s, e) => OpenSettings());
            menu.Items.Add(new ToolStripSeparator());
            updateItem.Click += (s, e) => UpdateNow();
            menu.Items.Add(updateItem);
            menu.Items.Add(aiItem);
            menu.Items.Add(new ToolStripSeparator());
            menu.Items.Add("끝내기", null, (s, e) => Quit());
            menu.Opening += (s, e) => _ = ReadAiAccess();
            tray.ContextMenuStrip = menu;
            tray.Icon = Icon;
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
            // Both take a moment; neither waits for the other. An exception here would end the program unsaid.
            try
            {
                var browser = OpenBrowser();
                await Task.WhenAll(browser, address);
                Show(await address);
            }
            catch (Exception error)
            {
                Say(Title + "을 열지 못했습니다.\n" + error.Message);
            }
        }

        private async Task OpenBrowser()
        {
            try
            {
                // Beside the settings and not in the installation, which an update replaces.
                var environment = await CoreWebView2Environment.CreateAsync(null, Path.Combine(Paths.Data, "webview"));
                await view.EnsureCoreWebView2Async(environment);
            }
            catch (WebView2RuntimeNotFoundException)
            {
                throw new Exception("이 PC에 Microsoft Edge WebView2가 없습니다. Microsoft의 WebView2 런타임을 설치한 뒤 다시 여세요.");
            }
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
            core.NavigationCompleted += (s, e) =>
            {
                if (!settingsAsked) return;
                settingsAsked = false;
                PostSettings();
            };
        }

        private void Show(string address)
        {
            origin = address;
            said.Visible = false;
            view.Visible = true;
            view.CoreWebView2.Navigate(address + "/");
        }

        private void Say(string text)
        {
            if (IsDisposed) return;
            said.Text = text;
            said.Visible = true;
            view.Visible = false;
        }

        private async void OnServerEnded(int code)
        {
            if (IsDisposed || Disposing) return;
            if (++restarts > RestartsAtMost)
            {
                Say("프로그램의 서버가 자꾸 멈춥니다 (코드 " + code + "). 프로그램을 닫고 다시 여세요.");
                return;
            }
            Say("프로그램의 서버가 멈춰 다시 켜고 있습니다…");
            try
            {
                Show(await server.Start());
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
                    UpdateNow();
                    return;
                case "autostart-on":
                case "autostart-off":
                    SetAutostart(asked == "autostart-on");
                    return;
                case "open-accountswitch":
                    OpenAccountSwitch();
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
                if (IsDisposed || !IsOwn(view.CoreWebView2?.Source)) return;
                var answer = new Dictionary<string, object> { ["type"] = "folder", ["folder"] = folder };
                view.CoreWebView2.PostWebMessageAsJson(new JavaScriptSerializer().Serialize(answer));
            }));
        }

        public void ComeForward()
        {
            if (!Visible) Show();
            if (WindowState == FormWindowState.Minimized) WindowPlace.Unminimize(this);
            Activate();
        }

        private void OpenSettings()
        {
            ComeForward();
            if (view.CoreWebView2 != null && origin != null) PostSettings();
            else settingsAsked = true;
        }

        private void PostSettings() =>
            view.CoreWebView2?.PostWebMessageAsJson("{\"type\":\"open-settings\"}");

        /// <summary>What 설정 shows of the window: its version, its update and its start with Windows.</summary>
        private void PostState()
        {
            if (IsDisposed || view.CoreWebView2 == null) return;
            var state = new Dictionary<string, object>
            {
                ["type"] = "state",
                ["version"] = Paths.Version,
                ["update"] = updater.State,
                ["available"] = updater.Available,
                ["autostart"] = startup.Autostart,
            };
            view.CoreWebView2.PostWebMessageAsJson(new JavaScriptSerializer().Serialize(state));
        }

        private void OnUpdateChanged()
        {
            switch (updater.State)
            {
                case "ready":
                    updateItem.Text = "다시 시작하여 업데이트 (" + updater.Available + ")";
                    updateItem.Enabled = true;
                    break;
                case "checking":
                    updateItem.Text = "새 버전을 보는 중…";
                    updateItem.Enabled = false;
                    break;
                case "unavailable":
                    updateItem.Text = "설치하지 않고 쓰는 " + Paths.Version;
                    updateItem.Enabled = false;
                    break;
                default:
                    updateItem.Text = "최신 버전 " + Paths.Version;
                    updateItem.Enabled = false;
                    break;
            }
            PostState();
        }

        private async Task ReadAiAccess()
        {
            if (origin == null) return;
            try
            {
                using (var web = new System.Net.WebClient())
                {
                    web.Encoding = System.Text.Encoding.UTF8;
                    var answer = new JavaScriptSerializer().Deserialize<Dictionary<string, object>>(
                        await web.DownloadStringTaskAsync(origin + "/api/v1/ai_access"));
                    bool on = answer.TryGetValue("on", out var was) && was is bool yes && yes;
                    answer.TryGetValue("port", out var port);
                    aiItem.Text = on ? "AI 연결 켜짐 · " + port : "AI 연결 꺼짐: 다른 프로그램이 " + port + " 포트를 씁니다";
                }
            }
            catch (System.Net.WebException)
            {
                aiItem.Text = "AI 연결 꺼짐";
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

        /// <summary>Puts the fetched version in place now: the program ends and starts again as the new one.</summary>
        private void UpdateNow()
        {
            if (updater.State != "ready") return;
            End();
            updater.ApplyNow();
        }

        /// <summary>Ends the program: the window, the server, the tray icon. Started with Windows it has no window shown.</summary>
        public void Quit()
        {
            quitting = true;
            if (Visible) Close();
            else
            {
                End();
                updater.ApplyAtEnd();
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
            Hide();
            if (startup.TrayHintShown) return;
            startup.TrayHintShown = true;
            try { startup.Save(); } catch (IOException) { /* Told again next time. */ }
            tray.ShowBalloonTip(5000, Title, "창을 닫아도 알림 영역에서 계속 실행됩니다. 끝내려면 알림 영역 메뉴의 끝내기를 누르세요.", ToolTipIcon.Info);
        }

        private bool ended;
        private void End()
        {
            if (ended) return;
            ended = true;
            if (Visible) WindowPlace.Keep(this);
            updates.Stop();
            tray.Visible = false;
            Hide();
            view.Dispose();
            server.Stop();
        }

        protected override void OnFormClosed(FormClosedEventArgs e)
        {
            End();
            updater.ApplyAtEnd();
            tray.Dispose();
            base.OnFormClosed(e);
            Application.ExitThread();
        }
    }
}
