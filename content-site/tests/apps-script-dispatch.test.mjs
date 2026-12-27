import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { validatePayload } from '../scripts/export-briefing.mjs';

const source = fs.readFileSync(new URL('../scripts/apps-script-dispatch.gs', import.meta.url), 'utf8');
const example = () => JSON.parse(fs.readFileSync(new URL('../payload.example.json', import.meta.url), 'utf8'));

// Runs the Apps Script with stubbed Google services against one staged Drive file.
function run(payload) {
  const sent = [];
  const props = { GH_DISPATCH_TOKEN: 'test-token', AI_FOLDER_ID: 'folder' };
  const file = {
    isTrashed: () => false,
    getLastUpdated: () => 1,
    getId: () => 'file',
    getBlob: () => ({ getDataAsString: () => JSON.stringify(payload) }),
  };
  const context = vm.createContext({
    Logger: { log() {} },
    Utilities: { sleep() {} },
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (k) => props[k] ?? null,
        setProperty: (k, v) => {
          props[k] = v;
        },
      }),
    },
    DriveApp: {
      getFolderById: () => ({
        getFilesByName: () => {
          let done = false;
          return { hasNext: () => !done, next: () => ((done = true), file) };
        },
      }),
    },
    UrlFetchApp: {
      fetch: (url, options) => {
        sent.push(JSON.parse(options.payload));
        return { getResponseCode: () => 204 };
      },
    },
  });
  vm.runInContext(source, context);
  let error = null;
  try {
    context.dispatchBriefing();
  } catch (err) {
    error = err;
  }
  return { sent, props, error };
}

test('dispatches a payload that meets the contract', () => {
  const { sent, props, error } = run(example());
  assert.equal(error, null);
  assert.equal(sent.length, 1);
  assert.equal(props.LAST_DISPATCHED_DATE, example().date);
});

test('dispatches a payload with valid relatedPosts slugs', () => {
  const p = { ...example(), relatedPosts: ['autonomy-is-a-tooling-problem', 'local-models-on-hardware-you-own'] };
  validatePayload(p);
  const { sent, props, error } = run(p);
  assert.equal(error, null);
  assert.equal(sent.length, 1);
  assert.equal(props.LAST_DISPATCHED_DATE, p.date);
});

// Field names of the 2026-12-19 staged file, which was dispatched and then rejected by CI.
test('refuses the headline/runId shape without sending it or marking the date', () => {
  const { sent, props, error } = run({
    date: '2026-12-19',
    runId: 'run-20261219-091203-ai',
    createdTime: '2026-12-19T09:12:03-05:00',
    headline: 'A headline where title should be',
    confidenceScore: 0.87,
    sourcesEvaluated: 7,
    tags: ['MCP'],
    bodyMarkdown: '## Executive Signal',
  });
  assert.equal(sent.length, 0);
  assert.equal(props.LAST_DISPATCHED_DATE, undefined);
  assert.match(error.message, /title/);
  assert.match(error.message, /themes/);
});

const broken = {
  'missing title': (p) => delete p.title,
  'blank title': (p) => (p.title = '  '),
  'long title': (p) => (p.title = 'x'.repeat(201)),
  'impossible date': (p) => (p.date = '2026-13-45'),
  'string confidenceScore': (p) => (p.confidenceScore = '87%'),
  'confidenceScore above 1': (p) => (p.confidenceScore = 87),
  'no themes': (p) => (p.themes = []),
  'theme without name': (p) => delete p.themes[0].name,
  'theme without summary': (p) => delete p.themes[0].summary,
  'bad delta7d': (p) => (p.themes[0].delta7d = 'up'),
  'no primarySources': (p) => (p.themes[0].primarySources = []),
  'source without http url': (p) => (p.themes[0].primarySources[0].url = 'example.org'),
  'non-array relatedPosts': (p) => (p.relatedPosts = 'autonomy-is-a-tooling-problem'),
  'relatedPosts non-slug': (p) => (p.relatedPosts = ['Not A Slug']),
  'relatedPosts over 60 chars': (p) => (p.relatedPosts = ['a'.repeat(61)]),
  'relatedPosts over 50 entries': (p) => (p.relatedPosts = Array.from({ length: 51 }, (_, i) => `post-${i}`)),
};

for (const [name, mutate] of Object.entries(broken)) {
  test(`gate and site validator both refuse: ${name}`, () => {
    const payload = example();
    mutate(payload);
    assert.throws(() => validatePayload(payload));
    const { sent, error } = run(payload);
    assert.ok(error);
    assert.equal(sent.length, 0);
  });
}
