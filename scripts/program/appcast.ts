// The update list for macOS (Sparkle): release/mac/appcast.xml names DesignSystem-mac.zip of this version with its
// signature, which an installed copy checks against the public key it holds (desktop/mac/assets/sparkle-public-key.txt).
//
//   SPARKLE_PRIVATE_KEY=<the key> node scripts/program/appcast.ts
//
// The key is the 32 bytes of an ed25519 private key in base64, as Sparkle's own tools keep it. It imports nothing that
// is installed, so that the job that holds the key runs this repository's code only.
import { createPrivateKey, createPublicKey, sign, verify } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
export const REPOSITORY = 'https://github.com/hongikarchi/design-system';
export const ARCHIVE = 'DesignSystem-mac.zip';

/** The signature of an archive as the update list holds it. */
export function signatureOf(archive: Buffer, privateKey: string): string {
  const head = Buffer.from('302e020100300506032b657004220420', 'hex');
  const key = Buffer.concat([head, Buffer.from(privateKey.trim(), 'base64')]);
  return sign(null, archive, createPrivateKey({ key, format: 'der', type: 'pkcs8' })).toString(
    'base64',
  );
}

/** Whether an installed copy that holds this public key takes the archive. */
export function accepts(archive: Buffer, signature: string, publicKey: string): boolean {
  const head = Buffer.from('302a300506032b6570032100', 'hex');
  const key = Buffer.concat([head, Buffer.from(publicKey.trim(), 'base64')]);
  return verify(
    null,
    archive,
    createPublicKey({ key, format: 'der', type: 'spki' }),
    Buffer.from(signature, 'base64'),
  );
}

export function appcast(version: string, url: string, length: number, signature: string): string {
  return `<?xml version="1.0" encoding="utf-8"?>
<rss version="2.0" xmlns:sparkle="http://www.andymatuschak.org/xml-namespaces/sparkle">
  <channel>
    <title>Design System</title>
    <link>${REPOSITORY}</link>
    <item>
      <title>Design System ${version}</title>
      <pubDate>${new Date().toUTCString()}</pubDate>
      <sparkle:version>${version}</sparkle:version>
      <sparkle:shortVersionString>${version}</sparkle:shortVersionString>
      <sparkle:minimumSystemVersion>13.0</sparkle:minimumSystemVersion>
      <sparkle:fullReleaseNotesLink>${REPOSITORY}/releases/tag/v${version}</sparkle:fullReleaseNotesLink>
      <enclosure url="${url}" length="${length}" type="application/octet-stream" sparkle:edSignature="${signature}"/>
    </item>
  </channel>
</rss>
`;
}

/** The public key an installed copy holds. With another key each of them would refuse the update. */
export const heldKey = (): string =>
  fs.readFileSync(path.join(ROOT, 'desktop', 'mac', 'assets', 'sparkle-public-key.txt'), 'utf8');

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  const key = process.env.SPARKLE_PRIVATE_KEY;
  if (!key) throw new Error('SPARKLE_PRIVATE_KEY is not set');
  const { version } = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')) as {
    version: string;
  };
  const out = path.join(ROOT, 'release', 'mac');
  const archive = fs.readFileSync(path.join(out, ARCHIVE));
  const signature = signatureOf(archive, key);
  if (!accepts(archive, signature, heldKey()))
    throw new Error('SPARKLE_PRIVATE_KEY does not fit desktop/mac/assets/sparkle-public-key.txt');
  const url = `${REPOSITORY}/releases/download/v${version}/${ARCHIVE}`;
  fs.writeFileSync(path.join(out, 'appcast.xml'), appcast(version, url, archive.length, signature));
  console.log('built release/mac/appcast.xml');
}
