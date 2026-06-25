import type { Paginated, Post, PostWithRelations, Tag, Category, ContentType } from "../lib/types";
import { slugify } from "../lib/router";
import { syncPostCategories } from "./category.service";
import { getFieldsForContent, syncContentFields } from "./field.service";

export type ListContentOpts = {
  page?: number;
  pageSize?: number;
  status?: string;
  type?: ContentType;
  tagSlug?: string;
  categorySlug?: string;
  categoryId?: number;
  search?: string;
  year?: string;
  month?: string;
  stickyFirst?: boolean;
  /** true = only trashed; default excludes trashed rows */
  trashed?: boolean;
};

export async function listPosts(db: D1Database, opts: ListContentOpts = {}): Promise<Paginated<Post>> {
  const page = opts.page ?? 1;
  const pageSize = opts.pageSize ?? 10;
  const offset = (page - 1) * pageSize;
  const conditions: string[] = [];
  const binds: unknown[] = [];

  conditions.push("p.type = ?");
  binds.push(opts.type ?? "post");

  if (opts.trashed) {
    conditions.push("p.deleted_at IS NOT NULL");
  } else {
    conditions.push("p.deleted_at IS NULL");
  }

  if (opts.status) {
    conditions.push("p.status = ?");
    binds.push(opts.status);
  }
  if (opts.tagSlug) {
    conditions.push(
      "EXISTS (SELECT 1 FROM post_tags pt JOIN tags t ON t.id = pt.tag_id WHERE pt.post_id = p.id AND t.slug = ?)"
    );
    binds.push(opts.tagSlug);
  }
  if (opts.categorySlug) {
    conditions.push(
      "EXISTS (SELECT 1 FROM post_categories pc JOIN categories c ON c.id = pc.category_id WHERE pc.post_id = p.id AND c.slug = ?)"
    );
    binds.push(opts.categorySlug);
  }
  if (opts.categoryId) {
    conditions.push(
      "EXISTS (SELECT 1 FROM post_categories pc WHERE pc.post_id = p.id AND pc.category_id = ?)"
    );
    binds.push(opts.categoryId);
  }
  if (opts.year && opts.month) {
    conditions.push("strftime('%Y', p.published_at) = ? AND strftime('%m', p.published_at) = ?");
    binds.push(opts.year, opts.month.padStart(2, "0"));
  }
  if (opts.search) {
    conditions.push("(p.title LIKE ? OR p.content LIKE ? OR p.excerpt LIKE ?)");
    const q = `%${opts.search}%`;
    binds.push(q, q, q);
  }

  const where = `WHERE ${conditions.join(" AND ")}`;
  const countRow = await db
    .prepare(`SELECT COUNT(*) as total FROM posts p ${where}`)
    .bind(...binds)
    .first<{ total: number }>();
  const total = countRow?.total ?? 0;

  const order = opts.trashed
    ? "p.deleted_at DESC"
    : opts.type === "page"
      ? "p.sort_order ASC, p.created_at DESC"
      : opts.stickyFirst
        ? "p.is_sticky DESC, COALESCE(p.published_at, p.created_at) DESC"
        : "COALESCE(p.published_at, p.created_at) DESC";

  const { results } = await db
    .prepare(`SELECT p.* FROM posts p ${where} ORDER BY ${order} LIMIT ? OFFSET ?`)
    .bind(...binds, pageSize, offset)
    .all<Post>();

  return {
    items: results ?? [],
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize) || 1,
  };
}

export type PostListItem = Post & {
  categories: Category[];
  tags: Tag[];
  /** 列表缩略图（封面或正文首图，已按图床规则重写） */
  list_thumb?: string;
};

export async function enrichPostsForList(db: D1Database, posts: Post[]): Promise<PostListItem[]> {
  if (posts.length === 0) return [];
  const ids = posts.map((p) => p.id);
  const placeholders = ids.map(() => "?").join(",");

  const { results: catRows } = await db
    .prepare(
      `SELECT pc.post_id, c.id, c.name, c.slug, c.description, c.parent_id, c.sort_order, c.post_count, c.created_at
       FROM post_categories pc JOIN categories c ON c.id = pc.category_id
       WHERE pc.post_id IN (${placeholders})`
    )
    .bind(...ids)
    .all<Category & { post_id: number }>();

  const { results: tagRows } = await db
    .prepare(
      `SELECT pt.post_id, t.id, t.name, t.slug, t.description, t.created_at
       FROM post_tags pt JOIN tags t ON t.id = pt.tag_id
       WHERE pt.post_id IN (${placeholders})`
    )
    .bind(...ids)
    .all<Tag & { post_id: number }>();

  const catMap = new Map<number, Category[]>();
  const tagMap = new Map<number, Tag[]>();
  for (const row of catRows ?? []) {
    const { post_id, ...cat } = row;
    if (!catMap.has(post_id)) catMap.set(post_id, []);
    catMap.get(post_id)!.push(cat);
  }
  for (const row of tagRows ?? []) {
    const { post_id, ...tag } = row;
    if (!tagMap.has(post_id)) tagMap.set(post_id, []);
    tagMap.get(post_id)!.push(tag);
  }

  const { getGitHubConfig } = await import("./image-host.service");
  const { rewriteGitHubImageUrlIfMatch } = await import("./github-image.service");
  const { extractFirstImageUrl } = await import("../lib/markdown");
  const config = await getGitHubConfig(db);

  return posts.map((p) => {
    const rawThumb = p.cover_image?.trim() || extractFirstImageUrl(p.content) || "";
    const list_thumb = rawThumb ? rewriteGitHubImageUrlIfMatch(rawThumb, config) : "";
    return {
      ...p,
      cover_image: p.cover_image ? rewriteGitHubImageUrlIfMatch(p.cover_image, config) : p.cover_image,
      list_thumb,
      categories: catMap.get(p.id) ?? [],
      tags: tagMap.get(p.id) ?? [],
    };
  });
}

export async function getPostBySlug(
  db: D1Database,
  slug: string,
  type?: ContentType
): Promise<PostWithRelations | null> {
  let post: Post | null;
  if (type) {
    post = await db
      .prepare("SELECT * FROM posts WHERE slug = ? AND type = ? AND deleted_at IS NULL")
      .bind(slug, type)
      .first<Post>();
  } else {
    post = await db
      .prepare("SELECT * FROM posts WHERE slug = ? AND deleted_at IS NULL")
      .bind(slug)
      .first<Post>();
  }
  if (!post) return null;
  return attachRelations(db, post);
}

export async function getPostById(db: D1Database, id: number): Promise<PostWithRelations | null> {
  const post = await db.prepare("SELECT * FROM posts WHERE id = ?").bind(id).first<Post>();
  if (!post) return null;
  return attachRelations(db, post);
}

async function attachRelations(db: D1Database, post: Post): Promise<PostWithRelations> {
  const { results: tags } = await db
    .prepare(`SELECT t.* FROM tags t JOIN post_tags pt ON pt.tag_id = t.id WHERE pt.post_id = ?`)
    .bind(post.id)
    .all<Tag>();
  const { results: keywords } = await db
    .prepare(`SELECT k.* FROM keywords k JOIN post_keywords pk ON pk.keyword_id = k.id WHERE pk.post_id = ?`)
    .bind(post.id)
    .all<{ id: number; name: string; slug: string; description: string; created_at: string }>();
  const { results: categories } = await db
    .prepare(`SELECT c.* FROM categories c JOIN post_categories pc ON pc.category_id = c.id WHERE pc.post_id = ?`)
    .bind(post.id)
    .all<Category>();
  const fields = await getFieldsForContent(db, post.id);
  return { ...post, tags: tags ?? [], keywords: keywords ?? [], categories: categories ?? [], fields };
}

export type ContentInput = {
  title: string;
  slug?: string;
  excerpt?: string;
  content?: string;
  cover_image?: string;
  status?: string;
  type?: ContentType;
  sort_order?: number;
  is_sticky?: number;
  template?: string;
  allow_comment?: number;
  visibility?: string;
  password?: string;
  seo_description?: string;
  tagIds?: number[];
  tagNames?: string;
  keywordIds?: number[];
  keywordNames?: string;
  categoryIds?: number[];
  fields?: Array<{ name: string; type?: string; value: string }>;
};

export function assertPublishableTitle(title: string | undefined, status: string | undefined): void {
  if ((status ?? "draft") !== "published") return;
  if (!(title ?? "").trim()) {
    throw new Error("发布前请填写标题");
  }
}

export async function createPost(db: D1Database, data: ContentInput): Promise<Post> {
  assertPublishableTitle(data.title, data.status);
  const slugInput = data.slug?.trim();
  const now = new Date().toISOString();
  const status = data.status ?? "draft";
  const publishedAt = status === "published" ? now : null;
  const type = data.type ?? "post";
  // 占位 slug，插入后若未填写则改为文章 id
  const insertSlug = slugInput || `_pending_${Date.now()}`;

  const result = await db
    .prepare(
      `INSERT INTO posts (title, slug, excerpt, content, cover_image, status, type, sort_order, is_sticky, template,
        allow_comment, visibility, password, seo_description, published_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING *`
    )
    .bind(
      data.title,
      insertSlug,
      data.excerpt ?? "",
      data.content ?? "",
      data.cover_image ?? "",
      status,
      type,
      data.sort_order ?? 0,
      type === "post" ? (data.is_sticky ?? 0) : 0,
      data.template ?? "",
      data.allow_comment ?? 1,
      data.visibility ?? "public",
      data.password ?? "",
      data.seo_description ?? "",
      publishedAt,
      now
    )
    .first<Post>();

  if (!result) throw new Error("Failed to create content");

  if (!slugInput) {
    const idSlug = String(result.id);
    await db.prepare("UPDATE posts SET slug = ? WHERE id = ?").bind(idSlug, result.id).run();
    result.slug = idSlug;
  }

  await syncRelations(db, result.id, data);
  return result;
}

export async function updatePost(db: D1Database, id: number, data: Partial<ContentInput>): Promise<Post | null> {
  const existing = await db.prepare("SELECT * FROM posts WHERE id = ?").bind(id).first<Post>();
  if (!existing) return null;

  const now = new Date().toISOString();
  const status = data.status ?? existing.status;
  const title = data.title ?? existing.title;
  assertPublishableTitle(title, status);
  let publishedAt = existing.published_at;
  if (status === "published" && !existing.published_at) publishedAt = now;

  const slug =
    data.slug !== undefined ? (data.slug.trim() || String(id)) : existing.slug;

  await db
    .prepare(
      `UPDATE posts SET title=?, slug=?, excerpt=?, content=?, cover_image=?, status=?, type=?,
       sort_order=?, is_sticky=?, template=?, allow_comment=?, visibility=?, password=?, seo_description=?,
       published_at=?, updated_at=? WHERE id=?`
    )
    .bind(
      data.title ?? existing.title,
      slug,
      data.excerpt ?? existing.excerpt,
      data.content ?? existing.content,
      data.cover_image ?? existing.cover_image,
      status,
      data.type ?? existing.type,
      data.sort_order ?? existing.sort_order,
      data.is_sticky !== undefined
        ? data.is_sticky
        : existing.is_sticky ?? 0,
      data.template ?? existing.template,
      data.allow_comment ?? existing.allow_comment,
      data.visibility ?? existing.visibility,
      data.password ?? existing.password,
      data.seo_description ?? existing.seo_description,
      publishedAt,
      now,
      id
    )
    .run();

  await syncRelations(db, id, data);
  return db.prepare("SELECT * FROM posts WHERE id = ?").bind(id).first<Post>();
}

async function syncRelations(db: D1Database, id: number, data: Partial<ContentInput>): Promise<void> {
  if (data.tagIds) await syncPostTags(db, id, data.tagIds);
  if (data.tagNames !== undefined) await syncTagsFromNames(db, id, data.tagNames);
  if (data.keywordIds) await syncPostKeywords(db, id, data.keywordIds);
  if (data.keywordNames !== undefined) await syncKeywordsFromNames(db, id, data.keywordNames);
  if (data.categoryIds) await syncPostCategories(db, id, data.categoryIds);
  if (data.fields) await syncContentFields(db, id, data.fields);
}

export async function syncTagsFromNames(db: D1Database, postId: number, names: string): Promise<void> {
  const seenSlugs = new Set<string>();
  const tagIds: number[] = [];
  for (const raw of names.split(/[,，]/)) {
    const name = raw.trim().replace(/^#+/, "").trim();
    if (!name) continue;
    const slug = slugify(name);
    if (!slug || seenSlugs.has(slug)) continue;
    seenSlugs.add(slug);
    let tag = await db.prepare("SELECT id FROM tags WHERE slug = ?").bind(slug).first<{ id: number }>();
    if (!tag) {
      tag = await db
        .prepare("INSERT INTO tags (name, slug) VALUES (?, ?) RETURNING id")
        .bind(name, slug)
        .first<{ id: number }>();
    }
    if (tag) tagIds.push(tag.id);
  }
  await syncPostTags(db, postId, tagIds);
}

export async function syncKeywordsFromNames(db: D1Database, postId: number, names: string): Promise<void> {
  const seenSlugs = new Set<string>();
  const keywordIds: number[] = [];
  for (const raw of names.split(/[,，]/)) {
    const name = raw.trim().replace(/^#+/, "").trim();
    if (!name) continue;
    const slug = slugify(name);
    if (!slug || seenSlugs.has(slug)) continue;
    seenSlugs.add(slug);
    let kw = await db.prepare("SELECT id FROM keywords WHERE slug = ?").bind(slug).first<{ id: number }>();
    if (!kw) {
      kw = await db
        .prepare("INSERT INTO keywords (name, slug) VALUES (?, ?) RETURNING id")
        .bind(name, slug)
        .first<{ id: number }>();
    }
    if (kw) keywordIds.push(kw.id);
  }
  await syncPostKeywords(db, postId, keywordIds);
}

export async function trashPost(db: D1Database, id: number): Promise<boolean> {
  const now = new Date().toISOString();
  const r = await db
    .prepare("UPDATE posts SET deleted_at = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL")
    .bind(now, now, id)
    .run();
  return (r.meta.changes ?? 0) > 0;
}

export async function restorePost(db: D1Database, id: number): Promise<boolean> {
  const now = new Date().toISOString();
  const r = await db
    .prepare("UPDATE posts SET deleted_at = NULL, updated_at = ? WHERE id = ? AND deleted_at IS NOT NULL")
    .bind(now, id)
    .run();
  return (r.meta.changes ?? 0) > 0;
}

export async function permanentlyDeletePost(db: D1Database, id: number): Promise<boolean> {
  const r = await db.prepare("DELETE FROM posts WHERE id = ?").bind(id).run();
  return (r.meta.changes ?? 0) > 0;
}

/** @deprecated Use trashPost or permanentlyDeletePost */
export async function deletePost(db: D1Database, id: number): Promise<boolean> {
  return permanentlyDeletePost(db, id);
}

export async function incrementViewCount(db: D1Database, id: number): Promise<void> {
  await db.prepare("UPDATE posts SET view_count = view_count + 1 WHERE id = ?").bind(id).run();
}

async function syncPostTags(db: D1Database, postId: number, tagIds: number[]): Promise<void> {
  await db.prepare("DELETE FROM post_tags WHERE post_id = ?").bind(postId).run();
  const unique = [...new Set(tagIds)];
  if (unique.length === 0) return;
  const stmt = db.prepare("INSERT INTO post_tags (post_id, tag_id) VALUES (?, ?)");
  await db.batch(unique.map((tid) => stmt.bind(postId, tid)));
}

async function syncPostKeywords(db: D1Database, postId: number, keywordIds: number[]): Promise<void> {
  await db.prepare("DELETE FROM post_keywords WHERE post_id = ?").bind(postId).run();
  const unique = [...new Set(keywordIds)];
  if (unique.length === 0) return;
  const stmt = db.prepare("INSERT INTO post_keywords (post_id, keyword_id) VALUES (?, ?)");
  await db.batch(unique.map((kid) => stmt.bind(postId, kid)));
}

export async function getPublishedPostsByKeywordSlug(
  db: D1Database,
  keywordSlug: string,
  page = 1,
  pageSize = 10
): Promise<Paginated<Post>> {
  const offset = (page - 1) * pageSize;
  const countRow = await db
    .prepare(
      `SELECT COUNT(*) as total FROM posts p
       JOIN post_keywords pk ON pk.post_id = p.id
       JOIN keywords k ON k.id = pk.keyword_id
       WHERE k.slug = ? AND p.status = 'published' AND p.type = 'post' AND p.deleted_at IS NULL`
    )
    .bind(keywordSlug)
    .first<{ total: number }>();
  const total = countRow?.total ?? 0;
  const { results } = await db
    .prepare(
      `SELECT p.* FROM posts p
       JOIN post_keywords pk ON pk.post_id = p.id
       JOIN keywords k ON k.id = pk.keyword_id
       WHERE k.slug = ? AND p.status = 'published' AND p.type = 'post' AND p.deleted_at IS NULL
       ORDER BY COALESCE(p.published_at, p.created_at) DESC LIMIT ? OFFSET ?`
    )
    .bind(keywordSlug, pageSize, offset)
    .all<Post>();
  return { items: results ?? [], total, page, pageSize, totalPages: Math.ceil(total / pageSize) || 1 };
}

export async function getFeedPosts(db: D1Database, limit = 20): Promise<Post[]> {
  const { results } = await db
    .prepare(
      "SELECT * FROM posts WHERE status='published' AND type='post' AND visibility='public' AND deleted_at IS NULL ORDER BY published_at DESC LIMIT ?"
    )
    .bind(limit)
    .all<Post>();
  return results ?? [];
}

export type AdjacentPost = Pick<Post, "id" | "title" | "slug" | "type"> & {
  categorySlug?: string;
};

/** 上一篇（更早发布）/ 下一篇（更晚发布） */
export async function getAdjacentPosts(
  db: D1Database,
  post: Post
): Promise<{ prev: AdjacentPost | null; next: AdjacentPost | null }> {
  const publishedAt = post.published_at || post.created_at;
  const categorySelect = `(SELECT c.slug FROM categories c
       JOIN post_categories pc ON pc.category_id = c.id
       WHERE pc.post_id = p.id ORDER BY c.sort_order ASC, c.id ASC LIMIT 1) as categorySlug`;
  const prev = await db
    .prepare(
      `SELECT p.id, p.title, p.slug, p.type, ${categorySelect}
       FROM posts p
       WHERE p.status='published' AND p.type='post' AND p.visibility='public' AND p.deleted_at IS NULL AND p.id != ?
         AND datetime(COALESCE(p.published_at, p.created_at)) < datetime(?)
       ORDER BY datetime(COALESCE(p.published_at, p.created_at)) DESC LIMIT 1`
    )
    .bind(post.id, publishedAt)
    .first<AdjacentPost>();
  const next = await db
    .prepare(
      `SELECT p.id, p.title, p.slug, p.type, ${categorySelect}
       FROM posts p
       WHERE p.status='published' AND p.type='post' AND p.visibility='public' AND p.deleted_at IS NULL AND p.id != ?
         AND datetime(COALESCE(p.published_at, p.created_at)) > datetime(?)
       ORDER BY datetime(COALESCE(p.published_at, p.created_at)) ASC LIMIT 1`
    )
    .bind(post.id, publishedAt)
    .first<AdjacentPost>();
  return { prev: prev ?? null, next: next ?? null };
}

export async function likePost(db: D1Database, id: number): Promise<Post | null> {
  const existing = await db
    .prepare("SELECT id FROM posts WHERE id = ? AND status = 'published' AND deleted_at IS NULL")
    .bind(id)
    .first();
  if (!existing) return null;
  await db.prepare("UPDATE posts SET like_count = COALESCE(like_count, 0) + 1 WHERE id = ?").bind(id).run();
  return db.prepare("SELECT * FROM posts WHERE id = ?").bind(id).first<Post>();
}
