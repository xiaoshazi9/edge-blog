import type { ContentField } from "../lib/types";

export async function getFieldsForContent(db: D1Database, contentId: number): Promise<ContentField[]> {
  const { results } = await db
    .prepare("SELECT * FROM content_fields WHERE content_id = ? ORDER BY id ASC")
    .bind(contentId)
    .all<ContentField>();
  return results ?? [];
}

export async function syncContentFields(
  db: D1Database,
  contentId: number,
  fields: Array<{ name: string; type?: string; value: string }>
): Promise<void> {
  await db.prepare("DELETE FROM content_fields WHERE content_id = ?").bind(contentId).run();
  if (fields.length === 0) return;
  const stmt = db.prepare(
    "INSERT INTO content_fields (content_id, name, type, value) VALUES (?, ?, ?, ?)"
  );
  await db.batch(
    fields
      .filter((f) => f.name.trim())
      .map((f) => stmt.bind(contentId, f.name, f.type ?? "str", f.value ?? ""))
  );
}
