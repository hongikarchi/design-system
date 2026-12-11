/* registry.ts: everything the catalogue shows, registered in the catalogue's order: the browser build's modules (the UI
   and drawing systems with their topics, the layout runtime, the templates; src/lib/browser.ts, which also puts UI and
   Layout on window), then the three role registries (tokens.js, plain scripts that call the global UI.tokens), then the
   layout catalogue topics. src/pages/Catalog.tsx imports it, and scripts/export-catalog.ts bundles it to write
   catalog.json and components.json. */
import '../browser';
import '../../tokens/ui/tokens.js';
import '../../tokens/drawing/tokens.js';
import '../../tokens/layout/tokens.js';
import './layout';
