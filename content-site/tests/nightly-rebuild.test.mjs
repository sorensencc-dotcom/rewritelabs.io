import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { run } from '../scripts/nightly-rebuild.mjs';

const HOOK = 'https://api.cloudflare.com/client/v4/pages/webhooks/deploy_hooks/abc-123';
const quiet = () => {};
const okFetch = (calls) => async (url, init) => (calls.push([url, init.method]), { ok: true, status: 200 });

test('every call triggers, however late GitHub starts the run', async () => {
  const calls = [];
  assert.equal(await run({ hookUrl: HOOK, fetchImpl: okFetch(calls), log: quiet }), 'triggered');
  assert.deepEqual(calls, [[HOOK, 'POST']]);
});

test('missing secret fails loud', async () => {
  await assert.rejects(run({ log: quiet }), /secret is not set/);
});

test('rejects a non-Cloudflare URL and never calls it', async () => {
  let called = false;
  await assert.rejects(run({ hookUrl: 'https://evil.example/x', fetchImpl: async () => (called = true), log: quiet }), /not a Cloudflare/);
  assert.equal(called, false);
});

test('non-2xx response throws', async () => {
  await assert.rejects(
    run({ hookUrl: HOOK, fetchImpl: async () => ({ ok: false, status: 500 }), log: quiet }),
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
