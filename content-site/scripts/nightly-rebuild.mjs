// Nightly rebuild trigger. Future-dated blog posts only go live when a build runs on or after their date
// (America/New_York), and the daily briefing merge is not guaranteed to happen. This pings the Cloudflare Pages deploy
// hook. It triggers on every call: GitHub starts scheduled runs hours late, so filtering on the current hour would skip
// them, and an extra build only republishes the same site.
// Usage: HOOK_URL=... node scripts/nightly-rebuild.mjs
import { fileURLToPath } from 'node:url';

const HOOK_RE = /^https:\/\/api\.cloudflare\.com\/client\/v4\/pages\/webhooks\/deploy_hooks\/[A-Za-z0-9-]+$/;

/** Returns 'triggered'. Throws on a missing/invalid hook or a non-2xx response. */
export async function run({ hookUrl, fetchImpl = fetch, log = console.log } = {}) {
  if (!hookUrl) throw new Error('CF_PAGES_DEPLOY_HOOK_URL secret is not set; cannot trigger the rebuild.');
  if (!HOOK_RE.test(hookUrl)) throw new Error('CF_PAGES_DEPLOY_HOOK_URL is not a Cloudflare Pages deploy hook URL.');
  const res = await fetchImpl(hookUrl, { method: 'POST' });
  if (!res.ok) throw new Error(`Deploy hook returned HTTP ${res.status}.`);
  log(`Deploy hook accepted (HTTP ${res.status}).`);
  return 'triggered';
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  run({ hookUrl: process.env.HOOK_URL }).catch((err) => {
    console.error(`::error::${err.message}`);
    process.exit(1);
  });
}
