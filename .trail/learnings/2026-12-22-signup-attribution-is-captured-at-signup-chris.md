---
title: "Signup attribution is captured at signup, and repeated post elements come from the post template"
author: Chris
date: 2026-12-22
branch: gate1-measurement-disclosure
cost: { minutes: 1, tokens: 2965 }
id: l-f0c5a2d9
scope: repo
status: active
src: agent
touches:
  - content-site/tests/verify-pr-scope.test.mjs
  - content-site/scripts/validate-blog.mjs
---

## Decided
- Social attribution is read at signup (KV record and the Kit referrer), because Cloudflare Web Analytics ignores query strings.
- The first tagged page of a visit wins. It is kept in sessionStorage only, and the server rebuilds the URL from host, path and the five UTM parameters.
- Blog posts are plain markdown, so repeated post elements (mini-audit call to action, paid-link line) come from the post template, with the blog validator enforcing them.

## Watch out
- Tests that create temp git repos must delete every `GIT_*` variable first. A pre-commit hook in a linked worktree exports `GIT_DIR`, so `content-site/tests/verify-pr-scope.test.mjs` committed into the real repo, switched its branch and set `core.bare=true` on the shared config.

## In the code:
- `functions/api/attribution.js` (`cleanAttribution`), `website/attribution.js`, `content-site/scripts/validate-blog.mjs`, `docs/gate1-affiliate-and-utm.md`
