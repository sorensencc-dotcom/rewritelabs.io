---
title: "Public Sigil links go to the Sigil page, not Rooms, while Rooms is behind Access"
author: Chris
date: 2026-12-29
branch: t3/homepage-alignment-sigil-rooms-boards
cost: { minutes: 5, tokens: 236440 }
id: l-9a73fafd
scope: repo
status: active
src: agent
touches:
  - website/screens.js
  - content-site/src/layouts/Base.astro
  - website/site.css
---

## Decided
Header, footer and homepage card send visitors to /sigil, because rooms.rewritelabs.io shows an Access code screen until cutover. The sign-in link on /sigil itself still goes to Rooms for invited people. Revisit at cutover.

## Watch out
In the home ground stack the product tag does not wrap, so extra words there overflow at 320px. Put them in the right-hand line, which wraps.

In the code: website/screens.js Nav(), Footer, StackRecord(); content-site/src/layouts/Base.astro; .record__name in website/site.css.
