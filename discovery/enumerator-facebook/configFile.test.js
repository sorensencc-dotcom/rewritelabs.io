import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile, readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { pathToFileURL } from "node:url";
import { applyControlUpdate } from "./configFile.js";

const execFileAsync = promisify(execFile);

test("two processes: both control updates survive", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "fb-cfg-"));
  const cfg = path.join(dir, "config.json");
  await writeFile(cfg, JSON.stringify({ enabled: true, kill_switch: false, throttle_per_minute: 10 }));
  const child = path.join(dir, "child.mjs");
  const href = pathToFileURL(path.resolve("discovery/enumerator-facebook/configFile.js")).href;
  await writeFile(
    child,
    `import { applyControlUpdate } from ${JSON.stringify(href)};
const cfg = process.argv[2];
const key = process.argv[3];
const val = process.argv[4] === "true";
await applyControlUpdate(cfg, { [key]: val });
process.stdout.write("1");
`,
  );
  const run = (key, val) =>
    execFileAsync(process.execPath, [child, cfg, key, String(val)], { timeout: 10000 }).then(
      (r) => r,
      (err) => ({ stdout: err.stdout || "0", stderr: err.stderr || "" }),
    );
  try {
    const [a, b] = await Promise.all([run("kill_switch", true), run("enabled", false)]);
    assert.equal(Number(a.stdout) + Number(b.stdout), 2, `${a.stderr}\n${b.stderr}`);
    const merged = JSON.parse(await readFile(cfg, "utf8"));
    assert.equal(merged.kill_switch, true);
    assert.equal(merged.enabled, false);
    assert.equal(merged.throttle_per_minute, 10);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
