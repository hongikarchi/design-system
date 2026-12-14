using System;
using System.IO;
using System.Reflection;
using System.Threading;
using System.Windows.Forms;
using Velopack;

namespace DesignSystem.Desktop
{
    /// <summary>The program on Windows: starts the server, shows its page in a window, and ends both together.</summary>
    internal static class Program
    {
        // A trial with a settings folder of its own (DESIGN_SYSTEM_DATA) is another program than the person's.
        private static readonly string Name = @"Local\DesignSystem." + Math.Abs(Paths.Data.ToLowerInvariant().GetHashCode());
        private static readonly string ShowName = Name + ".Show";
        private static readonly string QuitName = Name + ".Quit";

        [STAThread]
        private static int Main(string[] args)
        {
            // Installing, updating and removing call the program with arguments of their own; it then ends here.
            VelopackApp.Build().Run();
            bool quit = Array.IndexOf(args, "--quit") >= 0;
            using (var one = new Mutex(true, Name, out bool first))
            {
                if (!first)
                {
                    // It runs already: its window comes to the front, or it is asked to end.
                    try
                    {
                        using (var signal = EventWaitHandle.OpenExisting(quit ? QuitName : ShowName)) signal.Set();
                    }
                    catch (WaitHandleCannotBeOpenedException)
                    {
                        /* It is only just starting. */
                    }
                    return 0;
                }
                if (quit) return 0;
                Application.EnableVisualStyles();
                Application.SetCompatibleTextRenderingDefault(false);
                using (var show = new EventWaitHandle(false, EventResetMode.AutoReset, ShowName))
                using (var end = new EventWaitHandle(false, EventResetMode.AutoReset, QuitName))
                using (var form = new ShellForm())
                {
                    // the window's handle is made here, so that a signal can reach it before it shows
                    _ = form.Handle;
                    On(show, form, form.ComeForward);
                    On(end, form, form.Close);
                    Application.Run(form);
                }
                GC.KeepAlive(one);
                return 0;
            }
        }

        private static void On(EventWaitHandle signal, Form form, Action act)
        {
            new Thread(() =>
            {
                try
                {
                    while (signal.WaitOne()) form.BeginInvoke(act);
                }
                catch (Exception error) when (error is ObjectDisposedException || error is InvalidOperationException)
                {
                    /* The program is ending. */
                }
            }) { IsBackground = true }.Start();
        }
    }

    internal static class Paths
    {
        /// <summary>Where this program lies: in an installation, the folder an update replaces.</summary>
        public static readonly string Root = AppDomain.CurrentDomain.BaseDirectory;

        /// <summary>
        /// The person's own settings, the folder the server uses too (server/src/main.ts). Installing, updating and
        /// removing the program leave it alone: the installation is %LOCALAPPDATA%\DesignSystem.App.
        /// </summary>
        public static readonly string Data =
            Environment.GetEnvironmentVariable("DESIGN_SYSTEM_DATA") is string custom && custom.Length > 0
                ? Path.GetFullPath(custom)
                : Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "design-system");

        public static readonly string Server = Path.Combine(Root, "program", "design-system-server.exe");

        public static string Version
        {
            get
            {
                string value = Assembly.GetExecutingAssembly()
                    .GetCustomAttribute<AssemblyInformationalVersionAttribute>()?.InformationalVersion ?? "0.0.0";
                int plus = value.IndexOf('+');
                return plus >= 0 ? value.Substring(0, plus) : value;
            }
        }
    }
}
