import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { pathToFileURL } from "node:url";
import { DatabaseSync } from "node:sqlite";
import { claimSweep } from "./claimSweep.js";

const execFileAsync = promisify(execFile);

test("two processes: only one starts a pending sweep", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "sweep-claim-"));
  const dbFile = path.join(dir, "s.sqlite");
  const db = new DatabaseSync(dbFile);
  db.exec("PRAGMA busy_timeout = 5000");
  db.exec(`CREATE TABLE sweep (id TEXT PRIMARY KEY, status TEXT, started_at INTEGER)`);
  db.prepare("INSERT INTO sweep (id, status, started_at) VALUES (?, ?, ?)").run("s1", "pending", null);
  db.close();

  const child = path.join(dir, "claim-child.mjs");
  const href = pathToFileURL(path.resolve("discovery/orchestrator/claimSweep.js")).href;
  await writeFile(
    child,
    `import { DatabaseSync } from "node:sqlite";
import { claimSweep } from ${JSON.stringify(href)};
const db = new DatabaseSync(process.argv[2]);
db.exec("PRAGMA busy_timeout = 5000");
const store = { async query(sql, params = []) { return { rows: db.prepare(sql).all(...params) }; } };
const row = await claimSweep(store, "s1", { dialect: "sqlite", now: 1 });
process.stdout.write(row ? "1" : "0");
`,
  );
  const run = () =>
    execFileAsync(process.execPath, [child, dbFile], { timeout: 10000 }).then(
      (r) => r,
      (err) => ({ stdout: err.stdout || "0", stderr: err.stderr || "" }),
    );
  try {
    const [a, b] = await Promise.all([run(), run()]);
    assert.equal(Number(a.stdout) + Number(b.stdout), 1, `${a.stderr}\n${b.stderr}`);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
