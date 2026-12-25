# ChromaShift for Chrome: design

**For** people browsing (chosen by Gedalyah, 25 December 2026). A reading tool that puts ChromaShift's color modes on any website and keeps the site's own brand color. A preview and install tool for site owners may come later.

**It should** be quick, work on most sites, start with every site as Original, and keep everything on the computer.
**It is a failure if** it makes a page unreadable, slows a busy page down, writes to a site's own storage, or cannot be switched off in one click.

## Approaches
| | Trade-off |
|---|---|
| **Shared engine with a `live` option (chosen)** | One color engine for both products. Website behavior is unchanged because everything new is behind the option |
| Separate engine for the extension | Free to change, but two engines drift apart |
| Invert the page with a CSS filter | Works almost anywhere, but loses brand colors and ruins photos |

## Behavior
- **This site:** Original or one of six modes. **All other sites:** a default mode, optionally only while the computer is in dark mode.
- A site's own choice always wins. A default dark mode leaves sites that are already dark alone.
- Sites that run ChromaShift themselves are left to their own control.
- **Looks wrong here** returns the site to Original and saves the address to a local list.
- Updates come from GitHub releases through the TechnoScribe updater, with a manual check.

## What `live` adds to the engine
Color changes made after load (class and style changes, late stylesheets), open shadow roots, neutral borders, single-color icons, a saved brand color, and a constructed stylesheet that a page's security policy does not block.

## Known limits
Closed shadow roots, colors in `::before` and `::after`, dark logos saved as pictures, canvas apps such as Google Docs and Maps, and Chrome's own pages.
