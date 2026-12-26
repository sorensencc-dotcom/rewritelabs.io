---
title: "The header now carries six links, so it folds to a menu button at a wider width"
author: Chris
date: 2026-12-26
branch: feat/about-page
cost: { minutes: 29, tokens: 40669 }
id: l-419ace97
scope: repo
status: active
replaces: l-b4c0dc28
src: agent
touches:
  - content-site/src/layouts/Base.astro
  - content-site/tests/nav.test.mjs
  - website/case-study.html
  - website/index.html
  - website/privacy.html
  - website/screens.js
  - website/sigil.html
  - website/site.css
  - website/sites.html
  - website/theme.js
---

## Decided
About is a sixth header link because the operator asked for it in the header, the small-screen menu and the footer. The header therefore folds into the menu button at a wider point than before.

## Tried and ruled out
Keeping the old fold width: just above it the sixth link touched the wordmark with no gap.

## Watch out
A seventh header link needs the fold moved again, or one link dropped. The header exists twice and a test fails if the links differ. Privacy and Contact still sit only in the small-screen menu.

In the code: the 76rem block in website/site.css, website/screens.js Nav(), content-site/src/layouts/Base.astro.
