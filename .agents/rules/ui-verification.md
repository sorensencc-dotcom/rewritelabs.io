---
trigger: glob
globs: "website/**,content-site/src/**"
description: Visual and interactive UI verification protocol for rewritelabs.io frontend changes.
---

# UI Verification & PR Review Demos (`rewritelabs-io`)

For any change touching `website/**` or `content-site/src/**` (HTML, CSS, client JS, layouts, or interactive demos):

1. **Automated Parity & Contrast Gates First:**
   - Run `npm --prefix content-site test` and `npm --prefix content-site run build`.
   - Confirm `website/` pre-rendered files are in sync (`node content-site/scripts/prerender-pages.mjs --check`).

2. **Rendered Browser Verification (`browser` subagent):**
   - Serve the built static site locally (`npm run preview:ui`, which runs `npx serve website -l 4173` — run outside the sandbox if the `browser` subagent needs to reach `localhost:4173`).
   - Delegate to the built-in `browser` subagent to inspect the rendered pages (`index.html`, `about.html`, `case-study.html`, `sigil.html`, `privacy.html`, and any modified `blog/` or `briefings/` routes):
     - Verify zero console errors and zero failed network/asset loads.
     - Check both desktop (`1440×900`) and mobile (`390×844`) viewports for overflow, clipping, and typography.
     - Exercise interactive controls (including the light/dark theme toggle and waitlist/subscribe forms).

3. **PR Review Demo Capture (`open-capture`):**
   - Capture full-page or element-level before/after screenshots or short recordings with `open-capture` (or `browser` subagent screenshots when `open-capture` is unavailable), redacting any sensitive local state, and attach them to the PR description.
