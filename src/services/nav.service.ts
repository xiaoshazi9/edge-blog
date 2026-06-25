import type { Navigation } from "../lib/types";

export async function listNavigations(db: D1Database, visibleOnly = false): Promise<Navigation[]> {
  const sql = visibleOnly
    ? "SELECT * FROM navigations WHERE visible = 1 ORDER BY sort_order ASC, id ASC"
    : "SELECT * FROM navigations ORDER BY sort_order ASC, id ASC";
  const { results } = await db.prepare(sql).all<Navigation>();
  return results ?? [];
}

export async function createNavigation(
  db: D1Database,
  data: {
    label: string;
    url?: string;
    type?: string;
    parent_id?: number | null;
    sort_order?: number;
    visible?: number;
  }
): Promise<Navigation> {
  const result = await db
    .prepare(
      "INSERT INTO navigations (label, url, type, parent_id, sort_order, visible) VALUES (?, ?, ?, ?, ?, ?) RETURNING *"
    )
    .bind(
      data.label,
      data.url ?? "",
      data.type ?? "internal",
      data.parent_id ?? null,
      data.sort_order ?? 0,
      data.visible ?? 1
    )
    .first<Navigation>();
  if (!result) throw new Error("Failed to create navigation");
  return result;
}

export async function updateNavigation(
  db: D1Database,
  id: number,
  data: Partial<Omit<Navigation, "id" | "created_at">>
): Promise<Navigation | null> {
  const existing = await db.prepare("SELECT * FROM navigations WHERE id = ?").bind(id).first<Navigation>();
  if (!existing) return null;
  await db
    .prepare(
      "UPDATE navigations SET label=?, url=?, type=?, parent_id=?, sort_order=?, visible=? WHERE id=?"
    )
    .bind(
      data.label ?? existing.label,
      data.url ?? existing.url,
      data.type ?? existing.type,
      data.parent_id !== undefined ? data.parent_id : existing.parent_id,
      data.sort_order ?? existing.sort_order,
      data.visible ?? existing.visible,
      id
    )
    .run();
  return db.prepare("SELECT * FROM navigations WHERE id = ?").bind(id).first<Navigation>();
}

export async function deleteNavigation(db: D1Database, id: number): Promise<boolean> {
  const r = await db.prepare("DELETE FROM navigations WHERE id = ?").bind(id).run();
  return (r.meta.changes ?? 0) > 0;
}

export async function reorderNavigations(
  db: D1Database,
  orders: Array<{ id: number; sort_order: number }>
): Promise<void> {
  const stmt = db.prepare("UPDATE navigations SET sort_order = ? WHERE id = ?");
  await db.batch(orders.map((o) => stmt.bind(o.sort_order, o.id)));
}

export function buildNavTree(items: Navigation[]): Array<Navigation & { children: Navigation[] }> {
  const map = new Map<number, Navigation & { children: Navigation[] }>();
  const roots: Array<Navigation & { children: Navigation[] }> = [];

  for (const item of items) {
    map.set(item.id, { ...item, children: [] });
  }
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
