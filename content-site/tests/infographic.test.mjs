import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  extractInfographicInput,
  extractStats,
  parseBriefingFrontmatter,
  selectLeadTheme,
} from '../scripts/infographic/extract.mjs';
import { briefingImageFor, briefingInfographicFor } from '../src/lib/briefing-image.ts';

const here = path.dirname(fileURLToPath(import.meta.url));
const contentSite = path.resolve(here, '..');
const briefingsDir = path.join(contentSite, 'src', 'content', 'briefings');
const extractScript = path.join(contentSite, 'scripts', 'infographic', 'extract.mjs');

test('selectLeadTheme picks first accelerating theme tagged IMPLEMENT or EVALUATE in page order', () => {
  const themes = [
    { name: 'Stable Implement', delta7d: 'stable', tags: ['IMPLEMENT'] },
    { name: 'Accelerating Monitor', delta7d: 'accelerating', tags: ['MONITOR', 'RESEARCH'] },
    { name: 'First Match', delta7d: 'accelerating', tags: ['EVALUATE'] },
    { name: 'Second Match', delta7d: 'accelerating', tags: ['IMPLEMENT'] },
  ];
  assert.equal(selectLeadTheme(themes)?.name, 'First Match');
});

test('selectLeadTheme returns null when no accelerating theme has IMPLEMENT or EVALUATE', () => {
  const themes = [
    { name: 'Monitor Only', delta7d: 'accelerating', tags: ['MONITOR'] },
    { name: 'Stable Eval', delta7d: 'stable', tags: ['EVALUATE'] },
  ];
  assert.equal(selectLeadTheme(themes), null);
});

test('extractInfographicInput extracts verbatim stats and tradeoff from real briefing 2026-12-17.md', () => {
  const md = fs.readFileSync(path.join(briefingsDir, '2026-12-17.md'), 'utf8');
  const fm = parseBriefingFrontmatter(md);
  const lead = selectLeadTheme(fm.themes);
  assert.ok(lead, 'expected a lead theme in 2026-12-17.md');

  const result = extractInfographicInput(md);
  assert.equal(result.skip, false, `unexpected skip: ${result.reason}`);
  assert.equal(result.input.date, '2026-12-17');
  assert.equal(result.input.stats.length, 3);
  assert.ok(result.input.tradeoff.text.length > 0);
  assert.equal(result.input.briefing_url, 'https://rewritelabs.io/ai-news-feed/2026-12-17/');

  // Every extracted stat value must appear verbatim in the lead theme's summary.
  for (const st of result.input.stats) {
    assert.ok(
      lead.summary.includes(st.value),
      `stat "${st.value}" not found verbatim in lead summary`,
    );
  }
});

test('extractInfographicInput skips cleanly when lead theme has fewer than 3 numbers', () => {
  const md = `---
title: "AI Synthesis Briefing: December 1, 2026"
date: 2026-12-01
sourcesEvaluated: 3
confidenceScore: 0.8
themes:
  - name: "Quiet Day Launch"
    delta7d: "accelerating"
    summary: "Vendor shipped an update cutting latency by 12% for enterprise teams, though rollout limits remain."
    tags: ["EVALUATE"]
    primarySources:
      - title: "Vendor Blog — Update"
        url: "https://example.com/update"
---
`;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rl-info-skip-'));
  try {
    const mdFile = path.join(tmp, '2026-12-01.md');
    const outFile = path.join(tmp, 'input.json');
    fs.writeFileSync(mdFile, md, 'utf8');
    const stdout = execFileSync(process.execPath, [extractScript, mdFile, '--out', outFile], {
      encoding: 'utf8',
      windowsHide: true,
    });
    const parsed = JSON.parse(stdout.trim());
    assert.equal(parsed.skip, true);
    assert.match(parsed.reason, /insufficient_verified_stats/);
    assert.equal(fs.existsSync(outFile), false, 'skip path must not write output JSON');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('extractInfographicInput falls back to a verbatim Context callout when no tradeoff exists', () => {
  const summary = 'Model A reached 91.2% accuracy at $1.20/M tokens with 2x throughput and 128K context.';
  const md = `---
title: "AI Synthesis Briefing: December 2, 2026"
date: 2026-12-02
sourcesEvaluated: 3
confidenceScore: 0.8
themes:
  - name: "Pure Metrics"
    delta7d: "accelerating"
    summary: "${summary}"
    tags: ["IMPLEMENT"]
    primarySources:
      - title: "Model Blog"
        url: "https://example.com/model"
---
`;
  const result = extractInfographicInput(md);
  assert.equal(result.skip, false, `unexpected skip: ${result.reason}`);
  assert.equal(result.input.tradeoff.label, 'Context:');
  assert.equal(result.input.tradeoff.charts, undefined, 'fallback must not emit bars data');
  assert.equal(result.input.callout_source, 'summary_context');
  for (const st of result.input.stats) assert.ok(summary.includes(st.value));
});

test('extractInfographicInput still skips when stats are insufficient even with context available', () => {
  const md = `---
title: "AI Synthesis Briefing: December 2, 2026"
date: 2026-12-02
sourcesEvaluated: 3
confidenceScore: 0.8
themes:
  - name: "One Number"
    delta7d: "accelerating"
    summary: "Model A shipped with 91.2% accuracy on the internal suite and wide availability today."
    tags: ["IMPLEMENT"]
    primarySources:
      - title: "Model Blog"
        url: "https://example.com/model"
---
`;
  const result = extractInfographicInput(md);
  assert.equal(result.skip, true);
  assert.match(result.reason, /insufficient_verified_stats/);
});

for (const day of ['2026-12-22', '2026-12-23']) {
  test(`real briefing ${day}.md (no tradeoff trigger) yields a verbatim big-number input`, () => {
    const md = fs.readFileSync(path.join(briefingsDir, `${day}.md`), 'utf8');
    const lead = selectLeadTheme(parseBriefingFrontmatter(md).themes);
    const result = extractInfographicInput(md);
    assert.equal(result.skip, false, `unexpected skip: ${result.reason}`);
    const { input } = result;
    assert.equal(input.date, day);
    assert.equal(input.stats.length, 3);
    assert.equal(input.tradeoff.label, 'Context:');
    assert.equal(input.tradeoff.charts, undefined);
    for (const st of input.stats) assert.ok(lead.summary.includes(st.value), `${st.value} not verbatim`);
    const core = input.tradeoff.text.replace(/\.\.\.$/, '').toLowerCase();
    assert.ok(lead.summary.replace(/\s+/g, ' ').toLowerCase().includes(core), 'callout must be a verbatim summary slice');
    assert.ok(!/[#!]/.test(JSON.stringify(input.stats) + input.tradeoff.text + input.headline));
    assert.ok(!/\s(?:a|an|the|of|and)$/i.test(input.lead_theme), `dangling kicker: ${input.lead_theme}`);
  });
}

test('extractInfographicInput does not treat clock times as ratios', () => {
  const md = `---
title: "AI Synthesis Briefing: December 3, 2026"
date: 2026-12-03
sourcesEvaluated: 3
confidenceScore: 0.8
themes:
  - name: "Schedule Update"
    delta7d: "accelerating"
    summary: "Vendor scheduled a 10:30 UTC launch window with 99.1% uptime and $2.00/M pricing; however rollout limits remain."
    tags: ["EVALUATE"]
    primarySources:
      - title: "Vendor Blog"
        url: "https://example.com/vendor"
---
`;
  const result = extractInfographicInput(md);
  assert.equal(result.skip, true);
  assert.match(result.reason, /insufficient_verified_stats/);
});

test('extractStats matches unit-count tokens verbatim and scores below %/$/x', () => {
  const unitOnly = 'Audit logged 7-day retention, 136-field schema validation, and 153 native system queries in staging.';
  const unitStats = extractStats(unitOnly).map((s) => s.value);
  assert.deepEqual(unitStats.sort(), ['136-field', '153 native system queries', '7-day']);

  const mixed = 'Pipeline hit 94.3% accuracy at $0.028/task and 5x speed over a 7-day audit with 136-field schemas.';
  const mixedStats = extractStats(mixed).map((s) => s.value);
  assert.deepEqual(mixedStats, ['94.3%', '$0.028/task', '5x']);
});

test('extractStats rejects dates, years, version numbers, and bare small counts', () => {
  const noise = 'Alphabet filed an Item 1.05 Form 8-K for a Dec 24-25, 2026 intrusion involving Gemini 4; separately November 3 and 4 saw 2 incidents and 404 errors.';
  assert.deepEqual(extractStats(noise), []);

  const prefixGuard = 'December 24-day window and Gemini 4 models plus version 2 checks should not match.';
  assert.deepEqual(extractStats(prefixGuard), []);
});

test('extractInfographicInput falls back to next qualifying theme in page order', () => {
  const md = `---
title: "AI Synthesis Briefing: December 4, 2026"
date: 2026-12-04
sourcesEvaluated: 3
confidenceScore: 0.8
themes:
  - name: "Lead Without Enough Stats"
    delta7d: "accelerating"
    summary: "Vendor disclosed an Item 1.05 filing covering a 7-day retention window on December 24-25, 2026."
    tags: ["IMPLEMENT"]
    primarySources:
      - title: "Vendor Security"
        url: "https://example.com/security"
  - name: "Second Also Thin"
    delta7d: "accelerating"
    summary: "Cloud provider launched a preview with zero surcharge on December 28, 2026."
    tags: ["IMPLEMENT","EVALUATE"]
    primarySources:
      - title: "Cloud Blog"
        url: "https://example.com/cloud"
  - name: "Third Theme Has Rich Stats"
    delta7d: "accelerating"
    summary: "Benchmarks hit 94.3% accuracy at $0.028/task with 5x throughput; however cold-start latency remains high."
    tags: ["EVALUATE"]
    primarySources:
      - title: "Benchmark Blog"
        url: "https://example.com/bench"
---
`;
  const result = extractInfographicInput(md);
  assert.equal(result.skip, false, `unexpected skip: ${result.reason}`);
  assert.equal(result.input.lead_theme, 'Third Theme Has Rich Stats');
  assert.equal(result.input.source_label, 'Source: Benchmark Blog');
  assert.deepEqual(result.input.stats.map((s) => s.value), ['94.3%', '$0.028/task', '5x']);
});

test('extractInfographicInput skips cleanly when no theme has 3 verified stats', () => {
  const md = `---
title: "AI Synthesis Briefing: December 5, 2026"
date: 2026-12-05
sourcesEvaluated: 2
confidenceScore: 0.8
themes:
  - name: "Thin Lead"
    delta7d: "accelerating"
    summary: "Vendor shipped an Item 1.05 notice for December 24-25, 2026."
    tags: ["IMPLEMENT"]
    primarySources:
      - title: "Vendor"
        url: "https://example.com/1"
  - name: "Thin Second"
    delta7d: "stable"
    summary: "Model updated with 7-day retention only."
    tags: ["EVALUATE"]
    primarySources:
      - title: "Vendor 2"
        url: "https://example.com/2"
---
`;
  const result = extractInfographicInput(md);
  assert.equal(result.skip, true);
  assert.match(result.reason, /insufficient_verified_stats/);
});

test('real briefing 2026-12-30.md falls back to Supermemory Learner-1 theme with verbatim stats', () => {
  const md = fs.readFileSync(path.join(briefingsDir, '2026-12-30.md'), 'utf8');
  const fm = parseBriefingFrontmatter(md);
  const supermemory = fm.themes.find((t) => /Supermemory/i.test(t.name));
  assert.ok(supermemory, 'expected Supermemory theme in 2026-12-30.md');

  const result = extractInfographicInput(md);
  assert.equal(result.skip, false, `unexpected skip: ${result.reason}`);
  assert.equal(result.input.date, '2026-12-30');
  assert.match(result.input.lead_theme, /Supermemory/i);
  assert.equal(result.input.source_label, 'Source: Supermemory');
  assert.equal(result.input.stats.length, 3);
  for (const st of result.input.stats) {
    assert.ok(supermemory.summary.includes(st.value), `${st.value} not verbatim in Supermemory summary`);
  }
  assert.ok(!/\s(?:and|or|the|a|an|of|to|in)\.$/i.test(result.input.headline), `dangling headline: ${result.input.headline}`);
});

test('briefingImageFor returns infographic path when PNG exists and /og.png fallback otherwise', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rl-og-test-'));
  try {
    fs.writeFileSync(path.join(tmp, '2026-12-21.png'), Buffer.from('png'));
    assert.equal(briefingImageFor('2026-12-21', tmp), '/img/briefings/2026-12-21.png');
    assert.equal(briefingImageFor('2026-12-20', tmp), '/og.png');
    assert.equal(briefingImageFor('../escape', tmp), '/og.png');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('briefingInfographicFor reads manifest alt_text, falls back cleanly, and returns null without PNG', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rl-embed-test-'));
  try {
    fs.writeFileSync(path.join(tmp, '2026-12-21.png'), Buffer.from('png'));
    fs.writeFileSync(
      path.join(tmp, '2026-12-21.json'),
      JSON.stringify({ alt_text: 'Manifest alt text for Dec 21.' }),
    );
    const withManifest = briefingInfographicFor('2026-12-21', { leadTheme: 'Gemini Helium', dateLabel: 'Dec 21, 2026' }, tmp);
    assert.deepEqual(withManifest, {
      src: '/img/briefings/2026-12-21.png',
      alt: 'Manifest alt text for Dec 21.',
      width: 1600,
      height: 900,
    });

    fs.writeFileSync(path.join(tmp, '2026-12-22.png'), Buffer.from('png'));
    const withoutManifest = briefingInfographicFor('2026-12-22', { leadTheme: 'Open Models', dateLabel: 'Dec 22, 2026' }, tmp);
    assert.equal(withoutManifest?.src, '/img/briefings/2026-12-22.png');
    assert.equal(withoutManifest?.width, 1600);
    assert.equal(withoutManifest?.height, 900);
    assert.match(withoutManifest?.alt ?? '', /Dec 22, 2026.*Open Models/);

    assert.equal(briefingInfographicFor('2026-12-20', { dateLabel: 'Dec 20, 2026' }, tmp), null);
    assert.equal(briefingInfographicFor('../escape', {}, tmp), null);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
