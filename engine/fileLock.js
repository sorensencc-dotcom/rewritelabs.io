import { open, unlink } from "node:fs/promises";

export async function withFileLock(lockPath, fn, { retries = 50, delayMs = 20 } = {}) {
  for (let i = 0; i < retries; i++) {
    let fh;
    try {
      fh = await open(lockPath, "wx");
    } catch (err) {
      if (err.code === "EEXIST") {
        await new Promise((r) => setTimeout(r, delayMs));
        continue;
      }
      throw err;
    }
    try {
      return await fn();
    } finally {
      await fh.close();
      await unlink(lockPath).catch(() => {});
    }
  }
  throw new Error("lock timeout");
}
