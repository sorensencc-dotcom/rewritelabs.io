---
title: "The small-screen menu is kept short on purpose, so don't add every footer link to it"
author: Chris
date: 2026-12-26
branch: feat/top-nav
cost: { minutes: 30, tokens: 110748 }
id: l-b4c0dc28
scope: repo
status: active
src: agent
touches:
  - content-site/src/layouts/Base.astro
  - website/case-study.html
  - website/index.html
  - website/privacy.html
  - website/screens.js
  - website/sigil.html
  - website/site.css
  - website/sites.html
  - content-site/tests/nav.test.mjs
  - website/theme.js
---

## Decided
The header carries five links. Small screens fold the same five into a menu button, with Privacy and Contact as a quieter second group. The fold happens at a wider point than the site's other layout breakpoints, because the centred wordmark leaves no room for five links below it.

## Tried and ruled out
A flat nine-item menu with Home and early access: the brand's cluttered-navigation rule names a nine-item flat navigation as off-brand. Showing "(invite only)" in the desktop row: it does not fit beside the wordmark.

## Watch out
The header exists twice, once for the static pages and once for blog and news. A test fails if their links differ.

In the code: website/screens.js Nav(), content-site/src/layouts/Base.astro, the 72rem block in website/site.css, menu behavior in website/theme.js, content-site/tests/nav.test.mjs.
