export async function beatNode(
  db,
  { id, name = null, region = null, provider = null, dialect = "pg", now = Date.now() },
) {
  if (!id) return null;

  if (dialect === "sqlite") {
    const { rows } = await db.query(
      `INSERT INTO sweeper_node (id, name, region, provider, status, last_heartbeat)
       VALUES (?, ?, ?, ?, 'online', ?)
       ON CONFLICT (id) DO UPDATE SET
         last_heartbeat = excluded.last_heartbeat,
         status = 'online',
         name = COALESCE(excluded.name, sweeper_node.name),
         region = COALESCE(excluded.region, sweeper_node.region),
         provider = COALESCE(excluded.provider, sweeper_node.provider)
       RETURNING id`,
      [id, name, region, provider, now],
    );
    return rows[0] || null;
  }

  const { rows } = await db.query(
    `INSERT INTO sweeper_node (id, name, region, provider, status, last_heartbeat)
     VALUES ($1, $2, $3, $4, 'online', NOW())
     ON CONFLICT (id) DO UPDATE SET
       last_heartbeat = NOW(),
       status = 'online',
       name = COALESCE(EXCLUDED.name, sweeper_node.name),
       region = COALESCE(EXCLUDED.region, sweeper_node.region),
       provider = COALESCE(EXCLUDED.provider, sweeper_node.provider)
     RETURNING id`,
    [id, name, region, provider],
  );
  return rows[0] || null;
}
