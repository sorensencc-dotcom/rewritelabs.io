import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile, rm, utimes, open } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { execFile } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);
const ingestHref = pathToFileURL(fileURLToPath(new URL("./ingest.js", import.meta.url))).href;

async function withDir(fn) {
  const dir = await mkdtemp(path.join(os.tmpdir(), "queue-claim-"));
  try {
    return await fn(dir);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

test("two processes: only one claims the same queue file", async () => {
  await withDir(async (dir) => {
    const file = path.join(dir, "item.json");
    await writeFile(file, JSON.stringify({ url: "http://a.test", html: "<p>" }));
    const child = path.join(dir, "claim-child.mjs");
    await writeFile(
      child,
      `import { claimQueueFile } from ${JSON.stringify(ingestHref)};
const r = await claimQueueFile(process.argv[2]);
process.stdout.write(r ? "1" : "0");
`,
    );
    const run = () =>
      execFileAsync(process.execPath, [child, file], { timeout: 10000 }).then(
        (r) => r,
        (err) => ({ stdout: err.stdout || "", stderr: err.stderr || "", failed: true }),
      );
    const [a, b] = await Promise.all([run(), run()]);
    assert.equal(Number(a.stdout) + Number(b.stdout), 1, `${a.stderr || ""}\n${b.stderr || ""}`);
  });
});

test("stale claimed files become claimable again after the ttl", async () => {
  const { loadQueueItems } = await import("./ingest.js");
  await withDir(async (dir) => {
    const claimed = path.join(dir, "item.json.claimed");
    await writeFile(claimed, JSON.stringify({ url: "http://a.test", html: "<p>" }));
    const old = new Date(Date.now() - 2 * 60 * 60 * 1000);
    await utimes(claimed, old, old);
    const items = await loadQueueItems(dir, { now: Date.now(), claimTtlMs: 60 * 60 * 1000 });
    assert.equal(items.length, 1);
    assert.equal(items[0].url, "http://a.test");
  });
});
