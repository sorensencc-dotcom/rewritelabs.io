---
title: Claim shared durable state under the same lock that writes it
author: Chris
date: 2026-12-13
branch: fix/implicit-state-machines
id: l-89f9a24d
scope: repo
status: active
src: agent
touches:
  - content-site/tests/subscribe.test.mjs
  - content-site/tests/waitlist.test.mjs
  - discovery/coordinator/handlers/sweeperMetrics.js
  - discovery/coordinator/index.js
  - discovery/daemon/claimDue.js
  - discovery/daemon/claimDue.test.js
  - discovery/daemon/handlers/recrawlRequests.js
  - discovery/daemon/index.js
  - discovery/deployer/index.js
  - discovery/enumerator-facebook/configFile.js
---

## Decided
- Durable status, leases, and JSON configs are claimed in the same write that records the reservation: SQL UPDATE … WHERE … RETURNING, fs.rename to .claimed, or exclusive wx lock files. Eligibility SELECTs are not the lock.
- Dual-process tests spawn two Node processes against one sqlite file or one temp JSON. Sequential tests stay green on these races.
- Postgres production SQL keeps FOR UPDATE SKIP LOCKED. Sqlite tests use the same status predicate plus the writer lock.

## Tried and ruled out
- In-process array.shift / pLimit(1) as a disk lock: two pipeline processes both process the same queue files.
- Marking sweeper nodes stale without a heartbeat producer: live nodes go offline after five minutes. Sweeper now pulses beatNode every 30s.

## Watch out
- Child scripts must read the db/file path from process.argv[2]; argv[1] is the script itself and produced a false-green "file is not a database" race.
- Cloudflare KV has no compare-and-swap across isolates; claimKey only serializes same-isolate POSTs.

## In the code:
- discovery/shared/candidateStatus.js, discovery/daemon/claimDue.js, discovery/orchestrator/claimSweep.js, engine/ingest.js, discovery/shared/fileLock.js, discovery/shared/nodeHeartbeat.js
