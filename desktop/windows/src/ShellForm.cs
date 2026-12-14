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
    /// <summary>The program's window: the server's page without a browser around it. Closing it ends the program.</summary>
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
        private string origin;
        private int restarts;
        private bool picking;

        public ShellForm()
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
        }

        protected override async void OnLoad(EventArgs e)
        {
            base.OnLoad(e);
            updates.Start();
            // Both take a moment; neither waits for the other. An exception here would end the program unsaid.
            try
            {
                var browser = OpenBrowser();
                var address = server.Start();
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
            if (WindowState == FormWindowState.Minimized) WindowPlace.Unminimize(this);
            Activate();
        }

        protected override void OnFormClosed(FormClosedEventArgs e)
        {
            WindowPlace.Keep(this);
            updates.Stop();
            Hide();
            view.Dispose();
            server.Stop();
            updater.ApplyAtEnd();
            base.OnFormClosed(e);
        }
    }
}
