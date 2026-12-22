---
title: Committing from a linked worktree lets the scope tests rewrite the real repo
author: Chris
date: 2026-12-22
branch: blog/meter-the-run-not-the-model
cost: { minutes: 1, tokens: 2555 }
id: l-df7fe9f5
scope: repo
status: active
src: agent
touches:
  - content-site/tests/verify-pr-scope.test.mjs
---

## Decided
Tests that run git in a temp repo delete inherited GIT_ variables first, because Git sets GIT_DIR for hooks there and the scope test's throwaway repo commands inherit it.
## Tried and ruled out
Committing from a linked worktree before that change failed because fixture commits landed on the working branch and the shared config was rewritten.
## Watch out
In the code: content-site/tests/verify-pr-scope.test.mjs failed this way when it ran git with cwd only. On a branch without the fix, do not commit non-docs changes from a linked worktree. After a damaged run check core.bare, user.name and user.email in the shared config, the branch ref, the index, and any new briefing/* branch, because all of them were changed.
