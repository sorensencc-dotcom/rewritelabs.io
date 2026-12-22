// Signup attribution. The browser sends the first page of the visit (website/attribution.js). Nothing it sends
// is trusted: the URL is rebuilt here from https, our own hosts, the path and the five UTM parameters, so no
// other query parameter is ever stored, logged or forwarded to Kit.
export const UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];
// www answers without redirecting to the apex, so a visitor there is still ours.
const HOSTS = ['rewritelabs.io', 'www.rewritelabs.io'];
const UTM_VALUE_RE = /^[A-Za-z0-9._~-]{1,100}$/;
const MAX_URL_CHARS = 2000;
const MAX_PATH_CHARS = 200;

// Returns { landingUrl, utm_source?, ... } or null. Never throws: bad attribution must not break a signup.
export function cleanAttribution(value) {
  if (typeof value !== 'string' || value.length > MAX_URL_CHARS) return null;
  let url;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' || !HOSTS.includes(url.hostname) || url.port || url.username || url.password) return null;

  const clean = new URL(`https://${url.hostname}`);
  clean.pathname = url.pathname.length > MAX_PATH_CHARS ? '/' : url.pathname;
  const utm = {};
  for (const key of UTM_KEYS) {
    const v = url.searchParams.get(key);
    if (v === null || !UTM_VALUE_RE.test(v)) continue;
    utm[key] = v;
    clean.searchParams.set(key, v);
  }
  return { landingUrl: clean.href, ...utm };
}

// Adds utm_source to the stored `source`, keeping the original as an intact prefix:
// "blog:my-post" becomes "blog:my-post:utm-x". Without a utm_source the value is unchanged.
export function sourceWithUtm(source, attribution) {
  if (!attribution?.utm_source) return source;
  const tag = `utm-${attribution.utm_source.toLowerCase().replace(/[^a-z0-9_-]/g, '-').slice(0, 32)}`;
  return source ? `${source}:${tag}` : tag;
}
