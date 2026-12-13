const FROM = {
  deployed: ["active", "recrawling"],
  purchased: ["active", "recrawling", "deployed", "graduated", "invalid"],
};

const DEPLOY_URL_FROM = ["active", "recrawling"];

export async function markCandidateStatus(
  db,
  id,
  nextStatus,
  { dialect = "pg", now = Date.now() } = {},
) {
  const from = FROM[nextStatus];
  if (!from) return { applied: false };

  if (dialect === "sqlite") {
    const placeholders = from.map(() => "?").join(", ");
    const { rows } = await db.query(
      `UPDATE candidate
       SET status = ?, last_seen = ?
       WHERE id = ? AND status IN (${placeholders})
       RETURNING id`,
      [nextStatus, now, id, ...from],
    );
    return { applied: rows.length > 0 };
  }

  const placeholders = from.map((_, i) => `$${i + 3}`).join(", ");
  const { rows } = await db.query(
    `UPDATE candidate
     SET status = $1, last_seen = NOW()
     WHERE id = $2 AND status IN (${placeholders})
     RETURNING id`,
    [nextStatus, id, ...from],
  );
  return { applied: rows.length > 0 };
}

export async function setDeployedUrl(db, id, url, { dialect = "pg" } = {}) {
  if (dialect === "sqlite") {
    const placeholders = DEPLOY_URL_FROM.map(() => "?").join(", ");
    const { rows } = await db.query(
      `UPDATE candidate
       SET deployed_url = ?
       WHERE id = ? AND status IN (${placeholders})
       RETURNING id`,
      [url, id, ...DEPLOY_URL_FROM],
    );
    return { applied: rows.length > 0 };
  }

  const placeholders = DEPLOY_URL_FROM.map((_, i) => `$${i + 3}`).join(", ");
  const { rows } = await db.query(
    `UPDATE candidate
     SET deployed_url = $1
     WHERE id = $2 AND status IN (${placeholders})
     RETURNING id`,
    [url, id, ...DEPLOY_URL_FROM],
  );
  return { applied: rows.length > 0 };
}
