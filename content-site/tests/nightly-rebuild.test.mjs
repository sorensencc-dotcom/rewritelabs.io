import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { run, isMidnightEt } from '../scripts/nightly-rebuild.mjs';

const HOOK = 'https://api.cloudflare.com/client/v4/pages/webhooks/deploy_hooks/abc-123';
const quiet = () => {};
const okFetch = (calls) => async (url, init) => (calls.push([url, init.method]), { ok: true, status: 200 });

test('winter: 05:05 UTC is 00:05 EST and runs; 04:05 UTC (23:05 EST) skips', async () => {
  const calls = [];
  assert.equal(await run({ now: new Date('2027-01-10T05:05:00Z'), hookUrl: HOOK, fetchImpl: okFetch(calls), log: quiet }), 'triggered');
  assert.equal(await run({ now: new Date('2027-01-10T04:05:00Z'), hookUrl: HOOK, fetchImpl: okFetch(calls), log: quiet }), 'skipped');
  assert.deepEqual(calls, [[HOOK, 'POST']]);
});

test('summer: 04:05 UTC is 00:05 EDT and runs; 05:05 UTC (01:05 EDT) skips', async () => {
  assert.equal(isMidnightEt(new Date('2027-07-10T04:05:00Z')), true);
  assert.equal(isMidnightEt(new Date('2027-07-10T05:05:00Z')), false);
});

test('DST switch days still land on exactly one run', () => {
  // US spring forward 2027-03-14, fall back 2027-11-07
  for (const day of ['2027-03-14', '2027-11-07']) {
    const hits = ['04:05', '05:05'].filter((t) => isMidnightEt(new Date(`${day}T${t}:00Z`)));
    assert.equal(hits.length, 1, day);
  }
});

test('force bypasses the hour guard', async () => {
  const calls = [];
  await run({ now: new Date('2027-01-10T15:00:00Z'), force: true, hookUrl: HOOK, fetchImpl: okFetch(calls), log: quiet });
  assert.equal(calls.length, 1);
});

test('missing secret fails loud on a run that should trigger, but not on a skip', async () => {
  const now = new Date('2027-01-10T05:05:00Z');
  await assert.rejects(run({ now, log: quiet }), /secret is not set/);
  assert.equal(await run({ now: new Date('2027-01-10T15:00:00Z'), log: quiet }), 'skipped');
});

test('rejects a non-Cloudflare URL and never calls it', async () => {
  let called = false;
  await assert.rejects(run({ now: new Date('2027-01-10T05:05:00Z'), hookUrl: 'https://evil.example/x', fetchImpl: async () => (called = true), log: quiet }), /not a Cloudflare/);
  assert.equal(called, false);
});

test('non-2xx response throws', async () => {
  await assert.rejects(
    run({ now: new Date('2027-01-10T05:05:00Z'), hookUrl: HOOK, fetchImpl: async () => ({ ok: false, status: 500 }), log: quiet }),
    /HTTP 500/,
  );
});

test('workflow wiring: both DST crons, concurrency guard, secret, manual trigger', () => {
  const y = fs.readFileSync(new URL('../../.github/workflows/nightly-rebuild.yml', import.meta.url), 'utf8');
  assert.match(y, /cron: '5 4 \* \* \*'/);
  assert.match(y, /cron: '5 5 \* \* \*'/);
  assert.match(y, /workflow_dispatch:/);
  assert.match(y, /concurrency:\s*\n\s+group: nightly-rebuild\s*\n\s+cancel-in-progress: false/);
  assert.match(y, /secrets\.CF_PAGES_DEPLOY_HOOK_URL/);
  assert.match(y, /timeout-minutes:/);
});
