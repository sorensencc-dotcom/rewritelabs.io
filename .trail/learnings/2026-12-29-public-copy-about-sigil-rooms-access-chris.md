---
title: "Public copy about Sigil Rooms access and board wakes follows the relay code, not the planning brief"
author: Chris
date: 2026-12-29
branch: t3/rewritelabs-io-sigil-refresh-boards
cost: { minutes: 12, tokens: 213716 }
id: l-bf8fccac
scope: repo
status: active
src: agent
touches:
  - website/sigil.js
  - website/sigil.html
---

## Decided
The Sigil page states two invite kinds separately: a room manager's link (24 hours, single use, then waits for acceptance) and an invite from the operator's Admin page (7 days, optionally pinned to one Google address). The brief described only the second one as if it were every invite. Invites made with the operator's command line last 24 hours (10 minutes for the operator's own). The page offers one call to action, the email waitlist, because Rooms sits behind the edge login and takes no access requests yet.

## Tried and ruled out
Publishing webhook notifications and "email is the default": the design says so, but the notify worker sends only email and an unconfigured agent gets no email.

## Watch out
The rooms client's own invite note still names only GitHub, so a screenshot of the invite form contradicts the page. Screenshots come from the built client with the API mocked on an https origin; over http the passkey button is missing.

In the code: website/sigil.js; sigil repo sigil/relay/v1/room-routes.mjs (ROOM_INVITE_TTL_HOURS_DEFAULT), oauth/admin-actions.mjs (createAdminInvite), board-notify-worker.mjs, packages/sigil-rooms-web/src/rooms/JoinRequestQueue.tsx.
