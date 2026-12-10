import test from "node:test";
import assert from "node:assert/strict";
import {
  CRAWLER_USER_AGENT,
  RobotsDisallowedError,
  clearRobotsCache,
  safeFetch,
} from "./safeFetch.js";

test("safeFetch attaches RewriteLabsBot User-Agent and caches robots.txt per origin", async () => {
  clearRobotsCache();
  const calls = [];
  const mockFetch = async (url, init) => {
    calls.push({ url: String(url), headers: init?.headers || {} });
    if (String(url).endsWith("/robots.txt")) {
      return new Response("User-agent: *\nDisallow: /private/\nAllow: /private/public.html\n", {
        status: 200,
      });
    }
    return new Response("<html>ok</html>", { status: 200 });
  };

  const res1 = await safeFetch("https://example.com/private/public.html", { fetchImpl: mockFetch });
  assert.equal(res1.status, 200);
  const res2 = await safeFetch("https://example.com/index.html", { fetchImpl: mockFetch });
  assert.equal(res2.status, 200);

  // 1st call: robots.txt, 2nd: public.html, 3rd: index.html (robots.txt cached)
  assert.equal(calls.length, 3);
  assert.equal(calls[0].url, "https://example.com/robots.txt");
  for (const call of calls) {
    assert.equal(call.headers["User-Agent"], CRAWLER_USER_AGENT);
    assert.doesNotMatch(call.headers["User-Agent"], /youremail@example\.com/i);
  }
});

test("safeFetch blocks disallowed paths with RobotsDisallowedError", async () => {
  clearRobotsCache();
  const calls = [];
  const mockFetch = async (url) => {
    calls.push(String(url));
    if (String(url).endsWith("/robots.txt")) {
      return new Response("User-agent: RewriteLabsBot\nDisallow: /admin\n", { status: 200 });
    }
    return new Response("secret", { status: 200 });
  };

  await assert.rejects(
    () => safeFetch("https://blocked.example.com/admin/dashboard", { fetchImpl: mockFetch }),
    (err) => err instanceof RobotsDisallowedError && err.status === 403
  );
  assert.deepEqual(calls, ["https://blocked.example.com/robots.txt"]);
});

test("safeFetch skips robots.txt when checkRobots is false", async () => {
  clearRobotsCache();
  const calls = [];
  const mockFetch = async (url, init) => {
    calls.push({ url: String(url), ua: init?.headers?.["User-Agent"] });
    return new Response("ok", { status: 200 });
  };

  const res = await safeFetch("https://overpass-api.de/api/interpreter", {
    method: "POST",
    checkRobots: false,
    fetchImpl: mockFetch,
  });
  assert.equal(res.status, 200);
  assert.deepEqual(calls, [
    { url: "https://overpass-api.de/api/interpreter", ua: CRAWLER_USER_AGENT },
  ]);
});
