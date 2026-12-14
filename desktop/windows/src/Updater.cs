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
                if (!found.IsInstalled) return;
                manager = found;
                ready = found.UpdatePendingRestart;
            }
            catch (Exception)
            {
                /* Not an installation: there is nothing to update. */
            }
        }

        /// <summary>Looks for a newer version and fetches it. Without a connection or a release nothing happens.</summary>
        public async Task Check()
        {
            if (manager == null) return;
            try
            {
                var newer = await manager.CheckForUpdatesAsync().ConfigureAwait(false);
                if (newer == null) return;
                await manager.DownloadUpdatesAsync(newer).ConfigureAwait(false);
                ready = newer.TargetFullRelease;
            }
            catch (Exception)
            {
                /* Asked again later. */
            }
        }

        /// <summary>Puts a fetched version in place after this program has ended, without starting it again.</summary>
        public void ApplyAtEnd()
        {
            if (manager != null && ready != null) manager.WaitExitThenApplyUpdates(ready, silent: true, restart: false);
        }
    }
}
