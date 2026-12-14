import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { refuse } from '../errors.ts';

/** One file to write: where it is, what it holds now (null: it is not there) and what it will hold (null: it goes). */
export interface FileWrite {
  target: string;
  before: Buffer | null;
  after: Buffer | null;
}

/** Windows refuses for a moment to replace a file another program is reading (a virus scan, an editor). */
async function patiently(task: () => void): Promise<void> {
  for (let tries = 0; ; tries += 1)
    try {
      return task();
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code ?? '';
      if (tries === 5 || !['EPERM', 'EACCES', 'EBUSY'].includes(code)) throw error;
      await new Promise((done) => setTimeout(done, 20 * 2 ** tries));
    }
}

/** Makes the folder of a file; gives the folders it made, the deepest first. */
function makeFolder(folder: string): string[] {
  const made: string[] = [];
  for (let at = folder; !fs.existsSync(at); at = path.dirname(at)) made.push(at);
  fs.mkdirSync(folder, { recursive: true });
  return made;
}
const dropIfEmpty = (folder: string): void => {
  try {
    fs.rmdirSync(folder); // refuses a folder that holds something
  } catch {
    /* it stays */
  }
};

/** Writes all the files or none. Every new content is first laid beside its file under another name; only when all of
    them stand there do they take their places, and when one cannot, the ones before it are put back. */
export async function applyAll(files: FileWrite[]): Promise<void> {
  const staged: { file: FileWrite; temp: string | null }[] = [];
  const made: string[] = [];
  const done: FileWrite[] = [];
  try {
    for (const file of files) {
      if (!file.after) {
        staged.push({ file, temp: null });
        continue;
      }
      const folder = path.dirname(file.target);
      made.unshift(...makeFolder(folder));
      const temp = path.join(folder, `.${randomBytes(6).toString('hex')}.tmp`);
      staged.push({ file, temp });
      fs.writeFileSync(temp, file.after, { flag: 'wx' });
      if (file.before) fs.chmodSync(temp, fs.statSync(file.target).mode);
    }
    for (const { file, temp } of staged) {
      await patiently(() =>
        temp ? fs.renameSync(temp, file.target) : fs.rmSync(file.target, { force: true }),
      );
      done.push(file);
    }
  } catch (error) {
    const lost: string[] = [];
    for (const file of done.reverse())
      try {
        await patiently(() =>
          file.before
            ? fs.writeFileSync(file.target, file.before)
            : fs.rmSync(file.target, { force: true }),
        );
      } catch {
        lost.push(path.basename(file.target));
      }
    for (const { temp } of staged) if (temp) fs.rmSync(temp, { force: true });
    made.forEach(dropIfEmpty);
    const why = (error as NodeJS.ErrnoException).code ?? 'unknown';
    throw refuse(
      'write_failed',
      lost.length
        ? `Writing failed (${why}), and these files could not be put back: ${lost.join(', ')}. Git has what they held when last committed.`
        : `Writing failed (${why}); nothing was changed.`,
      lost,
    );
  }
  // a folder whose last file went goes too
  for (const { target, after } of files)
    if (!after)
      for (let at = path.dirname(target); fs.existsSync(at) && !fs.readdirSync(at).length;) {
        dropIfEmpty(at);
        if (fs.existsSync(at)) break;
        at = path.dirname(at);
      }
}
