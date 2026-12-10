// File: engine/safeFetch.js
// Shared crawler fetch helper with consistent User-Agent and cached robots.txt enforcement.

export const CRAWLER_BOT_NAME = "RewriteLabsBot";
export const CRAWLER_USER_AGENT =
  "RewriteLabsBot/1.0 (+https://rewritelabs.io; contact: info@rewritelabs.io)";

const ROBOTS_CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour
const robotsCache = new Map();

export class RobotsDisallowedError extends Error {
  constructor(url) {
    super(`ROBOTS_DISALLOWED: ${url}`);
    this.name = "RobotsDisallowedError";
    this.status = 403;
    this.url = url;
  }
}

export function clearRobotsCache() {
  robotsCache.clear();
}

/**
 * Parse robots.txt into { specific: Rule[], wildcard: Rule[] }.
 * Each rule has { allow: boolean, path: string }.
 */
export function parseRobotsTxt(text, botName = CRAWLER_BOT_NAME) {
  const botLower = botName.toLowerCase();
  const specific = [];
  const wildcard = [];
  let activeTargets = [];
  let sawRuleInGroup = false;

  for (const rawLine of String(text || "").split(/\r?\n/)) {
    const line = rawLine.replace(/#.*$/, "").trim();
    if (!line) continue;

    const colonIdx = line.indexOf(":");
    if (colonIdx === -1) continue;

    const field = line.slice(0, colonIdx).trim().toLowerCase();
    const value = line.slice(colonIdx + 1).trim();

    if (field === "user-agent") {
      if (sawRuleInGroup) {
        activeTargets = [];
        sawRuleInGroup = false;
      }
      const uaLower = value.toLowerCase();
      if (uaLower === botLower || uaLower.startsWith(`${botLower}/`)) {
        activeTargets.push(specific);
      } else if (uaLower === "*") {
        activeTargets.push(wildcard);
      }
      continue;
    }

    if (field === "disallow" || field === "allow") {
      sawRuleInGroup = true;
      if (!value) continue; // Empty Disallow: allows everything
      const rule = { allow: field === "allow", path: value };
      for (const target of activeTargets) {
        target.push(rule);
      }
    }
  }

  return { specific, wildcard };
}

export function isPathAllowedByRobots(parsed, pathnameAndSearch) {
  const rules = parsed.specific.length > 0 ? parsed.specific : parsed.wildcard;
  if (!rules || rules.length === 0) return true;

  let bestMatch = null;
  for (const rule of rules) {
    if (!pathnameAndSearch.startsWith(rule.path)) continue;
    if (
      !bestMatch ||
      rule.path.length > bestMatch.path.length ||
      (rule.path.length === bestMatch.path.length && rule.allow)
    ) {
      bestMatch = rule;
    }
  }

  return bestMatch ? bestMatch.allow : true;
}

async function getRobotsRules(origin, { timeoutMs = 5000, fetchImpl = globalThis.fetch } = {}) {
  const now = Date.now();
  const cached = robotsCache.get(origin);
  if (cached && cached.expiresAt > now) {
    return cached.parsed;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  let parsed = { specific: [], wildcard: [] };

  try {
    const res = await fetchImpl(`${origin}/robots.txt`, {
      method: "GET",
      headers: { "User-Agent": CRAWLER_USER_AGENT },
      signal: controller.signal,
    });
    if (res.ok) {
      const text = await res.text();
      parsed = parseRobotsTxt(text);
    }
  } catch {
    // Fail-open if robots.txt is unreachable; target fetch still enforces timeout.
  } finally {
    clearTimeout(timeout);
  }

  robotsCache.set(origin, { parsed, expiresAt: now + ROBOTS_CACHE_TTL_MS });
  return parsed;
}

/**
 * Fetch a URL with RewriteLabsBot User-Agent, timeout, and cached robots.txt check.
 * @param {string} url
 * @param {RequestInit & { timeoutMs?: number, checkRobots?: boolean, fetchImpl?: typeof fetch }} [options]
 * @returns {Promise<Response>}
 */
export async function safeFetch(url, options = {}) {
  const {
    timeoutMs = 8000,
    checkRobots = true,
    fetchImpl = globalThis.fetch,
    headers: customHeaders = {},
    signal: externalSignal,
    ...rest
  } = options;

  const parsedUrl = new URL(url);

  if (checkRobots) {
    const rules = await getRobotsRules(parsedUrl.origin, {
      timeoutMs: Math.min(timeoutMs, 5000),
      fetchImpl,
    });
    const targetPath = `${parsedUrl.pathname}${parsedUrl.search}`;
    if (!isPathAllowedByRobots(rules, targetPath)) {
      throw new RobotsDisallowedError(url);
    }
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) controller.abort();
    else externalSignal.addEventListener("abort", onExternalAbort, { once: true });
  }

  try {
    return await fetchImpl(url, {
      ...rest,
      headers: {
        ...customHeaders,
        "User-Agent": CRAWLER_USER_AGENT,
      },
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeout);
    if (externalSignal) {
      externalSignal.removeEventListener("abort", onExternalAbort);
    }
  }
}
