import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { verifyGitPrScope, verifyScopeEntries } from '../scripts/infographic/verify-pr-scope.mjs';

// A git hook in a linked worktree exports GIT_DIR and GIT_INDEX_FILE, which override `cwd`. Left set, the
// temp-repo commands below run against the real repository: they commit, switch branch and rewrite its config.
for (const key of Object.keys(process.env)) {
  if (key.startsWith('GIT_')) delete process.env[key];
}

const DATE = '2026-12-21';
const MD = `content-site/src/content/briefings/${DATE}.md`;
const PNG = `website/img/briefings/${DATE}.png`;
const JSON_PATH = `website/img/briefings/${DATE}.json`;

function makePng(width = 1600, height = 900) {
  const buf = Buffer.alloc(32);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(buf, 0);
  buf.writeUInt32BE(13, 8);
  buf.write('IHDR', 12, 'ascii');
  buf.writeUInt32BE(width, 16);
  buf.writeUInt32BE(height, 20);
  return buf;
}

function makeManifest(pngBuf, overrides = {}) {
  return Buffer.from(
    JSON.stringify({
      date: DATE,
      asset_file: `${DATE}.png`,
      status: 'ready',
      sha256: crypto.createHash('sha256').update(pngBuf).digest('hex'),
      alt_text: 'Daily briefing infographic',
      ...overrides,
    }),
    'utf8',
  );
}

function withTempRepo(fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rl-scope-'));
  const git = (args) =>
    execFileSync('git', args, { cwd: dir, encoding: 'utf8', windowsHide: true }).trim();
  try {
    git(['init', '--template=', '-b', 'main']);
    git(['config', 'user.email', 'test@example.com']);
    git(['config', 'user.name', 'Test User']);
    fs.mkdirSync(path.join(dir, 'content-site/src/content/briefings'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'content-site/src/content/briefings/2026-12-20.md'), 'old\n');
    git(['add', '.']);
    git(['commit', '-m', 'base']);
    git(['checkout', '-b', `briefing/${DATE}`]);
    fn({ dir, git });
  } finally {
    // Windows can hold a fresh git object open for a moment (EPERM), so retry.
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
}

function writeRel(dir, rel, content) {
  const full = path.join(dir, rel);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content);
}

test('allowlist passes for md-only briefing PR', () => {
  withTempRepo(({ dir, git }) => {
    writeRel(dir, MD, 'new briefing\n');
    git(['add', MD]);
    git(['commit', '-m', 'md only']);
    const res = verifyGitPrScope({ date: DATE, base: 'main', head: 'HEAD', repo: dir });
    assert.equal(res.ok, true);
    assert.equal(res.mode, 'briefing-text-only');
  });
});

test('allowlist passes for md + valid png + matching json manifest', () => {
  withTempRepo(({ dir, git }) => {
    const png = makePng(1600, 900);
    const man = makeManifest(png);
    writeRel(dir, MD, 'new briefing\n');
    writeRel(dir, PNG, png);
    writeRel(dir, JSON_PATH, man);
    git(['add', MD, PNG, JSON_PATH]);
    git(['commit', '-m', 'md + png + json']);
    const res = verifyGitPrScope({ date: DATE, base: 'main', head: 'HEAD', repo: dir });
    assert.equal(res.ok, true);
    assert.equal(res.mode, 'briefing-with-infographic');
  });
});

test('allowlist rejects extra unrelated file', () => {
  withTempRepo(({ dir, git }) => {
    writeRel(dir, MD, 'new briefing\n');
    writeRel(dir, 'README.md', 'tampered\n');
    git(['add', MD, 'README.md']);
    git(['commit', '-m', 'extra file']);
    const res = verifyGitPrScope({ date: DATE, base: 'main', head: 'HEAD', repo: dir });
    assert.equal(res.ok, false);
    assert.match(res.error, /disallowed file set/);
  });
});

test('allowlist rejects missing json manifest when png is present', () => {
  withTempRepo(({ dir, git }) => {
    writeRel(dir, MD, 'new briefing\n');
    writeRel(dir, PNG, makePng());
    git(['add', MD, PNG]);
    git(['commit', '-m', 'missing json']);
    const res = verifyGitPrScope({ date: DATE, base: 'main', head: 'HEAD', repo: dir });
    assert.equal(res.ok, false);
    assert.match(res.error, /disallowed file set/);
  });
});

test('allowlist rejects wrong date in png/json paths', () => {
  withTempRepo(({ dir, git }) => {
    const png = makePng();
    writeRel(dir, MD, 'new briefing\n');
    writeRel(dir, 'website/img/briefings/2026-12-20.png', png);
    writeRel(dir, 'website/img/briefings/2026-12-20.json', makeManifest(png, { date: '2026-12-20', asset_file: '2026-12-20.png' }));
    git(['add', '.']);
    git(['commit', '-m', 'wrong date']);
    const res = verifyGitPrScope({ date: DATE, base: 'main', head: 'HEAD', repo: dir });
    assert.equal(res.ok, false);
    assert.match(res.error, /disallowed file set/);
  });
});

test('allowlist rejects rename hiding a deletion (--no-renames)', () => {
  withTempRepo(({ dir, git }) => {
    git(['mv', 'content-site/src/content/briefings/2026-12-20.md', MD]);
    git(['commit', '-m', 'rename']);
    const res = verifyGitPrScope({ date: DATE, base: 'main', head: 'HEAD', repo: dir });
    assert.equal(res.ok, false);
    assert.match(res.error, /disallowed file set/);
  });
});

test('allowlist rejects symlink (mode 120000) at png path', () => {
  withTempRepo(({ dir, git }) => {
    const png = makePng();
    const man = makeManifest(png);
    writeRel(dir, MD, 'new briefing\n');
    writeRel(dir, JSON_PATH, man);
    const targetSha = execFileSync('git', ['hash-object', '-w', '--stdin'], {
      cwd: dir,
      input: '/etc/passwd',
      encoding: 'utf8',
      windowsHide: true,
    }).trim();
    git(['update-index', '--add', '--cacheinfo', `120000,${targetSha},${PNG}`]);
    git(['add', MD, JSON_PATH]);
    git(['commit', '-m', 'symlink png']);
    const res = verifyGitPrScope({ date: DATE, base: 'main', head: 'HEAD', repo: dir });
    assert.equal(res.ok, false);
    assert.match(res.error, /120000/);
  });
});

test('allowlist rejects invalid PNG magic bytes and non-ready manifest', () => {
  const badPng = Buffer.from('not a png at all, sorry!!!!!!!!');
  const entries = [
    { status: 'A', newMode: '100644', path: MD },
    { status: 'A', newMode: '100644', path: PNG },
    { status: 'A', newMode: '100644', path: JSON_PATH },
  ];
  const resBadPng = verifyScopeEntries(DATE, entries, (p) =>
    p === PNG ? badPng : makeManifest(badPng),
  );
  assert.equal(resBadPng.ok, false);
  assert.match(resBadPng.error, /magic bytes/);

  const goodPng = makePng();
  const resNotReady = verifyScopeEntries(DATE, entries, (p) =>
    p === PNG ? goodPng : makeManifest(goodPng, { status: 'failed' }),
  );
  assert.equal(resNotReady.ok, false);
  assert.match(resNotReady.error, /status/);

  const resBadSha = verifyScopeEntries(DATE, entries, (p) =>
    p === PNG ? goodPng : makeManifest(goodPng, { sha256: 'deadbeef' }),
  );
  assert.equal(resBadSha.ok, false);
  assert.match(resBadSha.error, /sha256/);
});
