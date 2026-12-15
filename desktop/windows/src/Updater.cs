using System;
using System.Threading.Tasks;
using Velopack;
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

        /// <summary>Looks for a newer version now and fetches it; a look under way is not started twice.</summary>
        public Task Check()
        {
            if (manager == null || ready != null) return Task.CompletedTask;
            if (running != null && !running.IsCompleted) return running;
            return running = Run();
        }

        private async Task Run()
        {
            Set("checking");
            try
            {
                var newer = await manager.CheckForUpdatesAsync().ConfigureAwait(false);
                CheckedAt = DateTime.Now;
                if (newer == null)
                {
                    Set("current");
                    return;
                }
                Available = newer.TargetFullRelease.Version.ToString();
                Set("downloading");
                await manager.DownloadUpdatesAsync(newer).ConfigureAwait(false);
                ready = newer.TargetFullRelease;
                Set("ready");
            }
            catch (Exception)
            {
                Set("error"); // without a connection or a release: asked again on a press or later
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

        /// <summary>Puts a fetched version in place after this program has ended, without starting it again.</summary>
        public void ApplyAtEnd()
        {
            if (manager != null && ready != null) manager.WaitExitThenApplyUpdates(ready, silent: true, restart: false);
        }
    }
}
