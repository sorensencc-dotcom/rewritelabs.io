export async function claimSweep(
  db,
  sweepId,
  { dialect = "pg", now = Date.now() } = {},
) {
  if (dialect === "sqlite") {
    const { rows } = await db.query(
      `UPDATE sweep SET status = 'running', started_at = ?
       WHERE id = ? AND status = 'pending'
       RETURNING id`,
      [now, sweepId],
    );
    return rows[0] || null;
  }

  const { rows } = await db.query(
    `UPDATE sweep
     SET status = 'running', started_at = NOW()
     WHERE id = $1 AND status = 'pending'
     RETURNING id`,
    [sweepId],
  );
  return rows[0] || null;
}

export async function releaseSweep(db, sweepId, { dialect = "pg" } = {}) {
  if (dialect === "sqlite") {
    const { rows } = await db.query(
      `UPDATE sweep SET status = 'pending', started_at = NULL
       WHERE id = ? AND status = 'running'
       RETURNING id`,
      [sweepId],
    );
    return rows[0] || null;
  }

  const { rows } = await db.query(
    `UPDATE sweep
     SET status = 'pending', started_at = NULL
     WHERE id = $1 AND status = 'running'
     RETURNING id`,
    [sweepId],
  );
  return rows[0] || null;
}
