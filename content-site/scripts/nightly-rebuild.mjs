// Midnight (America/New_York) rebuild trigger. Future-dated blog posts only go live when a build runs on or after
// their date, and the daily briefing merge is not guaranteed to happen. This pings the Cloudflare Pages deploy hook.
// GitHub cron is UTC, so the workflow fires at 04:05 and 05:05 UTC and this guard lets only the 00:xx ET one through.
// Usage: HOOK_URL=... node scripts/nightly-rebuild.mjs [--force]
import { fileURLToPath } from 'node:url';

const HOOK_RE = /^https:\/\/api\.cloudflare\.com\/client\/v4\/pages\/webhooks\/deploy_hooks\/[A-Za-z0-9-]+$/;

export function etHour(now = new Date()) {
  const h = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/New_York', hour: '2-digit', hourCycle: 'h23' }).format(now);
  return Number(h);
}

export const isMidnightEt = (now = new Date()) => etHour(now) === 0;

/** Returns 'skipped' or 'triggered'. Throws on a missing/invalid hook or a non-2xx response. */
export async function run({ now = new Date(), force = false, hookUrl, fetchImpl = fetch, log = console.log } = {}) {
  if (!force && !isMidnightEt(now)) {
    log(`Skipping: ET hour is ${etHour(now)}, not 0. The other DST cron handles tonight.`);
    return 'skipped';
  }
  if (!hookUrl) throw new Error('CF_PAGES_DEPLOY_HOOK_URL secret is not set; cannot trigger the rebuild.');
  if (!HOOK_RE.test(hookUrl)) throw new Error('CF_PAGES_DEPLOY_HOOK_URL is not a Cloudflare Pages deploy hook URL.');
  const res = await fetchImpl(hookUrl, { method: 'POST' });
  if (!res.ok) throw new Error(`Deploy hook returned HTTP ${res.status}.`);
  log(`Deploy hook accepted (HTTP ${res.status}).`);
  return 'triggered';
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  run({ force: process.argv.includes('--force'), hookUrl: process.env.HOOK_URL }).catch((err) => {
    console.error(`::error::${err.message}`);
    process.exit(1);
  });
}
