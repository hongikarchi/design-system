// Signs the update list for Windows (Velopack): each entry of releases.win.json holds in NotesMarkdown the signature of
// what decides on it, which an installed copy checks before it fetches anything (desktop/src/updates/signed.rs). The key
// is the one the macOS updates are signed with.
//
//   SPARKLE_PRIVATE_KEY=<the key> node scripts/program/windows-feed.ts
//
// It imports nothing that is installed, as appcast.ts.
import fs from 'node:fs';
import path from 'node:path';
import { accepts, heldKey, signatureOf } from './appcast.ts';

export interface Entry {
  PackageId: string;
  Version: string;
  Type: string;
  FileName: string;
  SHA256: string;
  Size: number;
  NotesMarkdown?: string;
}

const signedText = (one: Entry): Buffer =>
  Buffer.from(
    [
      'design-system windows update v1',
      ...[one.PackageId, one.Version, one.Type, one.FileName, one.SHA256, one.Size],
    ].join('\n'),
  );

export function signList(file: string, privateKey: string): Entry[] {
  const list = JSON.parse(fs.readFileSync(file, 'utf8')) as { Assets: Entry[] };
  for (const one of list.Assets) {
    if (!/^[\da-f]{64}$/i.test(one.SHA256)) throw new Error(`${one.FileName} has no checksum`);
    one.NotesMarkdown = signatureOf(signedText(one), privateKey);
  }
  fs.writeFileSync(file, JSON.stringify(list));
  return list.Assets;
}

/** Whether an installed copy that holds this public key takes the entry. */
export const takes = (one: Entry, publicKey: string): boolean =>
  accepts(signedText(one), one.NotesMarkdown ?? '', publicKey);

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  const key = process.env.SPARKLE_PRIVATE_KEY;
  if (!key) throw new Error('SPARKLE_PRIVATE_KEY is not set');
  const file = path.resolve(import.meta.dirname, '../../release/windows/releases.win.json');
  const list = signList(file, key);
  if (!list.length || !list.every((one) => takes(one, heldKey())))
    throw new Error('SPARKLE_PRIVATE_KEY does not fit desktop/mac/assets/sparkle-public-key.txt');
  console.log(`signed the ${list.length} packages of release/windows/releases.win.json`);
}
