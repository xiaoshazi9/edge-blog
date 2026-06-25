import { Hono } from "hono";
import type { Env } from "../env";
import { authMiddleware } from "../middleware/auth";
import * as postService from "../services/post.service";
import * as tagService from "../services/tag.service";
import * as navService from "../services/nav.service";
import * as themeService from "../services/theme.service";
import * as categoryService from "../services/category.service";
import * as commentService from "../services/comment.service";
import * as mediaService from "../services/media.service";
import {
  getSiteSettings,
  setSettings,
  getDashboardStats,
  bumpCacheVersion,
} from "../services/settings.service";
import { validateRouteTemplate } from "../lib/router";
import { PERMALINK_PRESETS } from "../lib/types";
import { getRoutePreview } from "../services/route-preview.service";
import * as userService from "../services/user.service";
import { exportBackup, importBackup } from "../services/backup.service";
import {
  getImageHostSettings,
  saveImageHostSettings,
  uploadEditorImage,
  uploadEditorAttachment,
  uploadMediaFile,
  testImageHost,
} from "../services/image-host.service";
import { renderPostContent } from "../services/content-render.service";
import { fetchArticlePreview, applyImportImageRehost } from "../services/article-import.service";
import type { AuthVariables } from "../middleware/auth";

const admin = new Hono<{ Bindings: Env; Variables: AuthVariables }>();
admin.use("/*", authMiddleware);

const SKIP_CACHE_INVALIDATE = [
  /^\/account\//,
  /^\/preview\//,
  /^\/settings\/image-host\/test$/,
  /^\/settings\/cache\/purge$/,
  /^\/upload/,
  /^\/import\/fetch$/,
];

admin.use("*", async (c, next) => {
  await next();
  if (!["POST", "PUT", "DELETE"].includes(c.req.method)) return;
  if (c.res.status >= 400) return;
  if (SKIP_CACHE_INVALIDATE.some((re) => re.test(c.req.path))) return;
  await bumpCacheVersion(c.env.DB);
});

// --- Account ---
admin.put("/account/password", async (c) => {
  const user = c.get("user");
  const body = await c.req.json<{ old_password?: string; new_password?: string }>();
  if (!body.old_password || !body.new_password) {
    return c.json({ error: "Old and new password required" }, 400);
  }
  if (body.new_password.length < 6) {
    return c.json({ error: "New password must be at least 6 characters" }, 400);
  }
  const ok = await userService.changePassword(
    c.env.DB,
    user.sub,
    body.old_password,
    body.new_password
  );
  if (!ok) return c.json({ error: "Invalid current password" }, 400);
  return c.json({ ok: true });
});

// --- Users ---
admin.get("/users", async (c) => {
  return c.json(await userService.listUsers(c.env.DB));
});

admin.post("/users", async (c) => {
  const body = await c.req.json<{
    username: string;
    password: string;
    email?: string;
    display_name?: string;
    role?: userService.UserRole;
    status?: userService.UserStatus;
  }>();
  try {
    const user = await userService.createUser(c.env.DB, body);
    return c.json(user, 201);
  } catch (e) {
    return c.json({ error: e instanceof Error ? e.message : "Failed" }, 400);
  }
});

admin.put("/users/:id", async (c) => {
  const id = parseInt(c.req.param("id"), 10);
  const body = await c.req.json<{
    email?: string;
    display_name?: string;
    role?: userService.UserRole;
    status?: userService.UserStatus;
    password?: string;
  }>();
  try {
    const user = await userService.updateUser(c.env.DB, id, body);
    if (!user) return c.json({ error: "Not found" }, 404);
    return c.json(user);
  } catch (e) {
    return c.json({ error: e instanceof Error ? e.message : "Failed" }, 400);
  }
});

admin.delete("/users/:id", async (c) => {
  const id = parseInt(c.req.param("id"), 10);
  if (id === c.get("user").sub) {
    return c.json({ error: "Cannot delete yourself" }, 400);
  }
  try {
    const ok = await userService.deleteUser(c.env.DB, id);
    if (!ok) return c.json({ error: "Not found" }, 404);
    return c.json({ ok: true });
  } catch (e) {
    return c.json({ error: e instanceof Error ? e.message : "Failed" }, 400);
  }
});

// --- Backup ---
admin.get("/backup/export", async (c) => {
  const backup = await exportBackup(c.env.DB);
  const filename = `edge-blog-backup-${new Date().toISOString().slice(0, 10)}.json`;
  return c.json(backup, 200, {
    "Content-Disposition": `attachment; filename="${filename}"`,
  });
});

admin.post("/backup/import", async (c) => {
  const body = await c.req.json();
  try {
    const result = await importBackup(c.env.DB, body);
    return c.json({ ok: true, ...result });
  } catch (e) {
    return c.json({ error: e instanceof Error ? e.message : "Import failed" }, 400);
  }
});

// --- Image host (GitHub / paste upload) ---
admin.get("/settings/image-host", async (c) => {
  return c.json(await getImageHostSettings(c.env.DB, c.env));
});

admin.put("/settings/image-host", async (c) => {
  const body = await c.req.json<{
    paste_enabled?: boolean;
    mode?: "r2" | "github";
    github_owner?: string;
    github_repo?: string;
    github_branch?: string;
    github_path?: string;
    github_attachment_path?: string;
    github_url_rule?: string;
    github_url_template?: string;
    github_token?: string;
  }>();
  await saveImageHostSettings(c.env.DB, body);
  return c.json({ ok: true });
});

admin.post("/settings/image-host/test", async (c) => {
  try {
    const result = await testImageHost(c.env.DB);
    return c.json(result);
  } catch (e) {
    return c.json({ error: e instanceof Error ? e.message : "Test failed" }, 400);
  }
});

admin.post("/upload/image", async (c) => {
  const form = await c.req.formData();
  const raw = form.get("file");
  if (!raw || typeof raw === "string") return c.json({ error: "No file provided" }, 400);
  const file = raw as File;
  try {
    const result = await uploadEditorImage(c.env, file);
    return c.json(result);
  } catch (e) {
    return c.json({ error: e instanceof Error ? e.message : "Upload failed" }, 400);
  }
});

admin.post("/upload/file", async (c) => {
  const form = await c.req.formData();
  const raw = form.get("file");
  if (!raw || typeof raw === "string") return c.json({ error: "No file provided" }, 400);
  const file = raw as File;
  try {
    const result = await uploadEditorAttachment(c.env, file);
    return c.json(result);
  } catch (e) {
    return c.json({ error: e instanceof Error ? e.message : "Upload failed" }, 400);
  }
});

admin.post("/preview/markdown", async (c) => {
  const body = await c.req.json<{ content?: string }>().catch(() => ({ content: "" }));
  const content = body.content ?? "";
  try {
    const html = await renderPostContent(c.env.DB, content);
    return c.json({ html });
  } catch (e) {
    return c.json({ error: e instanceof Error ? e.message : "Preview failed" }, 400);
  }
});

admin.get("/dashboard", async (c) => {
  const stats = await getDashboardStats(c.env.DB);
  return c.json(stats);
});

// --- Posts & Pages ---
admin.get("/posts", async (c) => {
  const page = parseInt(c.req.query("page") || "1", 10);
  const status = c.req.query("status") || undefined;
  const search = c.req.query("search")?.trim() || undefined;
  const categoryRaw = c.req.query("category");
  const categoryId = categoryRaw ? parseInt(categoryRaw, 10) : undefined;
  const type = (c.req.query("type") as "post" | "page") || "post";
  const trashed = c.req.query("trashed") === "1";
  const result = await postService.listPosts(c.env.DB, {
    page,
    pageSize: 20,
    status: trashed ? undefined : status,
    search,
    categoryId: trashed ? undefined : Number.isFinite(categoryId) ? categoryId : undefined,
    type,
    trashed,
    stickyFirst: type === "post" && !search && !status && !categoryId && !trashed,
  });
  return c.json(result);
});

admin.get("/posts/:id", async (c) => {
  const id = parseInt(c.req.param("id"), 10);
  const post = await postService.getPostById(c.env.DB, id);
  if (!post) return c.json({ error: "Not found" }, 404);
  return c.json(post);
});

admin.post("/posts", async (c) => {
  try {
    const body = await c.req.json();
    const post = await postService.createPost(c.env.DB, body);
    await categoryService.refreshCategoryCounts(c.env.DB);
    return c.json(post, 201);
  } catch (e) {
    return c.json({ error: e instanceof Error ? e.message : "Failed" }, 400);
  }
});

admin.put("/posts/:id", async (c) => {
  try {
    const id = parseInt(c.req.param("id"), 10);
    const body = await c.req.json();
    const post = await postService.updatePost(c.env.DB, id, body);
    if (!post) return c.json({ error: "Not found" }, 404);
    await categoryService.refreshCategoryCounts(c.env.DB);
    return c.json(post);
  } catch (e) {
    return c.json({ error: e instanceof Error ? e.message : "Failed" }, 400);
  }
});

admin.put("/posts/:id/sticky", async (c) => {
  const id = parseInt(c.req.param("id"), 10);
  const { is_sticky } = await c.req.json<{ is_sticky?: boolean | number }>();
  const post = await postService.updatePost(c.env.DB, id, { is_sticky: is_sticky ? 1 : 0 });
  if (!post) return c.json({ error: "Not found" }, 404);
  return c.json(post);
});

admin.delete("/posts/:id", async (c) => {
  const id = parseInt(c.req.param("id"), 10);
  const post = await postService.getPostById(c.env.DB, id);
  if (!post) return c.json({ error: "Not found" }, 404);
  const ok =
    post.type === "page"
      ? await postService.permanentlyDeletePost(c.env.DB, id)
      : await postService.trashPost(c.env.DB, id);
  if (!ok) return c.json({ error: "Not found" }, 404);
  await categoryService.refreshCategoryCounts(c.env.DB);
  return c.json({ ok: true });
});

admin.post("/posts/:id/restore", async (c) => {
  const id = parseInt(c.req.param("id"), 10);
  const ok = await postService.restorePost(c.env.DB, id);
  if (!ok) return c.json({ error: "Not found" }, 404);
  await categoryService.refreshCategoryCounts(c.env.DB);
  return c.json({ ok: true });
});

admin.delete("/posts/:id/permanent", async (c) => {
  const id = parseInt(c.req.param("id"), 10);
  const ok = await postService.permanentlyDeletePost(c.env.DB, id);
  if (!ok) return c.json({ error: "Not found" }, 404);
  await categoryService.refreshCategoryCounts(c.env.DB);
  return c.json({ ok: true });
});

admin.post("/posts/reorder", async (c) => {
  const { orders, type = "page" } = await c.req.json<{
    orders: Array<{ id: number; sort_order: number }>;
    type?: string;
  }>();
  const stmt = c.env.DB.prepare("UPDATE posts SET sort_order = ? WHERE id = ? AND type = ?");
  await c.env.DB.batch(orders.map((o) => stmt.bind(o.sort_order, o.id, type)));
  return c.json({ ok: true });
});

// --- Categories ---
admin.get("/categories", async (c) => {
  const items = await categoryService.listCategories(c.env.DB);
  return c.json(items);
});

admin.post("/categories", async (c) => {
  const body = await c.req.json();
  const cat = await categoryService.createCategory(c.env.DB, body);
  return c.json(cat, 201);
});

admin.put("/categories/:id", async (c) => {
  const id = parseInt(c.req.param("id"), 10);
  const body = await c.req.json();
  const cat = await categoryService.updateCategory(c.env.DB, id, body);
  if (!cat) return c.json({ error: "Not found" }, 404);
  return c.json(cat);
});

admin.delete("/categories/:id", async (c) => {
  const id = parseInt(c.req.param("id"), 10);
  const ok = await categoryService.deleteCategory(c.env.DB, id);
  if (!ok) return c.json({ error: "Not found" }, 404);
  return c.json({ ok: true });
});

admin.post("/categories/reorder", async (c) => {
  const { orders } = await c.req.json<{ orders: Array<{ id: number; sort_order: number }> }>();
  await categoryService.reorderCategories(c.env.DB, orders);
  await categoryService.refreshCategoryCounts(c.env.DB);
  return c.json({ ok: true });
});

// --- Tags ---
admin.get("/tags", async (c) => {
  return c.json(await tagService.listTags(c.env.DB));
});

admin.post("/tags", async (c) => {
  return c.json(await tagService.createTag(c.env.DB, await c.req.json()), 201);
});

admin.put("/tags/:id", async (c) => {
  const id = parseInt(c.req.param("id"), 10);
  const tag = await tagService.updateTag(c.env.DB, id, await c.req.json());
  if (!tag) return c.json({ error: "Not found" }, 404);
  return c.json(tag);
});

admin.delete("/tags/:id", async (c) => {
  const ok = await tagService.deleteTag(c.env.DB, parseInt(c.req.param("id"), 10));
  if (!ok) return c.json({ error: "Not found" }, 404);
  return c.json({ ok: true });
});

// --- Keywords ---
admin.get("/keywords", async (c) => {
  return c.json(await tagService.listKeywords(c.env.DB));
});

admin.post("/keywords", async (c) => {
  return c.json(await tagService.createKeyword(c.env.DB, await c.req.json()), 201);
});

admin.put("/keywords/:id", async (c) => {
  const id = parseInt(c.req.param("id"), 10);
  const kw = await tagService.updateKeyword(c.env.DB, id, await c.req.json());
  if (!kw) return c.json({ error: "Not found" }, 404);
  return c.json(kw);
});

admin.delete("/keywords/:id", async (c) => {
  const ok = await tagService.deleteKeyword(c.env.DB, parseInt(c.req.param("id"), 10));
  if (!ok) return c.json({ error: "Not found" }, 404);
  return c.json({ ok: true });
});

// --- Comments ---
admin.get("/comments", async (c) => {
  const page = parseInt(c.req.query("page") || "1", 10);
  const status = c.req.query("status") as "waiting" | "approved" | "spam" | undefined;
  const postIdRaw = c.req.query("post_id");
  const postId = postIdRaw ? parseInt(postIdRaw, 10) : undefined;
  const search = c.req.query("search") || undefined;
  return c.json(
    await commentService.listComments(c.env.DB, {
      page,
      status,
      postId: postId && !Number.isNaN(postId) ? postId : undefined,
      search,
    })
  );
});

admin.put("/comments/:id/status", async (c) => {
  const id = parseInt(c.req.param("id"), 10);
  const { status } = await c.req.json<{ status: "waiting" | "approved" | "spam" }>();
  const comment = await commentService.updateCommentStatus(c.env.DB, id, status);
  if (!comment) return c.json({ error: "Not found" }, 404);
  return c.json(comment);
});

admin.delete("/comments/:id", async (c) => {
  const ok = await commentService.deleteComment(c.env.DB, parseInt(c.req.param("id"), 10));
  if (!ok) return c.json({ error: "Not found" }, 404);
  return c.json({ ok: true });
});

admin.post("/comments/:id/topping", async (c) => {
  const id = parseInt(c.req.param("id"), 10);
  const comment = await commentService.toggleCommentTopping(c.env.DB, id);
  if (!comment) return c.json({ error: "Only top-level comments can be pinned" }, 400);
  return c.json({ ok: true, is_topping: comment.is_topping ?? 0 });
});

admin.post("/comments/:id/hot", async (c) => {
  const id = parseInt(c.req.param("id"), 10);
  const comment = await commentService.toggleCommentHot(c.env.DB, id);
  if (!comment) return c.json({ error: "Not found" }, 404);
  return c.json({ ok: true, is_hot: comment.is_hot ?? 0 });
});

// --- Media ---
admin.get("/media", async (c) => {
  const page = parseInt(c.req.query("page") || "1", 10);
  const source = (c.req.query("source") || "all") as "r2" | "github" | "all";
  const result = await mediaService.listMediaLibrary(c.env, { page, source });
  return c.json(result);
});

admin.get("/attachments", async (c) => {
  const page = parseInt(c.req.query("page") || "1", 10);
  const source = (c.req.query("source") || "all") as "r2" | "github" | "all";
  const result = await mediaService.listAttachmentLibrary(c.env, { page, source });
  return c.json(result);
});

admin.get("/storage/stats", async (c) => {
  const stats = await mediaService.getStorageStats(c.env);
  return c.json(stats);
});

admin.delete("/media/github", async (c) => {
  const path = c.req.query("path");
  if (!path) return c.json({ error: "path required" }, 400);
  const sha = c.req.query("sha") || undefined;
  try {
    await mediaService.deleteMediaLibraryItem(c.env, {
      source: "github",
      filename: path.split("/").pop() || path,
      url: "",
      mime_type: "",
      size_bytes: 0,
      created_at: "",
      github_path: path,
      github_sha: sha,
    });
    return c.json({ ok: true });
  } catch (e) {
    return c.json({ error: e instanceof Error ? e.message : "Delete failed" }, 400);
  }
});

admin.delete("/media/:id", async (c) => {
  const id = parseInt(c.req.param("id"), 10);
  if (Number.isNaN(id)) return c.json({ error: "Invalid id" }, 400);
  try {
    await mediaService.deleteMediaLibraryItem(c.env, {
      source: "r2",
      id,
      filename: "",
      url: "",
      mime_type: "",
      size_bytes: 0,
      created_at: "",
    });
    return c.json({ ok: true });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Delete failed";
    if (msg === "Not found") return c.json({ error: msg }, 404);
    return c.json({ error: msg }, 400);
  }
});

// --- Navigation ---
admin.get("/navigations", async (c) => {
  return c.json(await navService.listNavigations(c.env.DB));
});

admin.post("/navigations", async (c) => {
  return c.json(await navService.createNavigation(c.env.DB, await c.req.json()), 201);
});

admin.put("/navigations/:id", async (c) => {
  const id = parseInt(c.req.param("id"), 10);
  const item = await navService.updateNavigation(c.env.DB, id, await c.req.json());
  if (!item) return c.json({ error: "Not found" }, 404);
  return c.json(item);
});

admin.delete("/navigations/:id", async (c) => {
  const ok = await navService.deleteNavigation(c.env.DB, parseInt(c.req.param("id"), 10));
  if (!ok) return c.json({ error: "Not found" }, 404);
  return c.json({ ok: true });
});

// --- Themes ---
admin.get("/themes", async (c) => {
  const themes = await themeService.listThemes(c.env.DB);
  const active = await themeService.getActiveTheme(c.env.DB);
  return c.json({ themes, active });
});

admin.put("/themes/active", async (c) => {
  const { slug } = await c.req.json<{ slug: string }>();
  const ok = await themeService.setActiveTheme(c.env.DB, slug);
  if (!ok) return c.json({ error: "Theme not found" }, 404);
  return c.json({ ok: true, active: slug });
});

// --- Settings ---
admin.get("/settings", async (c) => {
  return c.json(await getSiteSettings(c.env.DB));
});

admin.put("/settings", async (c) => {
  const body = await c.req.json<Record<string, string>>();
  if (body.widgets_config) {
    // pass through as JSON string
  }
  await setSettings(c.env.DB, body);
  return c.json({ ok: true });
});

admin.get("/routes/preview", async (c) => {
  return c.json(await getRoutePreview(c.env.DB));
});

admin.put("/settings/routes", async (c) => {
  const body = await c.req.json<Record<string, string>>();
  const mapping: Record<string, string> = {};
  const fields: Record<string, string> = {
    post: "route_post",
    tag: "route_tag",
    keyword: "route_keyword",
    category: "route_category",
    page: "route_page",
    archive: "route_archive",
    search: "route_search",
    searchParam: "route_search_param",
    pageSuffix: "page_suffix",
  };
  for (const [key, dbKey] of Object.entries(fields)) {
    if (body[key]) {
      if (key !== "search" && key !== "searchParam" && key !== "pageSuffix") {
        const err = validateRouteTemplate(body[key]);
        if (err) return c.json({ error: err }, 400);
      }
      mapping[dbKey] = body[key];
    }
  }
  await setSettings(c.env.DB, mapping);
  return c.json({ ok: true });
});

admin.put("/settings/permalink", async (c) => {
  const { preset } = await c.req.json<{ preset: string }>();
  const route = PERMALINK_PRESETS[preset];
  if (!route) return c.json({ error: "Unknown preset" }, 400);
  await setSettings(c.env.DB, { permalink_style: preset, route_post: route });
  return c.json({ ok: true, route });
});

admin.put("/settings/widgets", async (c) => {
  const widgets = await c.req.json();
  await setSettings(c.env.DB, { widgets_config: JSON.stringify(widgets) });
  return c.json({ ok: true });
});

admin.put("/settings/zibll-slider", async (c) => {
  const body = await c.req.json();
  await setSettings(c.env.DB, { zibll_home_slider: JSON.stringify(body) });
  return c.json({ ok: true });
});

admin.put("/settings/zibll-theme", async (c) => {
  const body = await c.req.json();
  await setSettings(c.env.DB, { zibll_theme: JSON.stringify(body) });
  return c.json({ ok: true });
});

admin.post("/settings/cache/purge", async (c) => {
  const cache_version = await bumpCacheVersion(c.env.DB);
  return c.json({ ok: true, cache_version });
});

// --- Article import ---
admin.post("/import/fetch", async (c) => {
  try {
    const { url, rehost_images } = await c.req.json<{ url?: string; rehost_images?: boolean }>();
    if (!url?.trim()) return c.json({ error: "请填写文章链接" }, 400);
    const preview = await fetchArticlePreview(url.trim(), {
      env: c.env,
      rehostImages: !!rehost_images,
    });
    return c.json(preview);
  } catch (e) {
    return c.json({ error: e instanceof Error ? e.message : "采集失败" }, 400);
  }
});

admin.post("/import/create", async (c) => {
  try {
    const body = await c.req.json<{
      title?: string;
      content?: string;
      excerpt?: string;
      cover_image?: string;
      source_url?: string;
      status?: string;
      tagNames?: string;
      categoryIds?: number[];
      seo_description?: string;
      append_source?: boolean;
      rehost_images?: boolean;
    }>();
    let content = body.content ?? "";
    let cover_image = body.cover_image ?? "";

    if (body.rehost_images) {
      const rehosted = await applyImportImageRehost(c.env, {
        title: body.title || "",
        content,
        excerpt: body.excerpt || "",
        cover_image,
        source_url: body.source_url || "",
        word_count: 0,
      });
      content = rehosted.content;
      cover_image = rehosted.cover_image;
    }

    if (body.append_source !== false && body.source_url && !content.includes(body.source_url)) {
      content += `\n\n---\n\n> 原文：[${body.source_url}](${body.source_url})`;
    }
    const post = await postService.createPost(c.env.DB, {
      title: (body.title ?? "").trim() || "未命名文章",
      content,
      excerpt: body.excerpt ?? "",
      cover_image,
      status: body.status ?? "draft",
      tagNames: body.tagNames,
      categoryIds: body.categoryIds,
      seo_description: body.seo_description ?? body.excerpt ?? "",
      type: "post",
    });
    await categoryService.refreshCategoryCounts(c.env.DB);
    return c.json(post, 201);
  } catch (e) {
    return c.json({ error: e instanceof Error ? e.message : "导入失败" }, 400);
  }
});

// --- Upload ---
admin.post("/upload", async (c) => {
  const form = await c.req.formData();
  const raw = form.get("file");
  if (!raw || typeof raw === "string") return c.json({ error: "No file provided" }, 400);
  const file = raw as File;
  try {
    const result = await uploadMediaFile(c.env, file);
    return c.json(result);
  } catch (e) {
    return c.json({ error: e instanceof Error ? e.message : "Upload failed" }, 400);
  }
});

export default admin;
