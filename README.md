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

After the page DOM is ready, Auto samples computed colors and common brand CSS variables, weighting buttons, links, and semantic regions. It clusters chromatic samples, reports the inferred primary, optional secondary, and heuristic confidence via `ChromaShiftAuto.brand`, and registers six brand-derived modes (Light, Sepia, Dim, Dark, OLED Black, High Contrast). If no clear chromatic signal is present, it uses a neutral fallback. The original remains the default; existing saved brand preferences restore after inference. The visitor can choose a mode or restore the original. Use `data-mount="false"` to suppress the automatically mounted Appearance panel and provide your own `data-cs-selector` element instead.

Demo: run the build, then serve the repo and visit `/examples/auto.html`. It contains no manually assigned appearance classes.

### What is verified

`npm run test:browser` drives the built bundle in Chromium against local fixture pages: a light site with CSS variables, a dark site, a site with no usable brand color, gradients and images, and status or alert colors. It checks:

- the inferred color and confidence, and that all six modes register;
- text contrast measured from rendered pixels in every mode: 4.5:1, or 7:1 in High Contrast. Alerts and text over photos keep their original colors, so they are held to 4.5:1 in every mode;
- that loading the script, and returning from any mode, restores every computed style exactly;
- that alerts, status colors and images look the same in every mode;
- keyboard-only use of the Appearance control, and restoring a saved mode;
- content added, moved or cloned after load, menus hidden at load, and a page of 6,000 elements;
- a strict content security policy, with and without a nonce.

### How colors are mapped

Auto reads hex, `rgb()`, `hsl()`, `oklch()`, `oklab()`, `lab()`, `lch()` and `color()` (sRGB, linear sRGB and Display P3). Brand variables may also hold named colors. Inference samples the first 1,200 elements; mapping covers the whole page and content added later.

Alerts, live regions, `aria-invalid` fields and anything marked `data-cs-ignore` are never recolored. Neither are background images and unrecognized colored boxes. If such an element is see-through, it keeps its original backdrop so it stays readable on a dark page. Other colored text keeps its hue and changes only as far as contrast needs.

### Gradients

Auto keeps a gradient's angles, positions and sizes and changes only its colors:

| Kind | Light, Sepia, Dim, Dark | OLED Black | High Contrast |
| --- | --- | --- | --- |
| Texture: lines or dots at 20% opacity or less | Palette border color, same opacity | Removed | Removed |
| Glow: colors close to the background behind them | Palette hero color over the background | Removed | Removed |
| Brand: one layer of solid, stronger colors | Each color shifted until one text color is readable along the whole gradient | Same, darker | Solid action color |
| Gradient text | Each color shifted until readable on the page | Same | Solid text color |
| Mixed with an image, see-through and strong, several strong layers, or inside an alert | Left alone | Left alone | Left alone |

For your own CSS, `src/components.css` provides `--cs-glow`, `--cs-texture`, and a readable pair from `--cs-gradient-from` to `--cs-gradient-to` with `--cs-gradient-text` on top. They are defined only while a palette is active, so give each one a fallback: `var(--cs-glow, #142b44)`.

### Logos

Give an `<img>` a version for light palettes, dark palettes, or both. The original `src` returns with the original styling. `srcset` and `<picture>` are not switched.

```html
<img src="logo.png" data-cs-light-src="logo-dark.png" data-cs-dark-src="logo-white.png" alt="Company">
```

### Content security policy

Auto injects two `<style>` elements, so `style-src` must allow them. With a nonce-based policy, put the nonce on the script tag and allow the same nonce for styles:

```
Content-Security-Policy: script-src 'nonce-R4nd0m'; style-src 'self' 'nonce-R4nd0m'
```
```html
<script defer nonce="R4nd0m" src="/assets/chromashift-auto.js"></script>
```

Generate a new nonce for every response. Without a nonce (or `'unsafe-inline'`) in `style-src`, the browser blocks the styles: the page keeps its original look, no control is mounted, and the console shows a warning. A static host that cannot issue nonces cannot run Auto under a strict `style-src`. Auto makes no network requests, uses no `eval` or inline style attributes, and works with `require-trusted-types-for 'script'`.

### Known limits

- Tested on synthetic pages. WordPress themes and framework sites are untested.
- Not mapped: shadow DOM, pseudo-element colors, SVG, iframes, borders, and `color(rec2020)` or other wide-gamut spaces. Logos are not sampled.
- Changes to existing elements are not tracked: a class added later that turns text red, or a stylesheet that loads after Auto, is not picked up.
- Host rules that use `!important` with higher specificity win over Auto. Hover and active background changes on mapped elements are hidden while a mode is active.
- Very pale tinted boxes without an alert role are treated as neutral surfaces and lose their tint.
- Adding elements while a mode is active recalculates page styles: roughly 25 ms per batch at 3,000 elements and 100 ms at 10,000 on the test machine.
- Passing these tests does not establish whole-site accessibility. Review focus, form and status states on staging before production.
- Auto generates modes from the primary color; the secondary color is report-only.

### Run the tests

```sh
npm ci                            # dev dependency: Playwright only
npx playwright install chromium   # once, if no matching browser is installed
npm test                          # Node: parser, palettes, engine
npm run test:browser              # builds the bundle, then runs Chromium
BROWSER=firefox npm run test:browser   # or webkit, the engine behind Safari
npm run build:auto                # writes dist/chromashift-auto.js (not committed)
```

The visitor bundle has no runtime dependencies. No WordPress plugin assets are modified by this experimental build.

## Chrome extension

`extension/` puts the same six modes on any website, in the site's own color. Every site starts as Original. Choose a mode for one site or a default for the rest from the toolbar menu, or press Alt+Shift+C. Settings stay in Chrome, and nothing is written to the sites you visit.

```sh
npm run build:extension   # writes dist/extension; load it from chrome://extensions
npm run test:extension    # runs it in Chromium
```

It uses `src/auto.js` with the `live` option, which also follows color changes after load, open shadow roots, neutral borders and single-color icons. Design and limits: [docs/browser-extension.md](docs/browser-extension.md).
