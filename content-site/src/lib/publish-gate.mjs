// Future-date gate for blog posts. Plain .mjs so node --test can import it without Astro.
// A post is live once its frontmatter date (a calendar day) is today or earlier in America/New_York.

export const GATE_TIME_ZONE = 'America/New_York';

/** Calendar day (YYYY-MM-DD) of `now` in America/New_York. */
export function todayInNewYork(now = new Date()) {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: GATE_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

/**
 * Frontmatter `date: 2026-12-25` is parsed as UTC midnight, so its UTC calendar day is the day the author wrote.
 * @param {Date} postDate
 */
export function postDay(postDate) {
  return postDate.toISOString().slice(0, 10);
}

/**
 * True when the post's date is today (America/New_York) or earlier.
 * @param {Date} postDate
 * @param {Date} [now]
 */
export function isReleased(postDate, now = new Date()) {
  return postDay(postDate) <= todayInNewYork(now);
}

/**
 * SHOW_FUTURE_POSTS=1 lets a preview build or local dev show future-dated posts. Never set it on production.
 * @param {Record<string, string | undefined>} [env]
 */
export function showFuturePosts(env = process.env) {
  return env.SHOW_FUTURE_POSTS === '1';
}

/**
 * Drafts are always hidden. Future-dated posts are hidden unless `includeFuture` is set.
 * @template {{ data: { date: Date, draft?: boolean } }} T
 * @param {T[]} posts
 * @param {{ now?: Date, includeFuture?: boolean }} [opts]
 * @returns {T[]}
 */
export function filterPublished(posts, { now = new Date(), includeFuture = false } = {}) {
  return posts.filter((p) => !p.data.draft && (includeFuture || isReleased(p.data.date, now)));
}
