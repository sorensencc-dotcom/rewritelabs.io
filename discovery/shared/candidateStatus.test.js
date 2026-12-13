import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { pathToFileURL } from "node:url";
import { DatabaseSync } from "node:sqlite";
import { markCandidateStatus, setDeployedUrl } from "./candidateStatus.js";

const execFileAsync = promisify(execFile);
const href = pathToFileURL(path.resolve("discovery/shared/candidateStatus.js")).href;

function store(file) {
  const db = new DatabaseSync(file);
  db.exec("PRAGMA busy_timeout = 5000");
  db.exec(
    `CREATE TABLE candidate (id TEXT PRIMARY KEY, domain TEXT UNIQUE, status TEXT, last_seen INTEGER, deployed_url TEXT)`,
  );
  return {
    db,
    async query(sql, params = []) {
      return { rows: db.prepare(sql).all(...params) };
    },
  };
}

async function withDb(seed, fn) {
  const dir = await mkdtemp(path.join(os.tmpdir(), "cand-status-"));
  const dbFile = path.join(dir, "c.sqlite");
  const s = store(dbFile);
  seed(s.db);
  s.db.close();
  try {
    return await fn(dir, dbFile);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

function childScript(body) {
  return `import { DatabaseSync } from "node:sqlite";
import { markCandidateStatus, setDeployedUrl } from ${JSON.stringify(href)};
const db = new DatabaseSync(process.argv[2]);
db.exec("PRAGMA busy_timeout = 5000");
const store = { async query(sql, params = []) { return { rows: db.prepare(sql).all(...params) }; } };
${body}
`;
}

test("deploy cannot overwrite purchased; purchase can overwrite deployed", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "cand-status-"));
  const s = store(path.join(dir, "c.sqlite"));
  s.db.prepare("INSERT INTO candidate (id, status, last_seen) VALUES (?, ?, ?)").run("c1", "purchased", 1);
  s.db.prepare("INSERT INTO candidate (id, status, last_seen) VALUES (?, ?, ?)").run("c2", "deployed", 1);
  try {
    const blocked = await markCandidateStatus(s, "c1", "deployed", { dialect: "sqlite", now: 2 });
    assert.equal(blocked.applied, false);
    assert.equal(s.db.prepare("SELECT status FROM candidate WHERE id = ?").get("c1").status, "purchased");

    const paid = await markCandidateStatus(s, "c2", "purchased", { dialect: "sqlite", now: 2 });
    assert.equal(paid.applied, true);
    assert.equal(s.db.prepare("SELECT status FROM candidate WHERE id = ?").get("c2").status, "purchased");

    const url = await setDeployedUrl(s, "c1", "https://x.test", { dialect: "sqlite" });
    assert.equal(url.applied, false);
    assert.equal(s.db.prepare("SELECT deployed_url FROM candidate WHERE id = ?").get("c1").deployed_url, null);

    s.db.prepare("INSERT INTO candidate (id, status, last_seen, domain) VALUES (?, ?, ?, ?)").run("c3", "purchased", 1, "paid.test");
    s.db.prepare("INSERT INTO candidate (id, status, last_seen, domain) VALUES (?, ?, ?, ?)").run("c4", "active", 1, "live.test");
    s.db.exec("CREATE UNIQUE INDEX IF NOT EXISTS candidate_domain ON candidate(domain)");
    s.db.prepare(
      `INSERT INTO candidate (id, domain, status, last_seen) VALUES (?, ?, ?, ?)
       ON CONFLICT (domain) DO UPDATE
         SET last_seen = excluded.last_seen
       WHERE candidate.status IN ('active', 'recrawling')`,
    ).run("new", "paid.test", "active", 9);
    assert.equal(s.db.prepare("SELECT last_seen FROM candidate WHERE domain = ?").get("paid.test").last_seen, 1);
    s.db.prepare(
      `INSERT INTO candidate (id, domain, status, last_seen) VALUES (?, ?, ?, ?)
       ON CONFLICT (domain) DO UPDATE
         SET last_seen = excluded.last_seen
       WHERE candidate.status IN ('active', 'recrawling')`,
    ).run("new2", "live.test", "active", 9);
    assert.equal(s.db.prepare("SELECT last_seen FROM candidate WHERE domain = ?").get("live.test").last_seen, 9);
  } finally {
    s.db.close();
    await rm(dir, { recursive: true, force: true });
  }
});

test("two processes: purchase wins over deploy from active", async () => {
  await withDb(
    (db) => {
      db.prepare("INSERT INTO candidate (id, status, last_seen) VALUES (?, ?, ?)").run("c1", "active", 1);
    },
    async (dir, dbFile) => {
      const buy = path.join(dir, "buy.mjs");
      const dep = path.join(dir, "dep.mjs");
      await writeFile(
        buy,
        childScript(
          `const r = await markCandidateStatus(store, "c1", "purchased", { dialect: "sqlite", now: 2 });
process.stdout.write(r.applied ? "p" : "-");`,
        ),
      );
      await writeFile(
        dep,
        childScript(
          `const r = await markCandidateStatus(store, "c1", "deployed", { dialect: "sqlite", now: 2 });
process.stdout.write(r.applied ? "d" : "-");`,
        ),
      );
      const run = (script) =>
        execFileAsync(process.execPath, [script, dbFile], { timeout: 10000 }).then(
          (r) => r,
          (err) => ({ stdout: err.stdout || "-", stderr: err.stderr || "" }),
        );
      const [a, b] = await Promise.all([run(buy), run(dep)]);
      const db = new DatabaseSync(dbFile);
      const row = db.prepare("SELECT status FROM candidate WHERE id = ?").get("c1");
      db.close();
      assert.equal(row.status, "purchased", `${a.stdout}${b.stdout}\n${a.stderr}\n${b.stderr}`);
    },
  );
});

test("two processes: purchased blocks a deployed_url write", async () => {
  await withDb(
    (db) => {
      db.prepare(
        "INSERT INTO candidate (id, status, last_seen, deployed_url) VALUES (?, ?, ?, ?)",
      ).run("c1", "active", 1, null);
    },
    async (dir, dbFile) => {
      const buy = path.join(dir, "buy.mjs");
      const url = path.join(dir, "url.mjs");
      await writeFile(
        buy,
        childScript(
          `await markCandidateStatus(store, "c1", "purchased", { dialect: "sqlite", now: 2 });
process.stdout.write("p");`,
        ),
      );
      await writeFile(
        url,
        childScript(
          `const r = await setDeployedUrl(store, "c1", "https://x.test", { dialect: "sqlite" });
process.stdout.write(r.applied ? "u" : "-");`,
        ),
      );
      const run = (script) =>
        execFileAsync(process.execPath, [script, dbFile], { timeout: 10000 }).then(
          (r) => r,
          (err) => ({ stdout: err.stdout || "-", stderr: err.stderr || "" }),
        );
      const [a, b] = await Promise.all([run(buy), run(url)]);
      const db = new DatabaseSync(dbFile);
      const row = db.prepare("SELECT status, deployed_url FROM candidate WHERE id = ?").get("c1");
      db.close();
      assert.equal(row.status, "purchased", `${a.stdout}${b.stdout}\n${a.stderr}\n${b.stderr}`);
      if (a.stdout + b.stdout === "p-") {
        assert.equal(row.deployed_url, null);
      }
    },
  );
});
