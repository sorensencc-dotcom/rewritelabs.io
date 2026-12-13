const STALE_MS = 7 * 24 * 60 * 60 * 1000;
const RECRAWL_TIMEOUT_MS = 60 * 60 * 1000;

export async function claimDueCandidates(
  db,
  { now = Date.now(), limit = 100, dialect = "pg" } = {},
) {
  if (dialect === "sqlite") {
    const { rows } = await db.query(
      `UPDATE candidate
       SET status = 'recrawling', last_seen = ?
       WHERE id IN (
         SELECT id FROM candidate
         WHERE (status = 'active' AND last_seen < ?)
            OR (status = 'recrawling' AND last_seen < ?)
         ORDER BY last_seen
         LIMIT ?
       )
       AND status IN ('active', 'recrawling')
       RETURNING id, domain`,
      [now, now - STALE_MS, now - RECRAWL_TIMEOUT_MS, limit],
    );
    return rows;
  }

  const { rows } = await db.query(
    `WITH due AS (
       SELECT id FROM candidate
       WHERE (status = 'active' AND last_seen < NOW() - INTERVAL '7 days')
          OR (status = 'recrawling' AND last_seen < NOW() - INTERVAL '1 hour')
       ORDER BY last_seen
       LIMIT $1
       FOR UPDATE SKIP LOCKED
     )
     UPDATE candidate AS c
     SET status = 'recrawling', last_seen = NOW()
     FROM due
     WHERE c.id = due.id
       AND c.status IN ('active', 'recrawling')
     RETURNING c.id, c.domain`,
    [limit],
  );
  return rows;
}

export async function applyRecrawlOutcome(
  db,
  id,
  nextStatus,
  { dialect = "pg", now = Date.now() } = {},
) {
  const stampLastSeen = nextStatus !== "invalid" && nextStatus !== "active";
  if (dialect === "sqlite") {
    const sql = stampLastSeen
      ? `UPDATE candidate SET status = ?, last_seen = ? WHERE id = ? AND status = 'recrawling' RETURNING id`
      : `UPDATE candidate SET status = ? WHERE id = ? AND status = 'recrawling' RETURNING id`;
    const params = stampLastSeen ? [nextStatus, now, id] : [nextStatus, id];
    const { rows } = await db.query(sql, params);
    return { applied: rows.length > 0 };
  }

  const sql = stampLastSeen
    ? `UPDATE candidate SET status = $1, last_seen = NOW() WHERE id = $2 AND status = 'recrawling' RETURNING id`
    : `UPDATE candidate SET status = $1 WHERE id = $2 AND status = 'recrawling' RETURNING id`;
  const { rows } = await db.query(sql, [nextStatus, id]);
  return { applied: rows.length > 0 };
}
