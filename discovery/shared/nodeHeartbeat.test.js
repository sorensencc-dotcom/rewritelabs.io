import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { beatNode } from "./nodeHeartbeat.js";

function store(file) {
  const db = new DatabaseSync(file);
  db.exec(`CREATE TABLE sweeper_node (
    id TEXT PRIMARY KEY,
    name TEXT,
    region TEXT,
    provider TEXT,
    status TEXT,
    last_heartbeat INTEGER
  )`);
  return {
    db,
    async query(sql, params = []) {
      return { rows: db.prepare(sql).all(...params) };
    },
  };
}

test("heartbeat inserts an online node and refreshes last_heartbeat", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "hb-"));
  const s = store(path.join(dir, "n.sqlite"));
  try {
    await beatNode(s, { id: "n1", name: "sfo", dialect: "sqlite", now: 10 });
    let row = s.db.prepare("SELECT status, last_heartbeat, name FROM sweeper_node WHERE id = ?").get("n1");
    assert.equal(row.status, "online");
    assert.equal(row.last_heartbeat, 10);
    assert.equal(row.name, "sfo");

    await beatNode(s, { id: "n1", dialect: "sqlite", now: 20 });
    row = s.db.prepare("SELECT status, last_heartbeat, name FROM sweeper_node WHERE id = ?").get("n1");
    assert.equal(row.last_heartbeat, 20);
    assert.equal(row.status, "online");
    assert.equal(row.name, "sfo");
  } finally {
    s.db.close();
    await rm(dir, { recursive: true, force: true });
  }
});
