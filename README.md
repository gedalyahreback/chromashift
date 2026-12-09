# ChromaShift

A dependency-free, opt-in multi-palette web theming engine. Starter v0.1.0.

## Features
Five color families (neutral, blue, teal, purple, indigo), three brightness levels each, original-site reset, system preference, manual six-mode cycling and local per-origin preference storage. Original is the default. No automatic rotation, telemetry, paid APIs, global image inversion or theme replacement.

The TechnoScribe is the first intended deployment. Brand-derived tokens include proposed lighter and intermediate colors for readable contrast. Typography is separate: Space Grotesk for headings and Titillium Web for body text on that site; neither font is required by the engine or bundled here.

## Try locally
Clone the repo, run `npm test` (Node 18+) and serve the repository root with `python3 -m http.server 8000`. Open http://localhost:8000/examples/. No npm installation required. Core scripts load in head and footer respectively; use semantic cs-* classes on elements. `window.ChromaShift.set("teal-dark")` applies a preset; reset restores original styling.

## WordPress staging
Run `npm run build:wordpress`, then ZIP the generated `integrations/wordpress/chromashift/` folder. Upload as a plugin on staging and insert shortcode `[chromashift_selector]` in a shortcode block or widget. The default plugin styles only explicit cs-* classes and selector controls; the optional Astra adapter is disabled until explicitly enabled via the chromashift_enable_astra_adapter filter after an audit. Theme files and settings are not rewritten. Exclude the engine from delayed script optimizers. Deactivate to roll back; saved preferences remain local. No production deployment yet.

## Checks and limitations
150 intended normal-text contrast pairs checked against WCAG 4.5:1 at generation. Test suite checks palette data and CSS parity. This does not establish site-wide accessibility, non-text contrast, browser compatibility or plugin compatibility; test keyboard, zoom, mobile, forms, focus, embeds, existing hardcoded Gutenberg backgrounds and actual Astra pages before deployment. Browser runtime and PHP integration have not been exercised yet.

## Roadmap
0.2: audit and stage Astra integration; add polished header selector, theme-specific component coverage, mobile and keyboard QA.
0.3: package reusable standalone library and palette editor.
0.4: publish companion Multi-Palette Theme Engineering agent skill in technoscribe-skills.
0.5: optional Chrome extension, with per-site opt-in and restoration; no broad permissions by default.
0.6: custom palette import/export, contrast validation and optional scheduled rotation.

Existing repository license retained. 
