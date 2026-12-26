import { isSea } from 'node:sea';
import path from 'node:path';

/* Where what the program brings with it lies: its built page and its preset. Packed (scripts/program/), the server is
   one executable with both as folders beside it, in a macOS app under Contents/Resources, since only programs may lie
   beside programs there. Run from the repository the preset is the repository itself, and Vite serves the page. */

const packed = isSea();
const beside = path.dirname(process.execPath);
const inApp = process.platform === 'darwin' ? path.join(beside, '..', 'Resources') : beside;

/** The preset's folder: a git repository, from which an older version's values are read too (project/git.ts).
    DESIGN_SYSTEM_PRESET names another one for a trial. */
export const PRESET = packed
  ? path.join(inApp, 'preset')
  : (process.env.DESIGN_SYSTEM_PRESET ?? path.resolve(import.meta.dirname, '..', '..'));

/** The built page, or null when this server does not serve it. DESIGN_SYSTEM_PAGE names one for a trial. */
export const PAGE = packed ? path.join(inApp, 'page') : (process.env.DESIGN_SYSTEM_PAGE ?? null);

/** What tells this copy of the program from another one (checkout.ts). */
export const HOME = packed ? process.execPath : import.meta.dirname;
