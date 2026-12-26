using System;
using System.Diagnostics;
using System.IO;
using System.Reflection;
using System.Runtime.InteropServices;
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
            bool quit = Array.IndexOf(args, "--quit") >= 0;
            bool background = Array.IndexOf(args, Startup.Background) >= 0;
            bool ifPressed = Array.IndexOf(args, Press.Only) >= 0;
            // the page the program had when it updated itself
            string page = Array.Find(args, one => one.StartsWith("/", StringComparison.Ordinal));
            // before anything else, since this start may end below without a window
            if (args.Length == 0) Press.Keep();
            using (var one = new Mutex(false, Name))
            {
                // held by the copy that runs: that the name is there says less, since a start that just ends has it too
                bool first;
                // the start after an update waits for one that is just ending: if it gave up, nothing would run at all
                try { first = one.WaitOne(background || ifPressed ? 15_000 : 0); }
                catch (AbandonedMutexException) { first = true; } // the copy before ended for an update, or was killed
                bool changing = first && Updater.PutsInPlace;
                // Installing, updating and removing call the program with arguments of their own; it then ends here.
                // removing it takes its start with Windows away too
                // A start puts a fetched version in place only when no copy runs: Velopack kills what runs from this
                // folder to do so, the server in the middle of a write too (issue #538). The running copy does it at its end.
                VelopackApp.Build()
                    .OnBeforeUninstallFastCallback(v => Startup.Remove())
                    .SetAutoApplyOnStartup(first && !changing)
                    .Run();
                // it would be killed in a moment; the start that follows the change-over finds the press
                if (changing) return 0;
                if (!first)
                {
                    // a start with Windows finds it running already: nothing to show, nor when its window has answered
                    if (background || (ifPressed && !Press.Waits)) return 0;
                    // It runs already: its window comes to the front, or it is asked to end.
                    try
                    {
                        // Windows lets only what the person has just opened take the keyboard: that is this start, which
                        // passes it on (issue #578)
                        AllowSetForegroundWindow(AnyProcess);
                        using (var signal = EventWaitHandle.OpenExisting(quit ? QuitName : ShowName)) signal.Set();
                    }
                    catch (WaitHandleCannotBeOpenedException)
                    {
                        /* It is only just starting, and finds the press itself. */
                    }
                    return 0;
                }
                if (quit || (ifPressed && !Press.Waits)) return 0;
                Application.EnableVisualStyles();
                Application.SetCompatibleTextRenderingDefault(false);
                using (var show = new EventWaitHandle(false, EventResetMode.AutoReset, ShowName))
                using (var end = new EventWaitHandle(false, EventResetMode.AutoReset, QuitName))
                using (var form = new ShellForm(background, page))
                {
                    // the window's handle is made here, so that a signal can reach it before it shows
                    _ = form.Handle;
                    On(show, form, form.ComeForward);
                    On(end, form, form.Quit);
                    if (background && !Press.Waits) Application.Run();
                    else
                    {
                        Press.Answered();
                        Application.Run(form);
                    }
                    // Pressed while it ended: it opens again, now that a start is the first one. With a fetched version
                    // the start that follows the change-over finds the press.
                    if (form.Returns) return 0;
                    one.ReleaseMutex();
                    if (Press.Waits) Process.Start(Paths.Launcher)?.Dispose();
                }
                return 0;
            }
        }

        private const int AnyProcess = -1;

        [DllImport("user32.dll")]
        private static extern bool AllowSetForegroundWindow(int process);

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

    /// <summary>
    /// That the person has opened the program and no window has come yet: a file of the settings folder, since the copy
    /// that runs may be ending or being changed over for a newer one. The next one answers it then.
    /// </summary>
    internal static class Press
    {
        /// <summary>The argument of a start that opens the program only when a press waits: the one after 종료 and an update.</summary>
        public const string Only = "--if-pressed";
        private static readonly string Kept = Path.Combine(Paths.Data, "pressed");

        public static bool Waits => File.Exists(Kept);

        public static void Keep()
        {
            try
            {
                Directory.CreateDirectory(Paths.Data);
                File.WriteAllText(Kept, "");
            }
            catch (Exception error) when (error is IOException || error is UnauthorizedAccessException)
            {
                /* The copy that runs is still told. */
            }
        }

        public static void Answered()
        {
            try { File.Delete(Kept); }
            catch (Exception error) when (error is IOException || error is UnauthorizedAccessException) { /* Answered once more. */ }
        }
    }

    internal static class Paths
    {
        /// <summary>Where this program lies: in an installation, the folder an update replaces.</summary>
        public static readonly string Root = AppDomain.CurrentDomain.BaseDirectory;

        public static readonly string DefaultData =
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "design-system");

        /// <summary>What starts the program: in an installation the launcher beside it, which an update leaves where it is.</summary>
        public static string Launcher
        {
            get
            {
                string beside = Path.Combine(Path.GetDirectoryName(Root.TrimEnd('\\')) ?? Root, "Design System.exe");
                return File.Exists(beside) ? beside : Application.ExecutablePath;
            }
        }

        /// <summary>
        /// The person's own settings, the folder the server uses too (server/src/main.ts). Installing, updating and
        /// removing the program leave it alone: the installation is %LOCALAPPDATA%\DesignSystem.App.
        /// </summary>
        public static readonly string Data =
            Environment.GetEnvironmentVariable("DESIGN_SYSTEM_DATA") is string custom && custom.Length > 0
                ? Path.GetFullPath(custom)
                : DefaultData;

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
