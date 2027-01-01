// Whether an installed copy leaves a prerelease alone (docs/adr/ADR-013-one-window-in-rust.md, the two steps of the first
// version in Rust). The released program is asked as it is: its own Velopack, taken out of the release, gets a list of
// releases whose newest is a prerelease; and the address its Mac app asks must be the one GitHub answers with the latest
// release, which never is a prerelease.
//
//   node scripts/check/prerelease.ts
//
// On Windows. It opens no window and changes nothing but .build/released.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { REPOSITORY } from '../program/appcast.ts';

const ROOT = path.resolve(import.meta.dirname, '../..');
const RELEASED = '0.30.0';
const tar = path.join(process.env.SystemRoot!, 'System32', 'tar.exe');
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'design-system-prerelease-'));

const fails: string[] = [];
function ok(cond: unknown, what: string): void {
  console.log((cond ? 'ok   ' : 'FAIL ') + what);
  if (!cond) fails.push(what);
}
async function released(name: string): Promise<string> {
  const kept = path.join(ROOT, '.build', 'released', RELEASED, name);
  if (!fs.existsSync(kept)) {
    const answer = await fetch(`${REPOSITORY}/releases/download/v${RELEASED}/${name}`);
    if (!answer.ok) throw new Error(`${name}: ${answer.status}`);
    fs.mkdirSync(path.dirname(kept), { recursive: true });
    fs.writeFileSync(kept, Buffer.from(await answer.arrayBuffer()));
  }
  return kept;
}

/** GitHub's list of releases, and the update list of each. */
const release = (version: string, day: number, prerelease: boolean) => ({
  name: version,
  prerelease,
  published_at: `2026-12-${day}T00:00:00Z`,
  assets: [{ name: 'releases.win.json', browser_download_url: `https://github.com/${version}` }],
});
const list = (version: string) => ({
  Assets: [
    {
      PackageId: 'DesignSystem.App',
      Version: version,
      Type: 'Full',
      FileName: `DesignSystem.App-${version}-full.nupkg`,
      Size: 1,
    },
  ],
});
/** Gives the released Velopack those answers in place of GitHub's, and tells what it asked for and what it found. */
const ASK = `
  foreach ($one in 'Newtonsoft.Json', 'Velopack') { [void][Reflection.Assembly]::LoadFrom("$env:AT\\current\\$one.dll") }
  Add-Type -ReferencedAssemblies "$env:AT\\current\\Velopack.dll" -TypeDefinition @'
    using System; using System.Collections.Generic; using System.IO; using System.Text; using System.Threading; using System.Threading.Tasks;
    public class Kept : Velopack.Sources.IFileDownloader {
      public List<string> Asked = new List<string>();
      string Read(string url) {
        string name = new Uri(url).Host == "api.github.com" ? "releases" : Path.GetFileName(new Uri(url).AbsolutePath);
        Asked.Add(name);
        return File.ReadAllText(Path.Combine(Environment.GetEnvironmentVariable("AT"), name + ".json"));
      }
      public Task DownloadFile(string url, string to, Action<int> done, IDictionary<string, string> headers, double timeout, CancellationToken cancel) { throw new NotSupportedException(); }
      public Task<byte[]> DownloadBytes(string url, IDictionary<string, string> headers, double timeout) { return Task.FromResult(Encoding.UTF8.GetBytes(Read(url))); }
      public Task<string> DownloadString(string url, IDictionary<string, string> headers, double timeout) { return Task.FromResult(Read(url)); }
    }
'@
  $kept = [Kept]::new()
  $source = [Velopack.Sources.GithubSource]::new($env:REPOSITORY, $null, $false, $kept)
  $feed = $source.GetReleaseFeed([Velopack.Logging.NullVelopackLogger]::Instance, 'DesignSystem.App', 'win', $null, $null).GetAwaiter().GetResult()
  "$($kept.Asked) | $($feed.Assets | ForEach-Object { $_.Version })"`;

try {
  execFileSync(tar, ['-xf', await released('DesignSystem.App-win-Portable.zip'), '-C', temp]);
  for (const version of ['99.0.0', RELEASED])
    fs.writeFileSync(path.join(temp, `${version}.json`), JSON.stringify(list(version)));
  /** As Updater.cs asks it. */
  function found(prerelease: boolean): string {
    fs.writeFileSync(
      path.join(temp, 'releases.json'),
      JSON.stringify([release('99.0.0', 31, prerelease), release(RELEASED, 30, false)]),
    );
    return execFileSync('powershell', ['-NoProfile', '-NonInteractive', '-Command', ASK], {
      encoding: 'utf8',
      env: { ...process.env, AT: temp, REPOSITORY },
      windowsHide: true,
    }).trim();
  }
  const before = found(true);
  ok(
    before === `releases ${RELEASED} | ${RELEASED}`,
    `with a prerelease of 99.0.0 it asks for | finds: ${before}`,
  );
  const after = found(false);
  ok(/\| .*99\.0\.0/.test(after), `and once that is given out to all: ${after}`);

  // the Mac: one address, which GitHub leads to the latest release
  const zip = await released('DesignSystem-mac.zip');
  execFileSync(tar, ['-xf', zip, '-C', temp, 'Design System.app/Contents/Info.plist']);
  const info = fs.readFileSync(path.join(temp, 'Design System.app/Contents/Info.plist'), 'utf8');
  const feed = /<key>SUFeedURL<\/key>\s*<string>(.*?)<\/string>/.exec(info)?.[1];
  ok(
    feed === `${REPOSITORY}/releases/latest/download/appcast.xml`,
    `the Mac app asks for the list of the latest release: ${feed}`,
  );
} finally {
  fs.rmSync(temp, { recursive: true, force: true, maxRetries: 5 });
}
console.log(fails.length ? `FAILED: ${fails.length}` : 'all ok');
process.exit(fails.length ? 1 : 0);
