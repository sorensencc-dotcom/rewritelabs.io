// File: engine/fetchHtml.js

import { logInfo, logWarn, logError } from "./logger.js";
import { safeFetch } from "./safeFetch.js";

export async function fetchHtmlForUrl(url, timeoutMs = 8000) {
  logInfo(`fetching ${url}`);

  try {
    const res = await safeFetch(url, { timeoutMs });
    const contentType = res.headers.get("content-type") || "";

    if (!res.ok || !contentType.includes("text/html")) {
      logWarn(`non-html or bad status for ${url} (${res.status})`);
      return { ok: false, status: res.status, html: "", contentType };
    }

    const html = await res.text();
    logInfo(`fetched ${url} (${html.length} bytes)`);
    return { ok: true, status: res.status, html, contentType };
  } catch (err) {
    logError(`fetch failed for ${url}: ${err}`);
    return { ok: false, status: err?.status || 0, html: "", error: String(err) };
  }
}