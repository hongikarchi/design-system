import fs from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import path from 'node:path';

/* The program's own page, as Vite built it. */

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};
/** The page loads nothing from elsewhere: a project's value that names an address on the web is not fetched either. */
const POLICY = [
  "default-src 'self'",
  // and the one handler a sample has in its markup: `return false` (src/lib/ui/topics/dark-patterns.ts)
  "script-src 'self' 'unsafe-hashes' 'sha256-GZIcz60Uwd6wT3vaYke/atSr53TehbYAPepOa3d03Vw='",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "object-src 'none'",
  "base-uri 'none'",
  "frame-ancestors 'none'",
].join('; ');

/** Answers with a file of the page. An address without a file of its own is one of the page's screens. */
export function sendPage(folder: string, request: IncomingMessage, response: ServerResponse): void {
  const nothing = (status: number): void => {
    response.writeHead(status, { 'content-type': TYPES['.txt']!, 'cache-control': 'no-store' });
    response.end();
  };
  if (request.method !== 'GET' && request.method !== 'HEAD') return nothing(405);
  let asked: string;
  try {
    asked = decodeURIComponent((request.url ?? '/').replace(/[?#].*$/, ''));
  } catch {
    return nothing(400);
  }
  const root = path.resolve(folder);
  let file = path.resolve(root, '.' + path.posix.normalize('/' + asked.replaceAll('\\', '/')));
  if (file !== root && !file.startsWith(root + path.sep)) return nothing(404);
  if (!path.extname(file)) file = path.join(root, 'index.html');
  let bytes: Buffer;
  try {
    bytes = fs.readFileSync(file);
  } catch {
    return nothing(404);
  }
  const built = path.dirname(file) === path.join(root, 'assets');
  response.writeHead(200, {
    'content-type': TYPES[path.extname(file).toLowerCase()] ?? 'application/octet-stream',
    // a built file's name changes with its content; the rest is asked for again, as an update may have changed it
    'cache-control': built ? 'max-age=31536000, immutable' : 'no-cache',
    'x-content-type-options': 'nosniff',
    ...(file.endsWith('.html') ? { 'content-security-policy': POLICY } : {}),
  });
  response.end(request.method === 'HEAD' ? undefined : bytes);
}
