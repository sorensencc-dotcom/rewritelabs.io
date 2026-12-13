const inflight = new Map();

export async function claimKey(key, attempt) {
  const prev = inflight.get(key);
  if (prev) {
    await prev;
    return false;
  }
  let release;
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  inflight.set(key, gate);
  try {
    return await attempt();
  } finally {
    inflight.delete(key);
    release();
  }
}
