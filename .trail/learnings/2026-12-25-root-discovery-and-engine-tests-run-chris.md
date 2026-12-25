---
title: "Root discovery and engine tests run nowhere automatically, so do not read that as dead code"
author: Chris
date: 2026-12-25
branch: t3/purge-useless-tests
cost: { minutes: 14, tokens: 209474 }
id: l-37ba55e3
scope: repo
status: active
src: agent
touches:
  - "discovery/**/*.test.js"
  - "engine/**/*.test.js"
  - ".husky/pre-commit"
  - jest.config.js
---

## Decided
In the Dec 25 2026 test purge these tests were kept. They guard the concurrent-claim fixes and the robots.txt enforcement, even though neither CI nor the npm test script runs them.
In the code: discovery/**/*.test.js and engine/**/*.test.js, run with `node --test $(git ls-files 'discovery/*.test.js' 'engine/*.test.js')` from the repo root.
## Watch out
A linked worktree without an installed root node_modules has no active pre-commit hook (core.hooksPath points at .husky/_, which does not exist), so commits pass with nothing run. Run the hook's three commands by hand.
