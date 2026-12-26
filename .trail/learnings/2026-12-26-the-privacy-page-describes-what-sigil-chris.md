---
title: "The privacy page describes what Sigil Rooms sign-in stores, so it changes when Rooms sign-in changes"
author: Chris
date: 2026-12-26
branch: feat/sigil-rooms-link
id: l-9d814c8d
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
  - website/sites.html
---

## Decided
The site links to Rooms as "invite only", not "request access". There is no public form for asking for access: a stranger reaches the Cloudflare Access login or is told to ask the operator for an invite.

The privacy page's Rooms sections were written from the relay code: Google scopes openid, email, profile; name and account ID stored; sign-in email only compared with an invite's pinned address; IP addresses kept only as a keyed hash; sessions last at most 7 days.

## Watch out
Removing Cloudflare Access, adding a provider or scope, or storing the sign-in email each makes the page wrong.

In the code: `website/privacy.html` (inline script), and in the sigil repo `sigil/relay/v1/oauth/`.
