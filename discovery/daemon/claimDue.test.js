import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { pathToFileURL } from "node:url";
import { DatabaseSync } from "node:sqlite";
import {
  applyRecrawlOutcome,
  claimDueCandidates,
} from "./claimDue.js";

const execFileAsync = promisify(execFile);

function openStore(file) {
  const db = new DatabaseSync(file);
  db.exec("PRAGMA busy_timeout = 5000");
  db.exec(`CREATE TABLE IF NOT EXISTS candidate (
    id TEXT PRIMARY KEY,
    domain TEXT,
    status TEXT,
    last_seen INTEGER
  )`);
  return {
    db,
    async query(sql, params = []) {
      const stmt = db.prepare(sql);
      if (/^\s*UPDATE/i.test(sql) || /^\s*WITH/i.test(sql)) {
        return { rows: stmt.all(...params) };
      }
      return { rows: stmt.all(...params) };
    },
  };
}

test("two processes: only one claims a due candidate", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "recrawl-claim-"));
  const dbFile = path.join(dir, "c.sqlite");
  const now = Date.now();
  const store = openStore(dbFile);
  store.db
    .prepare("INSERT INTO candidate (id, domain, status, last_seen) VALUES (?, ?, ?, ?)")
    .run("c1", "a.test", "active", now - 8 * 24 * 60 * 60 * 1000);
  store.db.exec("PRAGMA wal_checkpoint(TRUNCATE)");
  store.db.close();

  const child = path.join(dir, "claim-child.mjs");
  const claimHref = pathToFileURL(path.resolve("discovery/daemon/claimDue.js")).href;
  await writeFile(
    child,
    `import { DatabaseSync } from "node:sqlite";
import { claimDueCandidates } from ${JSON.stringify(claimHref)};
const dbFile = process.argv[2];
const now = Number(process.argv[3]);
const db = new DatabaseSync(dbFile);
db.exec("PRAGMA busy_timeout = 5000");
const store = {
  async query(sql, params = []) {
    return { rows: db.prepare(sql).all(...params) };
  },
};
const rows = await claimDueCandidates(store, { now, dialect: "sqlite" });
process.stdout.write(String(rows.length));
`,
  );
  const run = () =>
    execFileAsync(process.execPath, [child, dbFile, String(now)], { timeout: 10000 }).then(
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

test("a dead probe does not stamp last_seen and cannot overwrite purchased", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "recrawl-outcome-"));
  const dbFile = path.join(dir, "c.sqlite");
  const store = openStore(dbFile);
  const lastSeen = 111;
  store.db
    .prepare("INSERT INTO candidate (id, domain, status, last_seen) VALUES (?, ?, ?, ?)")
    .run("c1", "a.test", "recrawling", lastSeen);
  store.db
    .prepare("INSERT INTO candidate (id, domain, status, last_seen) VALUES (?, ?, ?, ?)")
    .run("c2", "paid.test", "purchased", lastSeen);
  try {
    const dead = await applyRecrawlOutcome(store, "c1", "invalid", { dialect: "sqlite" });
    assert.equal(dead.applied, true);
    const row = store.db.prepare("SELECT status, last_seen FROM candidate WHERE id = ?").get("c1");
    assert.equal(row.status, "invalid");
    assert.equal(row.last_seen, lastSeen);

    const paid = await applyRecrawlOutcome(store, "c2", "invalid", { dialect: "sqlite" });
    assert.equal(paid.applied, false);
    const paidRow = store.db.prepare("SELECT status FROM candidate WHERE id = ?").get("c2");
    assert.equal(paidRow.status, "purchased");
  } finally {
    store.db.close();
    await rm(dir, { recursive: true, force: true });
  }
});
