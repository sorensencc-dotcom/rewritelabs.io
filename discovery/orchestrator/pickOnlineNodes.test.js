import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { pickOnlineNodes } from "./pickOnlineNodes.js";
import { claimSweep, releaseSweep } from "./claimSweep.js";

function store(file) {
  const db = new DatabaseSync(file);
  db.exec("PRAGMA busy_timeout = 5000");
  db.exec(`CREATE TABLE sweeper_node (
    id TEXT PRIMARY KEY,
    status TEXT,
    last_heartbeat INTEGER
  )`);
  db.exec(`CREATE TABLE sweep (id TEXT PRIMARY KEY, status TEXT, started_at INTEGER)`);
  return {
    db,
    async query(sql, params = []) {
      return { rows: db.prepare(sql).all(...params) };
    },
  };
}

test("stale heartbeats are marked offline and skipped", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "nodes-"));
  const s = store(path.join(dir, "n.sqlite"));
  const now = 1_000_000;
  s.db.prepare("INSERT INTO sweeper_node (id, status, last_heartbeat) VALUES (?, ?, ?)").run("fresh", "online", now);
  s.db.prepare("INSERT INTO sweeper_node (id, status, last_heartbeat) VALUES (?, ?, ?)").run("stale", "online", now - 6 * 60 * 1000);
  try {
    const rows = await pickOnlineNodes(s, 4, { dialect: "sqlite", now, staleMs: 5 * 60 * 1000 });
    assert.deepEqual(rows.map((r) => r.id), ["fresh"]);
    assert.equal(s.db.prepare("SELECT status FROM sweeper_node WHERE id = ?").get("stale").status, "offline");
    assert.equal(s.db.prepare("SELECT status FROM sweeper_node WHERE id = ?").get("fresh").status, "online");
  } finally {
    s.db.close();
    await rm(dir, { recursive: true, force: true });
  }
});

test("a failed shard insert releases a running sweep back to pending", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "rel-"));
  const s = store(path.join(dir, "s.sqlite"));
  s.db.prepare("INSERT INTO sweep (id, status, started_at) VALUES (?, ?, ?)").run("s1", "pending", null);
  try {
    const claimed = await claimSweep(s, "s1", { dialect: "sqlite", now: 1 });
    assert.ok(claimed);
    const released = await releaseSweep(s, "s1", { dialect: "sqlite" });
    assert.ok(released);
    const row = s.db.prepare("SELECT status, started_at FROM sweep WHERE id = ?").get("s1");
    assert.equal(row.status, "pending");
    assert.equal(row.started_at, null);
  } finally {
    s.db.close();
    await rm(dir, { recursive: true, force: true });
  }
});
