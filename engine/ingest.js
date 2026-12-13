// File: engine/ingest.js
import fs from "fs/promises";
import path from "path";

const QUEUE_DIR = path.join("data", "queue");
const CLAIM_TTL_MS = 60 * 60 * 1000;

export async function claimQueueFile(fullPath) {
  if (fullPath.endsWith(".claimed")) return fullPath;
  const claimed = fullPath + ".claimed";
  try {
    await fs.rename(fullPath, claimed);
    return claimed;
  } catch (err) {
    if (err.code === "ENOENT" || err.code === "EEXIST" || err.code === "EPERM") {
      return null;
    }
    throw err;
  }
}

export async function loadQueueItems(
  queueDir = QUEUE_DIR,
  { now = Date.now(), claimTtlMs = CLAIM_TTL_MS } = {},
) {
  let files;
  try {
    files = await fs.readdir(queueDir);
  } catch {
    return [];
  }
  const items = [];

  for (const file of files) {
    let fullPath = path.join(queueDir, file);
    if (file.endsWith(".json.claimed")) {
      const st = await fs.stat(fullPath);
      if (now - st.mtimeMs < claimTtlMs) continue;
      const original = fullPath.slice(0, -".claimed".length);
      try {
        await fs.rename(fullPath, original);
        fullPath = original;
      } catch {
        continue;
      }
    } else if (!file.endsWith(".json")) {
      continue;
    }

    let raw;
    try {
      raw = await fs.readFile(fullPath, "utf8");
    } catch {
      continue;
    }

    try {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.url && parsed.html) {
        items.push({
          id: path.basename(fullPath),
          path: fullPath,
          url: parsed.url,
          html: parsed.html
        });
      }
    } catch {
      // ignore malformed JSON
    }
  }

  return items;
}
