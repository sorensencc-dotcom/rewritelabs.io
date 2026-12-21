// Fail-closed PR scope verifier for daily briefing PRs.
// Shared by BOTH publish-briefing.yml and auto-merge-briefing.yml so policies
// can never drift or disagree.
//
// Usage:
//   node content-site/scripts/infographic/verify-pr-scope.mjs \
//     --date YYYY-MM-DD --base origin/main --head HEAD [--repo <dir>]
//
// Allowed change sets (exact match, nothing else, no renames, no symlinks):
//   1. Text-only:
//        content-site/src/content/briefings/<date>.md  (A|M, mode 100644)
//   2. Briefing + infographic pair:
//        content-site/src/content/briefings/<date>.md  (A|M, mode 100644)
//        website/img/briefings/<date>.png              (A|M, mode 100644, valid PNG 1600x900)
//        website/img/briefings/<date>.json             (A|M, mode 100644, status=="ready", sha256 matches PNG)

import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const EXPECTED_W = 1600;
const EXPECTED_H = 900;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Parse `git diff --raw --no-renames -z <base>...<head>` output into structured records.
 * Format per entry: ":<oldMode> <newMode> <oldSha> <newSha> <status>\0<path>\0"
 */
export function parseRawDiffZ(buf) {
  const text = Buffer.isBuffer(buf) ? buf.toString('utf8') : String(buf);
  const parts = text.split('\0').filter((s) => s.length > 0);
  const entries = [];
  for (let i = 0; i < parts.length; i += 2) {
    const meta = parts[i];
    const filePath = parts[i + 1];
    if (!meta?.startsWith(':') || filePath === undefined) {
      throw new Error(`malformed git diff --raw entry: ${JSON.stringify(meta)}`);
    }
    const [oldMode, newMode, oldSha, newSha, status] = meta.slice(1).split(' ');
    entries.push({ oldMode, newMode, oldSha, newSha, status, path: filePath });
  }
  return entries;
}

export function validatePngBytes(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 24) {
    return 'PNG buffer is too short (<24 bytes)';
  }
  if (!buf.subarray(0, 8).equals(PNG_SIGNATURE)) {
    return 'PNG magic bytes mismatch';
  }
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  if (width !== EXPECTED_W || height !== EXPECTED_H) {
    return `PNG dimensions ${width}x${height} do not match expected ${EXPECTED_W}x${EXPECTED_H}`;
  }
  return null;
}

export function validateManifest(manifestBuf, pngBuf, date) {
  let manifest;
  try {
    manifest = JSON.parse(manifestBuf.toString('utf8'));
  } catch (err) {
    return `manifest JSON invalid: ${err.message}`;
  }
  if (!manifest || typeof manifest !== 'object') return 'manifest must be a JSON object';
  if (manifest.status !== 'ready') return `manifest status is "${manifest.status}", expected "ready"`;
  if (manifest.date !== date) return `manifest date "${manifest.date}" does not match "${date}"`;
  if (manifest.asset_file !== `${date}.png`) {
    return `manifest asset_file "${manifest.asset_file}" does not match "${date}.png"`;
  }
  const actualSha = crypto.createHash('sha256').update(pngBuf).digest('hex');
  if (manifest.sha256 !== actualSha) {
    return `manifest sha256 "${manifest.sha256}" does not match actual PNG sha256 "${actualSha}"`;
  }
  return null;
}

/**
 * Pure verification of parsed diff entries + optional blob loader for PNG/JSON verification.
 */
export function verifyScopeEntries(date, entries, readBlob) {
  if (!DATE_RE.test(date)) {
    return { ok: false, error: `invalid date "${date}" (expected YYYY-MM-DD)` };
  }
  if (!Array.isArray(entries) || entries.length === 0) {
    return { ok: false, error: 'diff is empty; expected briefing markdown file' };
  }

  const mdPath = `content-site/src/content/briefings/${date}.md`;
  const pngPath = `website/img/briefings/${date}.png`;
  const jsonPath = `website/img/briefings/${date}.json`;

  const paths = entries.map((e) => e.path).sort();
  const expectedTextOnly = [mdPath];
  const expectedWithImg = [mdPath, pngPath, jsonPath].sort();

  const matchesTextOnly = JSON.stringify(paths) === JSON.stringify(expectedTextOnly);
  const matchesWithImg = JSON.stringify(paths) === JSON.stringify(expectedWithImg);
  if (!matchesTextOnly && !matchesWithImg) {
    return {
      ok: false,
      error: `disallowed file set: [${paths.join(', ')}]. Expected [${expectedTextOnly.join(', ')}] OR [${expectedWithImg.join(', ')}]`,
    };
  }

  for (const e of entries) {
    if (e.status !== 'A' && e.status !== 'M') {
      return { ok: false, error: `disallowed git status "${e.status}" on ${e.path} (only A or M allowed)` };
    }
    if (e.newMode !== '100644') {
      return { ok: false, error: `disallowed file mode "${e.newMode}" on ${e.path} (only regular file 100644 allowed; symlinks/executables rejected)` };
    }
  }

  if (matchesWithImg && typeof readBlob === 'function') {
    const pngBuf = readBlob(pngPath);
    const pngErr = validatePngBytes(pngBuf);
    if (pngErr) return { ok: false, error: `${pngPath}: ${pngErr}` };

    const jsonBuf = readBlob(jsonPath);
    const manErr = validateManifest(jsonBuf, pngBuf, date);
    if (manErr) return { ok: false, error: `${jsonPath}: ${manErr}` };
  }

  return {
    ok: true,
    mode: matchesWithImg ? 'briefing-with-infographic' : 'briefing-text-only',
    files: paths,
  };
}

export function verifyGitPrScope({ date, base, head, repo = process.cwd() }) {
  const raw = execFileSync(
    'git',
    ['diff', '--raw', '--no-renames', '-z', `${base}...${head}`],
    { cwd: repo, maxBuffer: 10 * 1024 * 1024, windowsHide: true },
  );
  const entries = parseRawDiffZ(raw);
  const readBlob = (relPath) =>
    execFileSync('git', ['show', `${head}:${relPath}`], {
      cwd: repo,
      maxBuffer: 20 * 1024 * 1024,
      windowsHide: true,
    });
  return verifyScopeEntries(date, entries, readBlob);
}

function getArg(args, name, fallback = null) {
  const idx = args.indexOf(name);
  return idx !== -1 && idx + 1 < args.length ? args[idx + 1] : fallback;
}

function main() {
  const args = process.argv.slice(2);
  const date = getArg(args, '--date');
  const base = getArg(args, '--base', 'origin/main');
  const head = getArg(args, '--head', 'HEAD');
  const repo = getArg(args, '--repo', process.cwd());

  if (!date) {
    console.error('usage: verify-pr-scope.mjs --date YYYY-MM-DD [--base origin/main] [--head HEAD] [--repo <dir>]');
    process.exit(2);
  }

  try {
    const result = verifyGitPrScope({ date, base, head, repo });
    console.log(JSON.stringify(result));
    process.exit(result.ok ? 0 : 1);
  } catch (err) {
    console.error(JSON.stringify({ ok: false, error: err.message }));
    process.exit(1);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main();
}
