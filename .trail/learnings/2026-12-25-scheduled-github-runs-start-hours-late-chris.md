---
title: "Scheduled GitHub runs start hours late, so never filter them by the current hour"
author: Chris
date: 2026-12-25
branch: fix/nightly-rebuild-late-cron
cost: { minutes: 19, tokens: 101603 }
id: l-845917e3
scope: repo
status: active
src: agent
touches:
  - ".github/workflows/nightly-rebuild.yml"
  - content-site/scripts/nightly-rebuild.mjs
  - content-site/tests/nightly-rebuild.test.mjs
---

## Decided
The nightly rebuild calls the deploy hook on every run, with no check on the current hour, because GitHub starts this repo's scheduled runs hours late.
## Tried and ruled out
Firing two UTC crons and letting only the one in the ET midnight hour through. Both runs on 2026-12-25 started at about 06:00-07:00 ET, skipped, and showed green.
## Watch out
A green scheduled run does not mean it did anything. Exact midnight release needs a scheduler outside GitHub.
In the code: content-site/scripts/nightly-rebuild.mjs, .github/workflows/nightly-rebuild.yml.
