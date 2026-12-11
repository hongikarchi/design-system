/* browser.ts: the entry of the browser build, public/lib/design-system.js (npm run build:lib).
   A page without a build step (a deck, the catalogue, the template viewer) loads that one file. It puts UI on window
   with every UI and drawing topic registered, and Layout with every page template, where the parts still written in
   plain JavaScript (the catalogue, the token registries tokens.js, the layout catalogue topics) find them. The token
   registries load after it, in the order ui, drawing, layout. A React page imports the same modules instead and does
   not need this file. */
import { UI } from './ui/ui';
import './ui/topics';
import './drawing/draw';
import './drawing/topics';
import { Layout } from './layout/layout';
import './layout/schedule';
import './layout/lane-graph';
import './layout/overlay';
import './layout/deck';
import './templates';

declare global {
  interface Window {
    UI: typeof UI;
    Layout: typeof Layout;
  }
}

window.UI = UI;
window.Layout = Layout;
