import type { Category } from "../lib/types";
import { slugify } from "../lib/router";

export async function listCategories(db: D1Database): Promise<Category[]> {
  const { results } = await db
    .prepare("SELECT * FROM categories ORDER BY sort_order ASC, id ASC")
    .all<Category>();
  return results ?? [];
}

export async function getCategoryBySlug(db: D1Database, slug: string): Promise<Category | null> {
  return db.prepare("SELECT * FROM categories WHERE slug = ?").bind(slug).first<Category>();
}

export async function createCategory(
  db: D1Database,
  data: { name: string; slug?: string; description?: string; parent_id?: number | null; sort_order?: number }
): Promise<Category> {
  const slug = data.slug || slugify(data.name);
  const result = await db
    .prepare(
      "INSERT INTO categories (name, slug, description, parent_id, sort_order) VALUES (?, ?, ?, ?, ?) RETURNING *"
    )
    .bind(data.name, slug, data.description ?? "", data.parent_id ?? null, data.sort_order ?? 0)
    .first<Category>();
  if (!result) throw new Error("Failed to create category");
  return result;
}

export async function updateCategory(
  db: D1Database,
  id: number,
  data: Partial<Omit<Category, "id" | "created_at" | "post_count">>
): Promise<Category | null> {
  const existing = await db.prepare("SELECT * FROM categories WHERE id = ?").bind(id).first<Category>();
  if (!existing) return null;
  await db
    .prepare("UPDATE categories SET name=?, slug=?, description=?, parent_id=?, sort_order=? WHERE id=?")
    .bind(
      data.name ?? existing.name,
      data.slug ?? existing.slug,
      data.description ?? existing.description,
      data.parent_id !== undefined ? data.parent_id : existing.parent_id,
      data.sort_order ?? existing.sort_order,
      id
    )
    .run();
  return db.prepare("SELECT * FROM categories WHERE id = ?").bind(id).first<Category>();
}

export async function deleteCategory(db: D1Database, id: number): Promise<boolean> {
  const r = await db.prepare("DELETE FROM categories WHERE id = ?").bind(id).run();
  return (r.meta.changes ?? 0) > 0;
}

export async function reorderCategories(
  db: D1Database,
  orders: Array<{ id: number; sort_order: number }>
): Promise<void> {
  const stmt = db.prepare("UPDATE categories SET sort_order = ? WHERE id = ?");
  await db.batch(orders.map((o) => stmt.bind(o.sort_order, o.id)));
}

export function flattenCategoryTree(
  nodes: Array<Category & { children: Category[] }>,
  depth = 0
): Array<Category & { depth: number }> {
  const rows: Array<Category & { depth: number }> = [];
  for (const node of nodes) {
    rows.push({ ...node, depth });
    if (node.children?.length) {
      rows.push(...flattenCategoryTree(node.children as Array<Category & { children: Category[] }>, depth + 1));
    }
  }
  return rows;
}

export async function refreshCategoryCounts(db: D1Database): Promise<void> {
  await db
    .prepare(
      `UPDATE categories SET post_count = (
        SELECT COUNT(DISTINCT pc.post_id) FROM post_categories pc
        JOIN posts p ON p.id = pc.post_id
        WHERE pc.category_id = categories.id AND p.status = 'published' AND p.type = 'post' AND p.deleted_at IS NULL
      )`
    )
    .run();
}

export function buildCategoryTree(
  items: Category[]
): Array<Category & { children: Category[] }> {
  const map = new Map<number, Category & { children: Category[] }>();
  const roots: Array<Category & { children: Category[] }> = [];
  for (const item of items) map.set(item.id, { ...item, children: [] });
  for (const item of items) {
    const node = map.get(item.id)!;
    if (item.parent_id && map.has(item.parent_id)) {
      map.get(item.parent_id)!.children.push(node);
    } else {
      roots.push(node);
    }
  }
  return roots;
}

export async function syncPostCategories(
  db: D1Database,
  postId: number,
  categoryIds: number[]
): Promise<void> {
  await db.prepare("DELETE FROM post_categories WHERE post_id = ?").bind(postId).run();
  const unique = [...new Set(categoryIds)];
  if (unique.length === 0) return;
  const stmt = db.prepare("INSERT INTO post_categories (post_id, category_id) VALUES (?, ?)");
  await db.batch(unique.map((cid) => stmt.bind(postId, cid)));
}

export async function getPrimaryCategorySlug(
  db: D1Database,
  postId: number
): Promise<string | undefined> {
  const row = await db
    .prepare(
      `SELECT c.slug FROM categories c
       JOIN post_categories pc ON pc.category_id = c.id
       WHERE pc.post_id = ? ORDER BY c.sort_order ASC LIMIT 1`
    )
    .bind(postId)
    .first<{ slug: string }>();
  return row?.slug;
}
