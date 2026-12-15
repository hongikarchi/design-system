using System;
using System.Threading.Tasks;
using Velopack;
using Velopack.Sources;

namespace DesignSystem.Desktop
{
    /// <summary>
    /// Updates of an installed program (docs/adr/ADR-006-releases-on-github.md): looks at the latest release now and then,
    /// fetches a newer one, and puts it in place once the program has ended. A copy that is not installed has none.
    /// </summary>
    internal sealed class Updater
    {
        /// <summary>checking, current, ready, unavailable (not an installation) or error, as 설정 says it.</summary>
        public string State { get; private set; } = "current";
        public string Available => ready?.Version?.ToString();
        /// <summary>The state changed. Comes on another thread.</summary>
        public event Action Changed;

        private const string Releases = "https://github.com/hongikarchi/design-system";
        private readonly UpdateManager manager;
        private VelopackAsset ready;

        public Updater()
        {
            try
            {
                // DESIGN_SYSTEM_UPDATES: a folder of packages, to try an update without a release.
                string trial = Environment.GetEnvironmentVariable("DESIGN_SYSTEM_UPDATES");
                var found = string.IsNullOrWhiteSpace(trial)
                    ? new UpdateManager(new GithubSource(Releases, null, false))
                    : new UpdateManager(trial);
                if (!found.IsInstalled)
                {
                    State = "unavailable";
                    return;
                }
                manager = found;
                ready = found.UpdatePendingRestart;
                if (ready != null) State = "ready";
            }
            catch (Exception)
            {
                State = "unavailable"; // not an installation: there is nothing to update
            }
        }

        /// <summary>Looks for a newer version and fetches it. Without a connection or a release nothing happens.</summary>
        public async Task Check()
        {
            if (manager == null || ready != null) return;
            Set("checking");
            try
            {
                var newer = await manager.CheckForUpdatesAsync().ConfigureAwait(false);
                if (newer == null)
                {
                    Set("current");
                    return;
                }
                await manager.DownloadUpdatesAsync(newer).ConfigureAwait(false);
                ready = newer.TargetFullRelease;
                Set("ready");
            }
            catch (Exception)
            {
                Set("error"); // asked again later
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
