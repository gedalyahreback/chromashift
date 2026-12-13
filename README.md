# ChromaShift 0.2.0

A dependency-free appearance selector with five families and four modes (Light, Sepia, Dim and Dark). Original styling is the default. Preferences stay in browser storage for this origin. The cycle button visits six favorites. All 20 presets are in the menu.

## Studio preview

Download [ChromaShift.html](ChromaShift.html) and open in a browser, or serve this directory with `python3 -m http.server 8000` and open /examples/. Choose a swatch to start editing. Export overrides for the four editable tokens and load them after palettes.css. Edits are temporary. The two displayed ratios cover canvas text and button text only. Check other elements separately.

![Studio with Teal Sepia selected](studio.png)

## Integrate

Load src/palettes.css and src/components.css, then src/engine.js synchronously in the head and src/selector.js deferred. Add `<div data-cs-selector></div>` and apply cs-canvas, cs-surface, cs-hero, cs-action, cs-muted and cs-link classes where appropriate. Studio is a standalone example, separate from the visitor control.

## WordPress staging

Run `npm run build:wordpress`, zip integrations/wordpress/chromashift/ and install on staging. Insert [chromashift_selector] and assign the classes above. The optional Astra adapter requires the chromashift_enable_astra_adapter filter. Exclude scripts from delayed loading. Disable the plugin to roll back. Avoid running alongside existing WPCode implementations. Sepia uses native preset IDs, without migrating the separate TechnoScribe Sepia storage key. Site-specific header, logo and widget overrides remain separate.

## Verification

Run npm test with Node 18+ for 200 preset text contrast checks and CSS parity. The standalone demo was smoke-tested in Chromium. WordPress runtime and theme compatibility still require staging tests.
