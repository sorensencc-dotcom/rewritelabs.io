import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile, readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { pathToFileURL } from "node:url";

test("two processes: both category adds survive", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "reg-"));
  const file = path.join(dir, "categories.json");
  await writeFile(file, "[]");
  const child = path.join(dir, "child.cjs");
  const href = path.resolve("engine/category/registry.cjs");
  await writeFile(
    child,
    `const { createRegistry } = require(${JSON.stringify(href)});
const file = process.argv[2];
const name = process.argv[3];
createRegistry(file).add({ name });
process.stdout.write("1");
`,
  );
  const run = (name) =>
    new Promise((resolve) => {
      const p = spawn(process.execPath, [child, file, name], { timeout: 10000 });
      let out = "";
      let err = "";
      p.stdout.on("data", (d) => (out += d));
      p.stderr.on("data", (d) => (err += d));
      p.on("close", () => resolve({ out, err }));
    });
  try {
    const [a, b] = await Promise.all([run("alpha"), run("beta")]);
    assert.equal(a.out + b.out, "11", `${a.err}\n${b.err}`);
    const all = JSON.parse(await readFile(file, "utf8"));
    const names = all.map((c) => c.name).sort();
    assert.deepEqual(names, ["alpha", "beta"]);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
