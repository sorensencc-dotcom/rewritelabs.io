---
title: "A speed hunt over build, feeds, model calls, images and page weight found one big waste, the case study hero image"
author: Chris
date: 2026-12-25
branch: t3/runtime-pipeline-10x-hunt
cost: { minutes: 8, tokens: 69939 }
id: l-0c48ac39
scope: repo
status: active
src: agent
touches:
  - website/case-study.html
  - website/casestudy.js
  - website/img/baystate-hero-1344.webp
  - website/img/baystate-hero-960.webp
  - website/sites.html
  - website/sites.js
  - content-site/scripts/infographic/verify-pr-scope.mjs
  - engine/categories-ai-generator.js
---

## Decided
Only the Bay State hero image was worth changing. It is now WebP at two widths.
## Tried and ruled out
Build and CI take seconds, the feeds are tiny, and the live site and daily briefing make no model calls. Shrinking the infographic PNGs would give about 3x and means changing the daily lane's PNG, hash and manifest check. Dropping React from static pages saves about 57 KB of script per page at most and needs a rewrite of the page scripts.
## Watch out
Images and fonts are served with max-age=0 and their names are not content-hashed, so long caching would serve stale files.
In the code: website/sites.js, website/casestudy.js, content-site/scripts/infographic/verify-pr-scope.mjs. engine/categories-ai-generator.js imports a root ai/ folder that does not exist.
