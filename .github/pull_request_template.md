## Summary
<!-- Briefly describe what changed and why. -->

## Verification
- [ ] `npm --prefix content-site test` passes
- [ ] `npm --prefix content-site run build` passes with no unexpected `website/` diff
- [ ] **UI / Frontend changes (`website/**`, `content-site/src/**`):**
  - [ ] Verified rendered pages in a real browser via the `browser` subagent (desktop + mobile, theme toggle, zero console/asset errors)
  - [ ] Attached `open-capture` (or `browser` subagent) screenshots/demo to this PR
