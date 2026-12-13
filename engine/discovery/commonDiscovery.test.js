import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile, readFile, mkdir } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { pathToFileURL } from "node:url";

const execFileAsync = promisify(execFile);

test("two processes: both domain appends survive without duplicates", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "feeds-"));
  const feeds = path.join(dir, "feeds");
  await mkdir(feeds);
  await writeFile(path.join(feeds, "domains.txt"), "");
  const child = path.join(dir, "child.mjs");
  const href = pathToFileURL(path.resolve("engine/discovery/commonDiscovery.js")).href;
  await writeFile(
    child,
    `import { appendDomainsToFeeds } from ${JSON.stringify(href)};
const feedsDir = process.argv[2];
const domain = process.argv[3];
const r = await appendDomainsToFeeds(new Set([domain, "shared.test"]), feedsDir);
process.stdout.write(String(r.added));
`,
  );
  const run = (domain) =>
    execFileAsync(process.execPath, [child, feeds, domain], { timeout: 10000 }).then(
      (r) => r,
      (err) => ({ stdout: err.stdout || "0", stderr: err.stderr || "" }),
    );
  try {
    const [a, b] = await Promise.all([run("a.test"), run("b.test")]);
    const lines = (await readFile(path.join(feeds, "domains.txt"), "utf8"))
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .sort();
    assert.equal(new Set(lines).size, lines.length, `${a.stderr}\n${b.stderr}\n${lines}`);
    assert.ok(lines.includes("a.test"), `${lines}\n${a.stderr}\n${b.stderr}`);
    assert.ok(lines.includes("b.test"), `${lines}`);
    assert.ok(lines.includes("shared.test"), `${lines}`);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
