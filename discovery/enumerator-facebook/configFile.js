import { readFile, rename, writeFile } from "node:fs/promises";
import { withFileLock } from "../shared/fileLock.js";

export async function applyControlUpdate(configPath, updates) {
  return withFileLock(configPath + ".lock", async () => {
    const onDisk = JSON.parse(await readFile(configPath, "utf8"));
    const merged = { ...onDisk, ...updates };
    const tmp = configPath + ".tmp";
    await writeFile(tmp, JSON.stringify(merged, null, 2));
    await rename(tmp, configPath);
    return merged;
  });
}
