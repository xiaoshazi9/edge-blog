import type { Keyword, Tag } from "../lib/types";
import { slugify } from "../lib/router";

export async function listTags(db: D1Database): Promise<Tag[]> {
  const { results } = await db.prepare("SELECT * FROM tags ORDER BY name ASC").all<Tag>();
  return results ?? [];
}

export async function getTagBySlug(db: D1Database, slug: string): Promise<Tag | null> {
  return db.prepare("SELECT * FROM tags WHERE slug = ?").bind(slug).first<Tag>();
}

export async function createTag(
  db: D1Database,
  data: { name: string; slug?: string; description?: string }
): Promise<Tag> {
  const slug = data.slug || slugify(data.name);
  const result = await db
    .prepare("INSERT INTO tags (name, slug, description) VALUES (?, ?, ?) RETURNING *")
    .bind(data.name, slug, data.description ?? "")
    .first<Tag>();
  if (!result) throw new Error("Failed to create tag");
  return result;
}

export async function updateTag(
  db: D1Database,
  id: number,
  data: { name?: string; slug?: string; description?: string }
): Promise<Tag | null> {
  const existing = await db.prepare("SELECT * FROM tags WHERE id = ?").bind(id).first<Tag>();
  if (!existing) return null;
  await db
    .prepare("UPDATE tags SET name=?, slug=?, description=? WHERE id=?")
    .bind(
      data.name ?? existing.name,
      data.slug ?? existing.slug,
      data.description ?? existing.description,
      id
    )
    .run();
  return db.prepare("SELECT * FROM tags WHERE id = ?").bind(id).first<Tag>();
}

export async function deleteTag(db: D1Database, id: number): Promise<boolean> {
  const r = await db.prepare("DELETE FROM tags WHERE id = ?").bind(id).run();
  return (r.meta.changes ?? 0) > 0;
}

// Keywords
export async function listKeywords(db: D1Database): Promise<Keyword[]> {
  const { results } = await db.prepare("SELECT * FROM keywords ORDER BY name ASC").all<Keyword>();
  return results ?? [];
}

export async function getKeywordBySlug(db: D1Database, slug: string): Promise<Keyword | null> {
  return db.prepare("SELECT * FROM keywords WHERE slug = ?").bind(slug).first<Keyword>();
}

export async function createKeyword(
  db: D1Database,
  data: { name: string; slug?: string; description?: string }
): Promise<Keyword> {
  const slug = data.slug || slugify(data.name);
  const result = await db
    .prepare("INSERT INTO keywords (name, slug, description) VALUES (?, ?, ?) RETURNING *")
    .bind(data.name, slug, data.description ?? "")
    .first<Keyword>();
  if (!result) throw new Error("Failed to create keyword");
  return result;
}

export async function updateKeyword(
  db: D1Database,
  id: number,
  data: { name?: string; slug?: string; description?: string }
): Promise<Keyword | null> {
  const existing = await db.prepare("SELECT * FROM keywords WHERE id = ?").bind(id).first<Keyword>();
  if (!existing) return null;
  await db
    .prepare("UPDATE keywords SET name=?, slug=?, description=? WHERE id=?")
    .bind(
      data.name ?? existing.name,
      data.slug ?? existing.slug,
      data.description ?? existing.description,
      id
    )
    .run();
  return db.prepare("SELECT * FROM keywords WHERE id = ?").bind(id).first<Keyword>();
}

export async function deleteKeyword(db: D1Database, id: number): Promise<boolean> {
  const r = await db.prepare("DELETE FROM keywords WHERE id = ?").bind(id).run();
  return (r.meta.changes ?? 0) > 0;
}
