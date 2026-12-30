// Extract infographic input JSON from a daily briefing markdown file.
// Usage: node content-site/scripts/infographic/extract.mjs <briefing.md> [--out <input.json>]
//
// Lead theme rule (matches the social lane):
//   First theme with delta7d === "accelerating" AND tag IMPLEMENT or EVALUATE (page order tie-break).
//
// Hard fallback rule:
//   Every rendered number must appear verbatim in the selected theme's summary.
//   If the lead theme cannot produce 3 verified stats (or fails another gate),
//   walk remaining themes in page order and use the first theme that qualifies.
//   If no theme qualifies, exit 0 without writing an output file
//   (stdout prints JSON with { "skip": true, "reason": "..." }).
//
// Tradeoff fallback:
//   Bars template needs a tradeoff sentence. When the lead theme has none, the big-number
//   template still ships: its callout becomes a "Context:" line cut verbatim from the
//   theme summary (so every printed number is still verbatim). No charts are emitted, so
//   render.py always picks big-number.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const FORBIDDEN = ['#', '!'];

// Minimal YAML parser tailored to the exact frontmatter emitted by export-briefing.mjs
// (and hand-authored briefings using the same schema). Avoids external npm dependencies.
function parseScalar(raw) {
  const s = raw.trim();
  if (s === '') return '';
  if (s.startsWith('"') || s.startsWith('[')) {
    try {
      return JSON.parse(s);
    } catch {
      return s.replace(/^"|"$/g, '');
    }
  }
  if (s.startsWith("'") && s.endsWith("'")) {
    return s.slice(1, -1).replace(/''/g, "'");
  }
  if (/^-?\d+(?:\.\d+)?$/.test(s)) return Number(s);
  return s;
}

export function parseBriefingFrontmatter(markdown) {
  const m = markdown.replace(/^\uFEFF/, '').match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!m) throw new Error('missing YAML frontmatter');
  const lines = m[1].split(/\r?\n/);
  const data = { themes: [] };
  let inThemes = false;
  let curTheme = null;
  let inSources = false;
  let curSource = null;

  for (const line of lines) {
    if (!line.trim()) continue;
    const indent = line.match(/^ */)[0].length;
    const trimmed = line.trim();

    if (indent === 0) {
      inThemes = false;
      inSources = false;
      curTheme = null;
      curSource = null;
      if (trimmed === 'themes:') {
        inThemes = true;
        continue;
      }
      const kv = trimmed.match(/^([A-Za-z0-9_]+):\s*(.*)$/);
      if (kv) data[kv[1]] = parseScalar(kv[2]);
      continue;
    }

    if (!inThemes) continue;

    if (indent === 2 && trimmed.startsWith('- ')) {
      curTheme = { tags: [], primarySources: [] };
      data.themes.push(curTheme);
      inSources = false;
      curSource = null;
      const kv = trimmed.slice(2).match(/^([A-Za-z0-9_]+):\s*(.*)$/);
      if (kv) curTheme[kv[1]] = parseScalar(kv[2]);
      continue;
    }

    if (!curTheme) continue;

    if (indent === 4) {
      if (trimmed === 'primarySources:') {
        inSources = true;
        curSource = null;
        continue;
      }
      inSources = false;
      const kv = trimmed.match(/^([A-Za-z0-9_]+):\s*(.*)$/);
      if (kv) curTheme[kv[1]] = parseScalar(kv[2]);
      continue;
    }

    if (inSources && indent === 6 && trimmed.startsWith('- ')) {
      curSource = {};
      curTheme.primarySources.push(curSource);
      const kv = trimmed.slice(2).match(/^([A-Za-z0-9_]+):\s*(.*)$/);
      if (kv) curSource[kv[1]] = parseScalar(kv[2]);
      continue;
    }

    if (inSources && curSource && indent >= 8) {
      const kv = trimmed.match(/^([A-Za-z0-9_]+):\s*(.*)$/);
      if (kv) curSource[kv[1]] = parseScalar(kv[2]);
    }
  }

  return data;
}

export function selectLeadTheme(themes) {
  if (!Array.isArray(themes)) return null;
  for (const theme of themes) {
    if (theme.delta7d !== 'accelerating') continue;
    const tags = Array.isArray(theme.tags) ? theme.tags.map((t) => String(t).toUpperCase()) : [];
    if (tags.includes('IMPLEMENT') || tags.includes('EVALUATE')) return theme;
  }
  return null;
}

function normalizeWs(t) {
  return String(t ?? '').replace(/\s+/g, ' ').trim();
}

function cleanForbidden(text) {
  let out = String(text ?? '').replace(/\s+/g, ' ').trim();
  for (const ch of FORBIDDEN) {
    if (out.includes(ch)) return null;
  }
  return out;
}

function cleanSourceLabel(theme) {
  const first = theme.primarySources?.[0]?.title;
  if (!first) return 'Source: Rewrite Labs Briefing';
  // Prefer concise publisher label ("Google Blog", "Cockroach Labs", etc.)
  const parts = String(first).split(/\s+[—–-]\s+/);
  let label = parts.length > 1 ? parts[parts.length - 1] : parts[0];
  if (label.length > 36) label = parts[0];
  if (label.length > 42) label = label.slice(0, 39).trimEnd() + '...';
  return cleanForbidden(`Source: ${label}`) ?? 'Source: Primary briefing source';
}

function shortThemeName(name) {
  // Trim trailing parentheticals, dash subtitles, or secondary " & ..." clause for crisp kicker text.
  let out = String(name ?? '')
    .replace(/\s*\([^)]*\)\s*/g, ' ')
    .split(/\s+[—–]\s+/)[0]
    .replace(/\s+/g, ' ')
    .trim();
  if (out.length > 38 && out.includes(' & ')) {
    out = out.split(' & ')[0].trim();
  }
  if (out.length > 44) {
    out = out.slice(0, 44).replace(/\s+\S*$/, '').trim();
    // Never end a kicker on a dangling stopword ("... Hand-Build a").
    while (DANGLING_END_RE.test(out)) out = out.replace(DANGLING_END_RE, '').trim();
  }
  return cleanForbidden(out) ?? out.replace(/[# !]+/g, ' ').trim();
}

function splitSentences(text) {
  // Protect common abbreviations and decimal dots before splitting.
  const protectedText = String(text ?? '')
    .replace(/\bvs\./gi, 'vs\u0000')
    .replace(/\bincl\./gi, 'incl\u0000')
    .replace(/\bapprox\./gi, 'approx\u0000')
    .replace(/\bDec\./g, 'Dec\u0000')
    .replace(/\bNov\./g, 'Nov\u0000')
    .replace(/\bSept?\./g, 'Sep\u0000')
    .replace(/\b(\d)\.(\d)/g, '$1\u0001$2');
  return protectedText
    .split(/(?<=[.?;])\s+/)
    .map((s) => s.replaceAll('\u0000', '.').replaceAll('\u0001', '.').trim())
    .filter(Boolean);
}

// Unit nouns eligible for number+unit count stats (scored below %/$/x/ratio/comma/KMB).
const UNIT_COUNT_NOUNS = [
  'day', 'days', 'hour', 'hours', 'hr', 'hrs', 'minute', 'minutes', 'min', 'mins',
  'second', 'seconds', 'sec', 'secs', 'week', 'weeks', 'month', 'months', 'year', 'years',
  'field', 'fields', 'query', 'queries', 'question', 'questions',
  'line', 'lines', 'file', 'files', 'node', 'nodes', 'step', 'steps', 'turn', 'turns',
  'tool', 'tools', 'agent', 'agents', 'model', 'models', 'layer', 'layers',
  'param', 'params', 'parameter', 'parameters', 'pod', 'pods', 'worker', 'workers',
  'token', 'tokens', 'word', 'words', 'char', 'chars', 'character', 'characters',
  'byte', 'bytes', 'entry', 'entries', 'record', 'records', 'row', 'rows', 'table', 'tables',
  'endpoint', 'endpoints', 'server', 'servers', 'instance', 'instances',
  'gpu', 'gpus', 'cpu', 'cpus', 'core', 'cores', 'session', 'sessions',
  'user', 'users', 'customer', 'customers', 'repo', 'repos', 'repository', 'repositories',
  'commit', 'commits', 'pr', 'prs', 'issue', 'issues',
  'benchmark', 'benchmarks', 'eval', 'evals', 'evaluation', 'evaluations',
  'check', 'checks', 'test', 'tests', 'task', 'tasks', 'result', 'results',
  'declaration', 'declarations', 'theorem', 'theorems', 'proof', 'proofs',
  'sandbox', 'sandboxes', 'operation', 'operations', 'mode', 'modes',
  'identity', 'identities', 'signal', 'signals', 'source', 'sources',
  'gb', 'tb', 'mb', 'kb', 'ms', 'ns',
].join('|');

// Reject unit-count matches immediately preceded by version/document/month identifiers.
const NON_STAT_PREFIX_RE = /\b(?:item|form|section|part|chapter|phase|tier|version|gemini|gpt|claude|llama|qwen|mistral|opus|sonnet|haiku|jan|january|feb|february|mar|march|apr|april|may|jun|june|jul|july|aug|august|sep|sept|september|oct|october|nov|november|dec|december)\s+$/i;

// High-signal quantitative token patterns, ordered by visual prominence.
// Every match is extracted verbatim from theme.summary.
const STAT_PATTERNS = [
  { re: /(?:>=|<=|>|<|~|\+|-)?\d+(?:[.,]\d+)?(?:\s*[–-]\s*\d+(?:[.,]\d+)?)?%/g, score: 100 },
  { re: /~?\$\d+(?:[.,]\d+)?(?:[KMB]|\/(?:M|task|issue|mo|month))?/g, score: 92 },
  { re: /\b\d+(?:[.,]\d+)?x\+?/g, score: 88 },
  // Only match ratios like "8:1 ratio" / "8:1 agent-to-employee" so times like "10:30" never match.
  { re: /\b\d+:\d+(?=\s+(?:ratio|agent|employee|team|human|engineer|developer))/gi, score: 82 },
  { re: /\b\d+(?:,\d{3})+\b/g, score: 74 },
  { re: /\b\d+(?:\.\d+)?[KMB]\b/gi, score: 70 },
  // Hyphenated unit-count tokens like "7-day", "136-field", "14-month".
  { re: new RegExp(`\\b\\d+(?:\\.\\d+)?-(?:${UNIT_COUNT_NOUNS})\\b`, 'gi'), score: 58, maxLen: 24, isUnitCount: true },
  // Spaced unit-count tokens like "153 native system queries", "132 GB", "50 search results".
  // Modifiers are restricted to lowercase words so titles/dates/versions never match.
  { re: new RegExp(`\\b\\d+(?:,\\d{3})*(?:\\.\\d+)?(?:\\s+[a-z][a-z-]{1,14}){0,2}\\s+(?:${UNIT_COUNT_NOUNS})\\b`, 'g'), score: 54, maxLen: 28, isUnitCount: true },
];

const DANGLING_END_RE = /\s+(?:on|at|of|in|to|and|or|the|a|an|for|with|by|from|vs|as|that|is|are|was|were)$/i;

function isSafeCaption(snippet) {
  if (!snippet) return false;
  if (/^[\d\s.,;:–—/+-]+$/.test(snippet)) return false;
  const alphaWords = snippet.match(/[A-Za-z]{2,}/g) ?? [];
  if (alphaWords.length < 1) return false;
  if (DANGLING_END_RE.test(snippet)) return false;
  return true;
}

function extractCaptionAround(sentence, start, end) {
  const afterClause = sentence.slice(end).replace(/^[\s,;:–—-]+/, '').split(/[,;()]/)[0].trim();
  const beforeClause = sentence.slice(0, start).replace(/[\s,;:–—-]+$/, '').split(/[,;()]/).pop().trim();
  const beforeWords = beforeClause.split(/\s+/).filter(Boolean);
  const afterWords = afterClause.split(/\s+/).filter(Boolean);

  let snippet = '';
  if (afterWords.length >= 2) {
    snippet = afterWords.slice(0, 6).join(' ').replace(/[.,;:]+$/, '');
  } else if (beforeWords.length >= 2) {
    snippet = beforeWords.slice(-5).join(' ').replace(/[.,;:]+$/, '');
  }
  snippet = snippet.replace(/[()]/g, '').replace(/\s+/g, ' ').trim();
  if (snippet.length > 48) {
    snippet = snippet.slice(0, 48).replace(/\s+\S*$/, '').trim();
  }
  // Strip any dangling trailing stopword rather than showing a truncated phrase.
  while (DANGLING_END_RE.test(snippet)) {
    snippet = snippet.replace(DANGLING_END_RE, '').trim();
  }
  const cleaned = cleanForbidden(snippet);
  if (!isSafeCaption(cleaned)) return 'reported in briefing';
  return cleaned;
}

function inferEyebrow(sentence, token) {
  const lower = sentence.toLowerCase();
  if (/\$[\d.]+\/m/.test(token.toLowerCase()) || /price|pricing|cost/.test(lower)) return 'Pricing & Cost';
  if (/hallucination|revert|cancel|error|injection|fail/.test(lower)) return 'Reliability';
  if (/context|window/.test(lower)) return 'Context';
  if (/faster|speed|latency|time/.test(lower)) return 'Speed';
  if (/accuracy|bench|index|agreement|pass@/.test(lower)) return 'Benchmark';
  if (/output|effort|coding|merged|pr/.test(lower)) return 'Key Signal';
  return 'Verified Metric';
}

export function extractStats(summary) {
  const sentences = splitSentences(summary);
  const candidates = [];
  const seenValues = new Set();

  for (let sIdx = 0; sIdx < sentences.length; sIdx++) {
    const sent = sentences[sIdx];
    // Skip pure source-list attribution sentence if it only has newsletter dates.
    if (/^Surfaced by\b/i.test(sent) && !/[%$x]/i.test(sent)) continue;

    for (const { re, score, maxLen = 14, isUnitCount = false } of STAT_PATTERNS) {
      re.lastIndex = 0;
      let match;
      while ((match = re.exec(sent)) !== null) {
        const token = match[0].trim();
        // Skip bare date years / trivial tokens.
        if (/^(?:19|20)\d{2}$/.test(token)) continue;
        if (/^40[0-9]$/.test(token)) continue;
        if (token.length > maxLen) continue;
        if (FORBIDDEN.some((ch) => token.includes(ch))) continue;
        if (isUnitCount) {
          const prefixSlice = sent.slice(Math.max(0, match.index - 20), match.index);
          if (NON_STAT_PREFIX_RE.test(prefixSlice)) continue;
          // Reject tokens starting with a year (e.g. "2026 sources").
          if (/^(?:19|20)\d{2}\b/.test(token)) continue;
        }
        // Must exist verbatim in summary.
        if (!summary.includes(token)) continue;
        const normKey = token.toLowerCase();
        if (seenValues.has(normKey)) continue;

        const caption = extractCaptionAround(sent, match.index, match.index + match[0].length, token);
        if (!caption) continue;

        const beforeSlice = sent.slice(Math.max(0, match.index - 10), match.index).toLowerCase();
        const isPercentile = /\b(?:top|bottom)\s+$/.test(beforeSlice);
        const bonus = ((token.startsWith('>') || token.startsWith('+')) ? 6 : 0) + (isPercentile ? -25 : 0);
        const sentenceBonus = Math.max(0, 10 - sIdx * 2);
        candidates.push({
          value: token,
          caption,
          eyebrow: inferEyebrow(sent, token),
          sentence: sent,
          score: score + bonus + sentenceBonus,
          order: candidates.length,
        });
        seenValues.add(normKey);
      }
    }
  }

  // Prefer diversity across numbers (don't pick both "$1.50/M" and "$7.50/M" unless needed;
  // actually pick top 3 distinct high-signal stats, keeping hero stat the strongest).
  candidates.sort((a, b) => b.score - a.score || a.order - b.order);

  const picked = [];
  for (const c of candidates) {
    if (picked.length === 3) break;
    // Skip if this token is strictly contained in an already-picked token.
    if (picked.some((p) => p.value.includes(c.value) || c.value.includes(p.value))) continue;
    picked.push(c);
  }
  return picked;
}

const TRADEOFF_RE = /\b(?:hallucination|however|skeptical|tradeoff|trade-off|circuit-breaker|backlog|caveat|independent\s+analysis|declining|drawback|downside|cost\s+per\s+task|at\s+the\s+expense|while\s+noting)\b|,\s+but\s+(?:one-third|only|still|also|its|it|they|some|most)\b/i;

function parseNum(tok) {
  const cleaned = String(tok).replace(/[~,$+><%x]/gi, '');
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

function detectUnit(tok) {
  if (tok.includes('%')) return '%';
  if (tok.includes('$')) return '$';
  if (/x$/i.test(tok)) return 'x';
  return '';
}

export function extractPairedCharts(text) {
  const charts = [];
  const patterns = [
    // e.g. "hallucination from 8% to 18%" or "from 4.9x in May to 8.1x in November"
    {
      re: /([A-Za-z][A-Za-z\s-]{2,28}?)\s+from\s+(~?\$?\d+(?:\.\d+)?(?:%|x)?)\b[^.;,]{0,24}\bto\s+(~?\$?\d+(?:\.\d+)?(?:%|x)?)/gi,
      labelA: 'before',
      labelB: 'after',
    },
    // e.g. "$3.80/task vs. $2.28" or "1.3% (vs. 3.7%)"
    {
      re: /([A-Za-z][A-Za-z\s-]{2,24}?)\s+(?:to\s+)?(~?\$?\d+(?:\.\d+)?(?:%|x)?)(?:\/task)?\s*\(?\s*vs\.?\s+(~?\$?\d+(?:\.\d+)?(?:%|x)?)/gi,
      labelA: 'alt',
      labelB: 'base',
    },
  ];

  for (const { re, labelA, labelB } of patterns) {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(text)) !== null) {
      if (charts.length >= 2) break;
      const rawTitle = m[1].trim().replace(/^(?:and|with|that|pushes|drops|widened|cut|on|at)\s+/i, '');
      const valA = m[2].trim();
      const valB = m[3].trim();
      if (detectUnit(valA) !== detectUnit(valB) || !detectUnit(valA)) continue;
      if (FORBIDDEN.some((ch) => rawTitle.includes(ch) || valA.includes(ch) || valB.includes(ch))) continue;
      const numA = parseNum(valA);
      const numB = parseNum(valB);
      if (numA === null || numB === null || numA === numB) continue;
      const title = rawTitle.charAt(0).toUpperCase() + rawTitle.slice(1);
      if (title.length < 3 || title.length > 36) continue;
      if (charts.some((c) => c.title.toLowerCase() === title.toLowerCase())) continue;

      const isWorseB = numB > numA;
      charts.push({
        title,
        bars: [
          { tag: labelA, value: valA, numeric: numA, tone: isWorseB ? 'muted' : 'cool' },
          { tag: labelB, value: valB, numeric: numB, tone: isWorseB ? 'bad' : 'muted' },
        ],
      });
    }
  }
  return charts;
}

export function extractTradeoff(summary) {
  const sentences = splitSentences(summary);
  for (const sent of sentences) {
    if (!TRADEOFF_RE.test(sent)) continue;
    let text = sent.replace(/^Independent analysis flags that\s+/i, '').replace(/\.$/, '').trim();
    if (text.length > 180) {
      const clause = text.split(/[;]/)[0].trim();
      text = (clause.length >= 40 && clause.length <= 180)
        ? clause
        : text.slice(0, 177).replace(/\s+\S*$/, '').trim() + '...';
    }
    const clean = cleanForbidden(text);
    if (!clean) continue;
    const charts = extractPairedCharts(sent);
    return { label: 'Tradeoff:', text: clean, charts };
  }
  return null;
}

const CONTEXT_CAP = 180;
const CONTRAST_RE = /\b(?:though|while|despite|but|amid|backlash|struggling|trailing|however|skeptic\w*|restrict\w*)\b/i;

// Split into clauses at top-level ", ", "; " and em-dashes (not inside parentheses).
function splitClauses(sentence) {
  const clauses = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < sentence.length; i++) {
    const ch = sentence[i];
    if (ch === '(') depth++;
    else if (ch === ')') depth = Math.max(0, depth - 1);
    else if (depth === 0 && ((ch === ',' || ch === ';') && sentence[i + 1] === ' ')) {
      clauses.push(sentence.slice(start, i + 1));
      start = i + 2;
    } else if (depth === 0 && ch === '\u2014') {
      clauses.push(sentence.slice(start, i));
      start = i + 1;
    }
  }
  if (start < sentence.length) clauses.push(sentence.slice(start));
  return clauses.map((c) => c.trim()).filter(Boolean);
}

// Fallback callout for themes without a tradeoff sentence: a contiguous slice of the
// summary (never reworded), preferring the clause that carries a contrast/limitation.
export function extractContext(summary) {
  const sentences = splitSentences(summary).filter((s) => !/^Surfaced by\b[^,]*\.$/i.test(s));
  const join = (clauses) => clauses.join(' ').replace(/[\s,;:\u2014-]+$/, '').trim();
  const finish = (raw, truncated) => {
    let text = raw.replace(/\.$/, '').trim();
    text = text.charAt(0).toUpperCase() + text.slice(1);
    if (truncated) text += '...';
    return text;
  };
  const ordered = [];
  for (const sent of sentences) {
    const clauses = splitClauses(sent);
    const idx = clauses.findIndex((c) => CONTRAST_RE.test(c));
    ordered.push({ sent, clauses, idx });
  }
  const candidates = [...ordered.filter((o) => o.idx !== -1), ...ordered.filter((o) => o.idx === -1)];
  for (const { sent, clauses, idx } of candidates) {
    let lo = Math.max(idx, 0);
    let hi = Math.max(idx, 0);
    if (join(clauses.slice(lo, hi + 1)).length > CONTEXT_CAP) continue;
    while (hi + 1 < clauses.length && join(clauses.slice(lo, hi + 2)).length <= CONTEXT_CAP) hi++;
    while (idx !== -1 && lo > 0 && join(clauses.slice(lo - 1, hi + 1)).length <= CONTEXT_CAP) lo--;
    if (idx === -1) { lo = 0; }
    const slice = join(clauses.slice(lo, hi + 1));
    const clean = cleanForbidden(finish(slice, idx === -1 && hi < clauses.length - 1));
    if (clean && slice.length >= 30) return { label: 'Context:', text: clean, charts: [], fallback: true, sentence: sent };
  }
  // No clause-sized slice fits: word-truncate the first substantive sentence.
  const first = sentences[0];
  if (!first) return null;
  const cut = first.slice(0, CONTEXT_CAP - 3).replace(/[\s,;:\u2014-]*\S*$/, '').trim();
  const clean = cleanForbidden(finish(cut, true));
  return clean && cut.length >= 30 ? { label: 'Context:', text: clean, charts: [], fallback: true, sentence: first } : null;
}

function formatDateDisplay(dateStr) {
  const d = new Date(`${dateStr}T12:00:00Z`);
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${days[d.getUTCDay()]} ${months[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`;
}

function extractThemeInput(theme, date) {
  const summary = String(theme.summary ?? '');
  const stats = extractStats(summary);
  if (stats.length < 3) {
    return {
      skip: true,
      reason: `insufficient_verified_stats: found ${stats.length}, need 3`,
      lead_theme: theme.name,
    };
  }

  // Prefer a real tradeoff; otherwise ship big-number with a verbatim Context callout.
  const tradeoff = extractTradeoff(summary) ?? extractContext(summary);
  if (!tradeoff) {
    return {
      skip: true,
      reason: 'no_verified_tradeoff_or_context_found',
      lead_theme: theme.name,
    };
  }
  // The callout must be a verbatim slice of the summary (ellipsis aside) so no unverified number is printed.
  const calloutCore = tradeoff.text.replace(/\.\.\.$/, '');
  if (tradeoff.fallback && !normalizeWs(summary).toLowerCase().includes(normalizeWs(calloutCore).toLowerCase())) {
    return { skip: true, reason: 'context_not_verbatim', lead_theme: theme.name };
  }

  // Final hard check: every stat value and every tradeoff chart bar value must exist verbatim in theme.summary.
  const chartValues = (tradeoff.charts ?? []).flatMap((c) => c.bars.map((b) => String(b.value)));
  const verifiedSubstrings = [...new Set([...stats.map((s) => s.value), ...chartValues])];
  for (const val of verifiedSubstrings) {
    if (!summary.includes(val)) {
      return {
        skip: true,
        reason: `verbatim_check_failed: ${val}`,
        lead_theme: theme.name,
      };
    }
  }

  const leadShort = shortThemeName(theme.name);
  const hero = stats[0];
  let headline = `${leadShort}: ${hero.value} ${hero.caption}`.replace(/\.$/, '');
  if (headline.length > 78) {
    headline = headline.slice(0, 75).replace(/\s+\S*$/, '').trim();
    while (DANGLING_END_RE.test(headline)) headline = headline.replace(DANGLING_END_RE, '').trim();
  }
  headline = headline + '.';
  const cleanHeadline = cleanForbidden(headline);
  if (!cleanHeadline) {
    return { skip: true, reason: 'forbidden_char_in_headline', lead_theme: theme.name };
  }

  const input = {
    date,
    date_display: formatDateDisplay(date),
    lead_theme: leadShort,
    headline: cleanHeadline,
    headline_highlight: hero.value,
    stats: stats.map((s) => ({
      eyebrow: s.eyebrow,
      value: s.value,
      caption: s.caption,
    })),
    secondary: [],
    tradeoff: {
      label: tradeoff.label,
      text: tradeoff.text,
      ...(tradeoff.charts.length > 0 ? { charts: tradeoff.charts } : {}),
    },
    ...(tradeoff.fallback ? { callout_source: 'summary_context' } : {}),
    source_label: cleanSourceLabel(theme),
    briefing_url: `https://rewritelabs.io/ai-news-feed/${date}/`,
    footer_line: 'rewritelabs.io/ai-news-feed',
    verified_substrings: verifiedSubstrings,
    forbidden_chars: FORBIDDEN,
  };

  return { skip: false, input };
}

export function extractInfographicInput(markdown) {
  const fm = parseBriefingFrontmatter(markdown);
  const date = typeof fm.date === 'string' ? fm.date : '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return { skip: true, reason: 'missing_or_invalid_date' };
  }

  const themes = Array.isArray(fm.themes) ? fm.themes : [];
  const lead = selectLeadTheme(themes);
  if (!lead) {
    return { skip: true, reason: 'no_accelerating_implement_or_evaluate_theme' };
  }

  // Try the lead theme first; if it lacks 3 verified stats (or fails another gate),
  // walk the remaining themes in page order and use the first one that qualifies.
  const candidates = [lead, ...themes.filter((t) => t !== lead)];
  let firstSkip = null;
  for (const theme of candidates) {
    const res = extractThemeInput(theme, date);
    if (!res.skip) return res;
    if (!firstSkip) firstSkip = res;
  }

  return firstSkip ?? { skip: true, reason: 'no_qualifying_theme', lead_theme: lead.name };
}

function main() {
  const args = process.argv.slice(2);
  const briefingPath = args[0];
  const outIdx = args.indexOf('--out');
  const outPath = outIdx !== -1 ? args[outIdx + 1] : null;

  if (!briefingPath) {
    console.error('usage: extract.mjs <briefing.md> [--out <input.json>]');
    process.exit(2);
  }

  const markdown = fs.readFileSync(briefingPath, 'utf8');
  const result = extractInfographicInput(markdown);

  if (result.skip) {
    console.log(JSON.stringify(result));
    process.exit(0);
  }

  if (outPath) {
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, JSON.stringify(result.input, null, 2) + '\n', 'utf8');
  }
  console.log(JSON.stringify({ skip: false, date: result.input.date, lead_theme: result.input.lead_theme, stats: result.input.stats.map((s) => s.value), charts: result.input.tradeoff.charts?.length ?? 0, out: outPath }));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main();
}
