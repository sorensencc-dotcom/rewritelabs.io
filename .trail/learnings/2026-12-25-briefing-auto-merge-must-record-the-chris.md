---
title: "Briefing auto-merge must record the pushed commit, not ask the pull request API right after a push"
author: Chris
date: 2026-12-25
branch: t3/audit-pipeline-cost-wait
cost: { minutes: 10, tokens: 151655 }
id: l-32d1f6cc
scope: repo
status: active
src: agent
touches:
  - reports/pipeline-audit-2026-12-25.md
  - ".github/workflows/publish-briefing.yml"
  - content-site/scripts/apps-script-dispatch.gs
  - content-site/scripts/publish-briefing.mjs
  - content-site/scripts/fetch-drive-briefing.mjs
  - content-site/scripts/export-briefing.mjs
  - content-site/scripts/nightly-rebuild.mjs
  - content-site/src/lib/publish-gate.mjs
  - content-site/src/lib/content.ts
---

## Decided
Root cause of the Dec 25 2026 unpublished briefing: the head commit was read from the PR API under a second after the infographic push and came back stale, so auto-merge refused. Fix: read the SHA from git (ls-remote), and check out that same SHA in site checks.
In the code: .github/workflows/publish-briefing.yml, step "Resolve open briefing PR". Run 51805093626.

## Tried and ruled out
- Dispatcher not firing: it fired both Dec 24 and 25.
- Date gate: briefings are not date filtered.
- Dec 24 was a different failure: relatedPosts held URLs, which the Apps Script gate does not check.

## Watch out
- Only shows up when an infographic actually renders and adds a second commit.
- Do not loosen the head comparison in auto-merge; it is the safety guard.
