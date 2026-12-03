const key = "avy-partner-intake";
export async function partnerSettings(db: D1Database) {
  const row = await db
    .prepare(
      `SELECT v.content_json, v.revision FROM service_page_configs p
    JOIN service_page_versions v ON v.page_key=p.page_key AND v.revision=p.published_revision WHERE p.page_key=?`,
    )
    .bind(key)
    .first<{ content_json: string; revision: number }>();
  if (!row) return { accepting: 1, response_hours: 48, revision: 0 };
  const { accepting, hours } = JSON.parse(row.content_json) as {
    accepting: boolean;
    hours: number;
  };
  return {
    accepting: Number(accepting === true),
    response_hours: hours,
    revision: row.revision,
  };
}
export function partnerSettingWrites(
  db: D1Database,
  user: string,
  value: { accepting: boolean; hours: number; revision: number },
) {
  const at = Date.now(),
    content = JSON.stringify({
      accepting: value.accepting,
      hours: value.hours,
    });
  return [
    db
      .prepare(
        `INSERT INTO service_page_configs(page_key,revision,draft_json,updated_by,updated_at)
      SELECT ?,1,?,?,? WHERE coalesce((SELECT revision FROM service_page_configs WHERE page_key=?),0)=?
      ON CONFLICT(page_key) DO UPDATE SET revision=service_page_configs.revision+1,draft_json=excluded.draft_json,updated_by=excluded.updated_by,updated_at=excluded.updated_at`,
      )
      .bind(key, content, user, at, key, value.revision),
    db
      .prepare(
        "INSERT INTO service_page_versions(page_key,revision,content_json,actor_user_id,created_at) SELECT page_key,revision,draft_json,updated_by,updated_at FROM service_page_configs WHERE page_key=? AND changes()=1",
      )
      .bind(key),
    db
      .prepare(
        "UPDATE service_page_configs SET published_revision=revision WHERE page_key=? AND changes()=1",
      )
      .bind(key),
    db
      .prepare(
        "INSERT INTO audit_log(user_id,action,meta_json,created_at) SELECT ?,'partner.intake.settings',?,? WHERE changes()=1",
      )
      .bind(user, JSON.stringify(value), at),
  ];
}
