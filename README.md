# ChromaShift 0.5.0

**Brands Beyond Dark Mode**

A dependency-free appearance selector with five families and six modes (Light, Sepia, Dim, Dark, OLED Black and High Contrast). Original styling is the default. Preferences stay in browser storage for this origin. Without a priority list the engine cycles through the available presets. All 30 presets are in the menu.

## Studio preview

Download [ChromaShift.html](ChromaShift.html) and open in a browser, or serve this directory with `python3 -m http.server 8000` and open /examples/. Choose a swatch to start editing. Export overrides for all nine palette tokens and optional brand variables and load them after palettes.css. Edits are temporary. The two displayed ratios cover canvas text and button text only. Check other elements separately.

![Studio with Dark Teal selected](studio.png)

## Integrate

Load src/palettes.css and src/components.css, then src/engine.js synchronously in the head and src/selector.js deferred. Add `<div data-cs-selector></div>` and apply cs-canvas, cs-surface, cs-hero, cs-action, cs-muted and cs-link classes where appropriate. Studio is a standalone example, separate from the visitor control.

## WordPress staging

Run `npm run build:wordpress`, zip integrations/wordpress/chromashift/ and install on staging. Insert [chromashift_selector] and assign the classes above. The optional Astra adapter requires the chromashift_enable_astra_adapter filter. Exclude scripts from delayed loading. Disable the plugin to roll back. Avoid running alongside existing WPCode implementations. Sepia uses native preset IDs, without migrating the separate TechnoScribe Sepia storage key. Site-specific header, logo and widget overrides remain separate.

## Verification

Run npm test with Node 18+ for 300 preset text contrast checks and CSS parity. The standalone demo was smoke-tested in Chromium. WordPress runtime and theme compatibility still require staging tests.

## Studio 0.3

Check the modes to offer, then export the head snippet. Use the data-modes attribute on the existing engine script rather than loading it twice. At least one mode is required. System requires both Light and Dark. The Studio selection is temporary. WordPress does not automatically apply the snippet.

Brand kit reads up to 12 files totaling 30 MB locally. PDF.js scans the first 30 pages for explicit hex values, RGB fills, embedded raster candidates (up to 10), font names and labeled typography. Review suggestions manually. No OCR, vector logo reconstruction or font file extraction. Upload PNG/JPEG/WebP and licensed WOFF/WOFF2/TTF/OTF files separately for preview. Reload to clear the kit. CSS export covers the selected palette only. Primary overrides the action pair. Map --secondary and --tertiary to your site's label and border rules. Images and fonts are preview only.

Rebuild the offline copy with python3 scripts/studio.py from the repository root. Studio alone includes PDF.js 5.4.624 (Apache 2.0, vendor/LICENSE) with a toHex fallback. The visitor engine has no dependencies.

## Studio 0.4

OLED Black (oled) uses pure black canvas and surface colors. High Contrast (contrast) uses a white canvas and targets at least 7:1 for preset text pairs. Use these short IDs with data-modes.

Fine-tune appearance adjusts temperature, saturation, contrast and monochrome (including a custom tint). Monochrome replaces temperature and saturation. The controls apply to the Studio sample and CSS export for the selected preset. Manual colors and brand overrides can bypass automatic contrast targets. Check those separately. Switching presets keeps adjustments but clears manual edits. The visitor selector offers the six modes without the Studio editing controls.

## Priority colors

Studio starts with Purple → Blue → Dark Teal. Check families and use the up arrows to set the cycle order. Unchecked families remain selectable. Export modes and rotation to include `data-priority="purple blue teal"` on the engine script. Cycling retains the active mode. The existing teal IDs remain compatible with saved preferences. The brand role swatches are independent optional overrides.

## Studio 0.5 experiments

The three clockwise sectors show preset canvas, action and text colors. Use Palette availability to limit visitor choices or configure a weighted two-arm or multi-arm palette test. Use a unique ID for each test and keep weights fixed during a run. Export visitor settings replaces the engine script tag. CSS overrides are exported separately. The original style remains selectable.

![Example three-arm test](experiment.png)

The runtime emits local DOM events only. It does not contact an analytics service. Integrate after consent and eligibility checks, registering the listener before starting. If the browser has a saved preference or storage is unavailable, assignment is skipped. Call exposure only once the assigned content is on screen. A hidden tab needs another call when visible. Hook conversion into a confirmed success callback. Deduplicate repeated conversions in your integration.

```js
document.addEventListener('chromashift:experiment', event => {
  // event.detail carries type, experiment, variant, active and optional goal.
  // Connect a consent-aware analytics adapter here.
});
const assignment = ChromaShift.start();
// After the tested UI renders and becomes visible:
if (assignment) ChromaShift.exposure();
// Inside the successful submission handler:
// ChromaShift.convert('contact_submitted');
```

Assignment is stored per browser and origin for a given test configuration. Manual preference changes supersede the assignment on future page loads. Consider preference changes and cross-page attribution when analyzing results. No experiment dashboard, automatic vendor sync or significance calculation is included.


## Experimental one-script Auto inference

Build with `npm run build:auto` and host `dist/chromashift-auto.js` on your site. Add just:
```html
<script defer src="/assets/chromashift-auto.js"></script>
```
Do not also load the existing engine or selector scripts. The bundle includes the engine, selector, preset CSS, and an opt-in automatic inference layer. No WordPress installation, manual class assignment, remote AI, API keys, or network requests are needed by the inference itself.

After the page DOM is ready, Auto samples a bounded set of computed colors and common brand CSS variables, weighting buttons, links, and semantic regions. It clusters chromatic samples, reports the inferred primary, optional secondary, and heuristic confidence via `ChromaShiftAuto.brand`, and registers six brand-derived modes (Light, Sepia, Dim, Dark, OLED Black, High Contrast). If no clear chromatic signal is present, it uses a neutral fallback. The original remains the default; existing saved brand preferences restore after inference. The visitor can choose a mode or restore the original. Use `data-mount="false"` to suppress the automatically mounted Appearance panel and provide your own `data-cs-selector` element instead.

Demo: run the build, then serve the repo and visit `/examples/auto.html`. It contains no manually assigned appearance classes.

**Experimental limitations:** The first pass is intentionally conservative. It maps ordinary visible DOM backgrounds and text, not all possible designs. It skips backgrounds with images/gradients, images, SVG, embedded frames, and explicit live/status regions; it does not sample logos, pseudo-elements, shadow DOM or later SPA content. Unrecognized chromatic backgrounds are retained. CSS rules with competing inline/important declarations and CSP may limit effects; the bundle supports copying the script nonce to its injected styles, but strict policies need their own review. High-contrast token tests do not establish whole-site accessibility. Review interactive, focus, status, and form states on staging before production. Auto currently generates modes from the primary color; secondary color is report-only. Automatic A/B assignment and the Studio brand importer are not changed. Automated real-browser and cross-framework compatibility tests are still required.

Use `npm test` for generator contrast and registration regressions, and `npm run build:auto` to produce the drop-in artifact. No WordPress plugin assets are modified by this experimental build.
