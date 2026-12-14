/* dialog.ts: what every dialog over the page is given (src/pages/Catalog.tsx). */
import type { RefObject } from 'react';
import type { Ask, CatalogControl } from '../lib/catalog/project-view';

export interface DialogProps {
  /** Shown; false while another dialog asked from this one stands over it. */
  open: boolean;
  /** Closes it: true when it did what it asks about. */
  done(did: boolean): void;
  /** Closes it with a refusal, for the place that asked to say. */
  refused(why: unknown): void;
  /** Asks with another dialog; a write refused before its preview rejects with the refusal. */
  ask(what: Ask): Promise<boolean>;
  control: RefObject<CatalogControl | null>;
}
