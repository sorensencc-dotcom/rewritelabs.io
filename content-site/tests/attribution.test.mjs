import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { cleanAttribution, sourceWithUtm } from '../../functions/api/attribution.js';
import { onRequestPost as subscribe } from '../../functions/api/subscribe.js';
import { onRequestPost as waitlist } from '../../functions/api/waitlist.js';

const TAGGED = 'https://rewritelabs.io/blog/a-post/?utm_source=x&utm_medium=social&utm_campaign=daily-lane';

test('keeps only the five UTM parameters, the host and the path', () => {
  assert.deepEqual(cleanAttribution(`${TAGGED}&email=me@example.com&fbclid=abc&utm_id=9#frag`), {
    landingUrl: TAGGED,
    utm_source: 'x',
    utm_medium: 'social',
    utm_campaign: 'daily-lane',
  });
  assert.deepEqual(cleanAttribution('https://www.rewritelabs.io/sites?gclid=1'), {
    landingUrl: 'https://www.rewritelabs.io/sites',
  });
});

test('rejects anything that is not https on our own host', () => {
  for (const bad of [
    'http://rewritelabs.io/?utm_source=x',
    'https://evil.example/?utm_source=x',
    'https://rewritelabs.io.evil.example/',
    'https://user:pass@rewritelabs.io/',
    'https://rewritelabs.io:8443/',
    'javascript:alert(1)',
    'not a url',
    '',
    `https://rewritelabs.io/?a=${'x'.repeat(2000)}`,
    undefined,
    null,
    42,
    { href: TAGGED },
  ]) {
    assert.equal(cleanAttribution(bad), null, String(bad).slice(0, 60));
  }
});

test('drops oversize or odd UTM values and caps a long path', () => {
  assert.deepEqual(cleanAttribution(`https://rewritelabs.io/?utm_source=${'a'.repeat(101)}&utm_medium=%3Cscript%3E&utm_term=ok`), {
    landingUrl: 'https://rewritelabs.io/?utm_term=ok',
    utm_term: 'ok',
  });
  assert.equal(cleanAttribution(`https://rewritelabs.io/${'p'.repeat(300)}`).landingUrl, 'https://rewritelabs.io/');
});

test('source keeps its original value as a prefix', () => {
  assert.equal(sourceWithUtm('blog:a-post', { utm_source: 'x' }), 'blog:a-post:utm-x');
  assert.equal(sourceWithUtm(null, { utm_source: 'News.Letter' }), 'utm-news-letter');
  assert.equal(sourceWithUtm('blog:a-post', null), 'blog:a-post');
  assert.equal(sourceWithUtm(null, { landingUrl: 'https://rewritelabs.io/' }), null);
});

function kv() {
  const store = new Map();
  return {
    store,
    get: async (key, type) => {
      const v = store.get(key) ?? null;
      return type === 'json' && v !== null ? JSON.parse(v) : v;
    },
    put: async (key, value) => void store.set(key, value),
  };
}

const request = (path, body) =>
  new Request(`https://rewritelabs.io${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: 'https://rewritelabs.io' },
    body: JSON.stringify(body),
  });

async function signUp(extra, env = {}) {
  const calls = [];
  const real = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), body: JSON.parse(init.body) });
    return new Response('{}', { status: 201 });
  };
  const full = {
    NEWSLETTER: kv(),
    KIT_API_KEY: 'test-key',
    KIT_FORM_ID: '111',
    KIT_TAG_OPERATOR: '222',
    KIT_TAG_FIELD: '333',
    ...env,
  };
  try {
    const body = { email: 'a@b.co', tracks: ['field'], source: 'blog:a-post', ...extra };
    const res = await subscribe({ request: request('/api/subscribe', body), env: full });
    return { res, calls, env: full, entry: JSON.parse(full.NEWSLETTER.store.get('email:a@b.co')) };
  } finally {
    globalThis.fetch = real;
  }
}

const formCall = (calls) => calls.find((c) => c.url.includes('/forms/'));

test('a tagged signup stores attribution and sends the clean URL to Kit as referrer', async () => {
  const { res, calls, entry } = await signUp({ landingUrl: `${TAGGED}&token=secret` });
  assert.equal(res.status, 200);
  assert.deepEqual(formCall(calls).body, { email_address: 'a@b.co', referrer: TAGGED });
  assert.equal(entry.source, 'blog:a-post:utm-x');
  assert.equal(entry.attribution.landingUrl, TAGGED);
  assert.ok(!JSON.stringify(entry).includes('secret'));
  assert.ok(!JSON.stringify(calls).includes('secret'));
});

test('absent or invalid attribution does not change the signup', async () => {
  for (const landingUrl of [undefined, 'https://evil.example/?utm_source=x', 'junk', 7]) {
    const { res, calls, entry } = await signUp({ landingUrl });
    assert.equal(res.status, 200);
    assert.deepEqual(formCall(calls).body, { email_address: 'a@b.co' });
    assert.equal(entry.source, 'blog:a-post');
    assert.equal('attribution' in entry, false);
    assert.equal(entry.status, 'sent');
  }
});

test('a repeat signup for a known address calls nothing and keeps the first record', async () => {
  const first = await signUp({ landingUrl: TAGGED });
  const again = await signUp({ landingUrl: 'https://rewritelabs.io/?utm_source=threads' }, first.env);
  assert.equal(again.calls.length, 0);
  assert.deepEqual(again.entry, first.entry);
});

test('the waitlist record carries the same attribution', async () => {
  const env = { WAITLIST: kv() };
  const res = await waitlist({ request: request('/api/waitlist', { email: 'w@b.co', source: 'site:hero', landingUrl: TAGGED }), env });
  assert.equal(res.status, 200);
  const entry = JSON.parse(env.WAITLIST.store.get('email:w@b.co'));
  assert.equal(entry.source, 'site:hero:utm-x');
  assert.equal(entry.attribution.utm_campaign, 'daily-lane');
});

// The browser half: one sessionStorage shared across page loads stands in for one visit.
const script = fs.readFileSync(new URL('../../website/attribution.js', import.meta.url), 'utf8');
function visit(href, store) {
  const window = {
    location: { href },
    sessionStorage: store ?? {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    },
  };
  vm.runInNewContext(script, { window, URL, URLSearchParams });
  return window.rlLandingUrl();
}
const session = () => {
  const m = new Map();
  return { m, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) };
};

test('browser: a tagged landing survives navigation, without other parameters', () => {
  const s = session();
  visit(`${TAGGED}&email=me@example.com`, s);
  assert.equal(visit('https://rewritelabs.io/blog/other/?utm_source=threads', s), TAGGED);
  assert.deepEqual([...s.m.values()], [TAGGED]);
});

test('browser: the first tagged page replaces an untagged landing', () => {
  const s = session();
  assert.equal(visit('https://rewritelabs.io/', s), 'https://rewritelabs.io/');
  assert.equal(visit(TAGGED, s), TAGGED);
});

test('browser: blocked storage falls back to the current page', () => {
  assert.equal(visit(`${TAGGED}&x=1`, null), TAGGED);
});
