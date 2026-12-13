const fs = require("fs");
const path = require("path");

function createRegistry(REG_PATH) {
  let cache = null;
  let cacheMtime = 0;

  function withLock(fn) {
    const lockPath = REG_PATH + ".lock";
    for (let i = 0; i < 50; i++) {
      let fd;
      try {
        fd = fs.openSync(lockPath, "wx");
      } catch (err) {
        if (err.code === "EEXIST") {
          Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 20);
          continue;
        }
        throw err;
      }
      try {
        return fn();
      } finally {
        fs.closeSync(fd);
        try {
          fs.unlinkSync(lockPath);
        } catch {}
      }
    }
    throw new Error("lock timeout");
  }

  function readDisk() {
    if (!fs.existsSync(REG_PATH)) return [];
    return JSON.parse(fs.readFileSync(REG_PATH, "utf8"));
  }

  function load() {
    try {
      const mtime = fs.statSync(REG_PATH).mtimeMs;
      if (cache && cacheMtime === mtime) return cache;
      cache = readDisk();
      cacheMtime = mtime;
      return cache;
    } catch {
      cache = [];
      cacheMtime = 0;
      return cache;
    }
  }

  function atomicWrite(list) {
    const tmp = REG_PATH + ".tmp";
    fs.writeFileSync(tmp, JSON.stringify(list, null, 2));
    fs.renameSync(tmp, REG_PATH);
    cache = list;
    try {
      cacheMtime = fs.statSync(REG_PATH).mtimeMs;
    } catch {
      cacheMtime = 0;
    }
  }

  return {
    getAll() {
      return load();
    },
    add(cat) {
      withLock(() => {
        const all = readDisk();
        all.push(cat);
        atomicWrite(all);
      });
    },
    replaceAll(list) {
      withLock(() => {
        atomicWrite(list);
      });
    },
  };
}

const registry = createRegistry(path.join(__dirname, "categories.json"));
module.exports = registry;
module.exports.createRegistry = createRegistry;
