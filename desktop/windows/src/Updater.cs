using System;
using System.IO;
using System.Threading.Tasks;
using Velopack;
using Velopack.Locators;
using Velopack.Sources;

namespace DesignSystem.Desktop
{
    /// <summary>
    /// Updates of an installed program (docs/adr/ADR-006-releases-on-github.md), as AccountSwitch's: looks at the latest
    /// release when asked and now and then, fetches a newer one, and puts it in place on a restart or once the program
    /// has ended. A copy that is not installed has none.
    /// </summary>
    internal sealed class Updater
    {
        /// <summary>idle, checking, downloading, current, ready, unavailable (not an installation) or error.</summary>
        public string State { get; private set; } = "idle";
        public string Available { get; private set; }
        /// <summary>The version in place.</summary>
        public string Current => manager?.CurrentVersion?.ToString();
        /// <summary>When the last look answered.</summary>
        public DateTime? CheckedAt { get; private set; }
        /// <summary>The state changed. Comes on another thread.</summary>
        public event Action Changed;

        private const string Releases = "https://github.com/hongikarchi/design-system";
        private readonly UpdateManager manager;
        private VelopackAsset ready;
        private Task running;

        public Updater()
        {
            try
            {
                // DESIGN_SYSTEM_UPDATES: a folder of packages, to try an update without a release.
                string trial = Environment.GetEnvironmentVariable("DESIGN_SYSTEM_UPDATES");
                var found = string.IsNullOrWhiteSpace(trial)
                    ? new UpdateManager(new GithubSource(Releases, null, false))
                    : new UpdateManager(trial.Trim());
                if (!found.IsInstalled)
                {
                    State = "unavailable";
                    return;
                }
                manager = found;
                ready = found.UpdatePendingRestart;
                if (ready != null)
                {
                    State = "ready";
                    Available = ready.Version.ToString();
                }
            }
            catch (Exception)
            {
                State = "unavailable"; // not an installation: there is nothing to update
            }
        }

        /// <summary>
        /// Looks for a newer version now and fetches it; a look under way is not started twice. While a fetched version
        /// waits, the state stays "ready" and that version can be put in place, until a newer one is here (issue #576).
        /// </summary>
        public Task Check()
        {
            if (manager == null) return Task.CompletedTask;
            if (running != null && !running.IsCompleted) return running;
            return running = Run();
        }

        private async Task Run()
        {
            if (ready == null) Set("checking");
            try
            {
                var newer = await manager.CheckForUpdatesAsync().ConfigureAwait(false);
                CheckedAt = DateTime.Now;
                if (ready != null)
                {
                    if (newer == null || newer.TargetFullRelease.Version <= ready.Version) return;
                    await FetchOver(newer).ConfigureAwait(false);
                    Available = newer.TargetFullRelease.Version.ToString();
                }
                else if (newer == null)
                {
                    Set("current");
                    return;
                }
                else
                {
                    Available = newer.TargetFullRelease.Version.ToString();
                    Set("downloading");
                    await manager.DownloadUpdatesAsync(newer).ConfigureAwait(false);
                }
                ready = newer.TargetFullRelease;
                Set("ready");
            }
            catch (Exception)
            {
                // without a connection or a release: asked again on a press or later
                if (ready == null) Set("error");
            }
        }

        /// <summary>
        /// Fetches a newer version while another waits. Velopack empties its folder of packages also when a download
        /// breaks off: the waiting one is then brought back.
        /// </summary>
        private async Task FetchOver(UpdateInfo newer)
        {
            string packages = VelopackLocator.Current.PackagesDir;
            string waiting = Path.Combine(packages, ready.FileName);
            string kept = Path.Combine(packages, "waiting.kept"); // one name: an end meanwhile leaves one at most
            File.Copy(waiting, kept, true);
            try
            {
                await manager.DownloadUpdatesAsync(newer).ConfigureAwait(false);
            }
            catch (Exception)
            {
                File.Copy(kept, waiting, true);
                throw;
            }
            finally
            {
                try { File.Delete(kept); } catch (IOException) { /* The next one takes its place. */ }
            }
        }

        private void Set(string state)
        {
            State = state;
            Changed?.Invoke();
        }

        /// <summary>Puts the fetched version in place now and starts it again; this process ends.</summary>
        public void ApplyNow()
        {
            if (manager != null && ready != null) manager.ApplyUpdatesAndRestart(ready);
        }

        /// <summary>Puts a fetched version in place after this program has ended, and starts it with these arguments.</summary>
        public void ApplyAtEnd(params string[] arguments)
        {
            if (manager == null || ready == null) return;
            manager.WaitExitThenApplyUpdates(ready, silent: true, restart: true, restartArgs: arguments);
            ready = null; // asked for once
            Returns = true;
        }

        /// <summary>The program starts again after its end, as the fetched version.</summary>
        public bool Returns { get; private set; }

        /// <summary>
        /// Whether Velopack puts a version in place now. It holds this file for as long, kills what runs from the
        /// program's folder, and starts the program afterwards. (A running copy holds it too while it fetches one.)
        /// </summary>
        public static bool PutsInPlace
        {
            get
            {
                string held = Path.Combine(Paths.Root, "..", "packages", ".velopack_lock");
                if (!File.Exists(held)) return false;
                try
                {
                    using (File.Open(held, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete)) return false;
                }
                catch (Exception error) when (error is IOException || error is UnauthorizedAccessException)
                {
                    return true;
                }
            }
        }
    }
}
