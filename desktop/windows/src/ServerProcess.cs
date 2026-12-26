using System;
using System.Diagnostics;
using System.IO;
using System.Text.RegularExpressions;
using System.Threading.Tasks;

namespace DesignSystem.Desktop
{
    /// <summary>
    /// The program's server, a hidden child process. It ends when its input closes: on Stop, and also when this program
    /// is killed, since the system then closes what it held.
    /// </summary>
    internal sealed class ServerProcess
    {
        /// <summary>Far longer than a write takes: only a server that hangs is still there then.</summary>
        private const int StopWithin = 120_000;
        private Process process;
        private bool stopping;

        /// <summary>The server ended by itself, with this exit code. Comes on another thread.</summary>
        public event Action<int> Ended;

        /// <summary>Starts the server and gives the address of its page.</summary>
        public Task<string> Start()
        {
            var ready = new TaskCompletionSource<string>(TaskCreationOptions.RunContinuationsAsynchronously);
            if (!File.Exists(Paths.Server)) throw new FileNotFoundException("서버 파일이 없습니다.", Paths.Server);
            var start = new ProcessStartInfo(Paths.Server, "--with-parent")
            {
                WorkingDirectory = Path.GetDirectoryName(Paths.Server),
                UseShellExecute = false,
                CreateNoWindow = true,
                RedirectStandardInput = true,
                RedirectStandardOutput = true,
                RedirectStandardError = true,
            };
            // Meant for the person's own Node, not for this one.
            start.EnvironmentVariables.Remove("NODE_OPTIONS");
            start.EnvironmentVariables.Remove("NODE_PATH");
            var own = new Process { StartInfo = start, EnableRaisingEvents = true };
            string last = null;
            own.OutputDataReceived += (s, e) =>
            {
                var said = Regex.Match(e.Data ?? "", @"^design-system: (http://127\.0\.0\.1:\d+)\b");
                if (said.Success) ready.TrySetResult(said.Groups[1].Value);
            };
            own.ErrorDataReceived += (s, e) =>
            {
                if (string.IsNullOrWhiteSpace(e.Data)) return;
                last = e.Data;
                Log(e.Data);
            };
            own.Exited += (s, e) =>
            {
                int code = own.ExitCode;
                if (ready.TrySetException(new Exception(last ?? "종료 코드 " + code))) return;
                if (!stopping && process == own) Ended?.Invoke(code);
            };
            process = own;
            stopping = false;
            own.Start();
            own.BeginOutputReadLine();
            own.BeginErrorReadLine();
            return ready.Task;
        }

        /// <summary>
        /// Ends the server and waits until it has, so that a write that has begun is not cut off. It bounds the rest
        /// itself (server/src/http.ts). One that hangs is ended by force: the program would wait for it with no icon and
        /// no window.
        /// </summary>
        public void Stop()
        {
            stopping = true;
            try
            {
                if (process == null || process.HasExited) return;
                process.StandardInput.Close();
                if (!process.WaitForExit(StopWithin)) process.Kill();
            }
            catch (InvalidOperationException)
            {
                /* It had ended already, or never started. */
            }
        }

        private static readonly object Writing = new object();

        /// <summary>What the server says went wrong, in logs\server-YYYY-MM-DD.log of the settings folder.</summary>
        private static void Log(string line)
        {
            try
            {
                string folder = Path.Combine(Paths.Data, "logs");
                lock (Writing)
                {
                    Directory.CreateDirectory(folder);
                    File.AppendAllText(
                        Path.Combine(folder, "server-" + DateTime.Now.ToString("yyyy-MM-dd") + ".log"),
                        DateTime.Now.ToString("HH:mm:ss") + " " + line + Environment.NewLine);
                }
            }
            catch (Exception error) when (error is IOException || error is UnauthorizedAccessException)
            {
                /* The program goes on without its log. */
            }
        }
    }
}
