import type { Comment, CommentStatus, CommentWithPost, Paginated } from "../lib/types";
import { ZIBLL_THEME_DEFAULTS } from "../lib/types";

export function resolveAvatarUrl(opts: {
  avatarUrl?: string | null;
  email?: string;
  fallback?: string;
  size?: number;
}): string {
  const custom = opts.avatarUrl?.trim();
  if (custom) return custom;
  return opts.fallback || ZIBLL_THEME_DEFAULTS.lazy_avatar;
}

export async function listComments(
  db: D1Database,
  opts: { page?: number; pageSize?: number; status?: CommentStatus; postId?: number; search?: string } = {}
): Promise<Paginated<CommentWithPost>> {
  const page = opts.page ?? 1;
  const pageSize = opts.pageSize ?? 20;
  const offset = (page - 1) * pageSize;
  const conditions: string[] = [];
  const binds: unknown[] = [];

  if (opts.status) {
    conditions.push("c.status = ?");
    binds.push(opts.status);
  }
  if (opts.postId) {
    conditions.push("c.post_id = ?");
    binds.push(opts.postId);
  }
  if (opts.search?.trim()) {
    const q = `%${opts.search.trim()}%`;
    conditions.push("(c.author LIKE ? OR c.content LIKE ? OR c.email LIKE ? OR p.title LIKE ?)");
    binds.push(q, q, q, q);
  }

  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  const countRow = await db
    .prepare(`SELECT COUNT(*) as total FROM comments c ${where}`)
    .bind(...binds)
    .first<{ total: number }>();
  const total = countRow?.total ?? 0;

  const { results } = await db
    .prepare(
      `SELECT c.*, p.title as post_title FROM comments c
       LEFT JOIN posts p ON p.id = c.post_id
       ${where} ORDER BY c.created_at DESC LIMIT ? OFFSET ?`
    )
    .bind(...binds, pageSize, offset)
    .all<CommentWithPost>();

  return {
    items: results ?? [],
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize) || 1,
  };
}

export async function getApprovedCommentsForPost(
  db: D1Database,
  postId: number
): Promise<Comment[]> {
  const { results } = await db
    .prepare(
      `SELECT * FROM comments WHERE post_id = ? AND status = 'approved'
       ORDER BY COALESCE(is_topping, 0) DESC, created_at ASC`
    )
    .bind(postId)
    .all<Comment>();
  const rows = (results ?? []).map((c) => ({
    ...c,
    like_count: c.like_count ?? 0,
    is_topping: c.is_topping ?? 0,
    is_hot: c.is_hot ?? 0,
  }));
  return await enrichCommentsWithAuthors(db, rows);
}

export async function enrichCommentsWithAuthors(
  db: D1Database,
  comments: Comment[]
): Promise<Comment[]> {
  const ids = [...new Set(comments.map((c) => c.author_id).filter((id): id is number => id != null))];
  if (!ids.length) return comments;

  const placeholders = ids.map(() => "?").join(",");
  const { results } = await db
    .prepare(`SELECT id, display_name, username, email, avatar_url FROM users WHERE id IN (${placeholders})`)
    .bind(...ids)
    .all<{ id: number; display_name: string; username: string; email: string; avatar_url: string }>();

  const userById = new Map(
    (results ?? []).map((u) => [
      u.id,
      {
        name: (u.display_name || u.username).trim(),
        avatar_url: u.avatar_url || "",
        email: u.email || "",
      },
    ])
  );

  return comments.map((c) => {
    if (c.author_id && userById.has(c.author_id)) {
      const u = userById.get(c.author_id)!;
      return {
        ...c,
        author: u.name,
        author_avatar_url: u.avatar_url,
        email: u.email || c.email,
      };
    }
    return c;
  });
}

export async function countPendingComments(db: D1Database): Promise<number> {
  const row = await db
    .prepare("SELECT COUNT(*) as c FROM comments WHERE status = 'waiting'")
    .first<{ c: number }>();
  return row?.c ?? 0;
}

export async function createComment(
  db: D1Database,
  data: {
    post_id: number;
    parent_id?: number | null;
    author_id?: number | null;
    author: string;
    email?: string;
    url?: string;
    content: string;
    ip?: string;
    moderation: boolean;
  }
): Promise<Comment> {
  const status = data.moderation ? "waiting" : "approved";
  const result = await db
    .prepare(
      `INSERT INTO comments (post_id, parent_id, author_id, author, email, url, content, ip, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING *`
    )
    .bind(
      data.post_id,
      data.parent_id ?? null,
      data.author_id ?? null,
      data.author,
      data.email ?? "",
      data.url ?? "",
      data.content,
      data.ip ?? "",
      status
    )
    .first<Comment>();
  if (!result) throw new Error("Failed to create comment");
  if (status === "approved") await updatePostCommentCount(db, data.post_id);
  return result;
}

export async function updateCommentStatus(
  db: D1Database,
  id: number,
  status: CommentStatus
): Promise<Comment | null> {
  const existing = await db.prepare("SELECT * FROM comments WHERE id = ?").bind(id).first<Comment>();
  if (!existing) return null;
  await db.prepare("UPDATE comments SET status = ? WHERE id = ?").bind(status, id).run();
  await updatePostCommentCount(db, existing.post_id);
  return db.prepare("SELECT * FROM comments WHERE id = ?").bind(id).first<Comment>();
}

export async function deleteComment(db: D1Database, id: number): Promise<boolean> {
  const existing = await db.prepare("SELECT post_id FROM comments WHERE id = ?").bind(id).first<{ post_id: number }>();
  const r = await db.prepare("DELETE FROM comments WHERE id = ?").bind(id).run();
  if (existing) await updatePostCommentCount(db, existing.post_id);
  return (r.meta.changes ?? 0) > 0;
}

async function updatePostCommentCount(db: D1Database, postId: number): Promise<void> {
  await db
    .prepare(
      `UPDATE posts SET comments_count = (
        SELECT COUNT(*) FROM comments WHERE post_id = ? AND status = 'approved'
      ) WHERE id = ?`
    )
    .bind(postId, postId)
    .run();
}

export function buildCommentTree(comments: Comment[]): Array<Comment & { replies: Comment[] }> {
  const map = new Map<number, Comment & { replies: Comment[] }>();
  const roots: Array<Comment & { replies: Comment[] }> = [];
  for (const c of comments) map.set(c.id, { ...c, replies: [] });
  for (const c of comments) {
    const node = map.get(c.id)!;
    if (c.parent_id && map.has(c.parent_id)) {
      map.get(c.parent_id)!.replies.push(node);
    } else {
      roots.push(node);
    }
  }
  roots.sort((a, b) => {
    if ((b.is_topping ?? 0) !== (a.is_topping ?? 0)) return (b.is_topping ?? 0) - (a.is_topping ?? 0);
    return a.created_at.localeCompare(b.created_at);
  });
  return roots;
}

export async function likeComment(db: D1Database, id: number): Promise<Comment | null> {
  const existing = await db.prepare("SELECT id FROM comments WHERE id = ? AND status = 'approved'").bind(id).first();
  if (!existing) return null;
  await db.prepare("UPDATE comments SET like_count = COALESCE(like_count, 0) + 1 WHERE id = ?").bind(id).run();
  return db.prepare("SELECT * FROM comments WHERE id = ?").bind(id).first<Comment>();
}

export async function toggleCommentTopping(db: D1Database, id: number): Promise<Comment | null> {
  const existing = await db.prepare("SELECT * FROM comments WHERE id = ?").bind(id).first<Comment>();
  if (!existing || existing.parent_id) return null;
  const next = existing.is_topping ? 0 : 1;
  if (next) {
    await db
      .prepare("UPDATE comments SET is_topping = 0 WHERE post_id = ? AND parent_id IS NULL AND id != ?")
      .bind(existing.post_id, id)
      .run();
  }
  await db.prepare("UPDATE comments SET is_topping = ? WHERE id = ?").bind(next, id).run();
  return db.prepare("SELECT * FROM comments WHERE id = ?").bind(id).first<Comment>();
}

export async function toggleCommentHot(db: D1Database, id: number): Promise<Comment | null> {
  const existing = await db.prepare("SELECT * FROM comments WHERE id = ?").bind(id).first<Comment>();
  if (!existing) return null;
  const next = existing.is_hot ? 0 : 1;
  await db.prepare("UPDATE comments SET is_hot = ? WHERE id = ?").bind(next, id).run();
  return db.prepare("SELECT * FROM comments WHERE id = ?").bind(id).first<Comment>();
}

export async function getCommentById(db: D1Database, id: number): Promise<Comment | null> {
  return db.prepare("SELECT * FROM comments WHERE id = ?").bind(id).first<Comment>();
}
