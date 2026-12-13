export const STALE_MS = 5 * 60 * 1000;

export async function pickOnlineNodes(
  db,
  limit,
  { dialect = "pg", now = Date.now(), staleMs = STALE_MS } = {},
) {
  if (dialect === "sqlite") {
    const cutoff = now - staleMs;
    await db.query(
      `UPDATE sweeper_node SET status = 'offline'
       WHERE status = 'online' AND last_heartbeat < ?`,
      [cutoff],
    );
    const { rows } = await db.query(
      `SELECT id FROM sweeper_node
       WHERE status = 'online' AND last_heartbeat >= ?
       ORDER BY last_heartbeat DESC
       LIMIT ?`,
      [cutoff, limit],
    );
    return rows;
  }

  await db.query(
    `UPDATE sweeper_node SET status = 'offline'
     WHERE status = 'online'
       AND last_heartbeat < NOW() - INTERVAL '5 minutes'`,
  );
  const { rows } = await db.query(
    `SELECT id FROM sweeper_node
     WHERE status = 'online'
       AND last_heartbeat > NOW() - INTERVAL '5 minutes'
     ORDER BY random()
     LIMIT $1`,
    [limit],
  );
  return rows;
}
