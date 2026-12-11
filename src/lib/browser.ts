/* browser.ts: the entry of the browser build, public/lib/design-system.js (npm run build:lib).
   A page without a build step (a deck, the catalogue, the template viewer) loads that one file. It puts Layout on
   window with every page template registered, where the parts still written in plain JavaScript (the catalogue, the
   UI and drawing systems) find it. A React page imports the same modules instead and does not need this file. */
import { Layout } from './layout/layout';
import './layout/schedule';
import './layout/lane-graph';
import './layout/overlay';
import './layout/deck';
import './templates';

declare global {
  interface Window {
    Layout: typeof Layout;
  }
}

window.Layout = Layout;
