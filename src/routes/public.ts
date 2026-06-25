import { Hono } from "hono";
import type { Env } from "../env";
import { matchRoute } from "../lib/router";
import { getSiteSettings, getRedirect } from "../services/settings.service";
import * as postService from "../services/post.service";
import * as tagService from "../services/tag.service";
import * as categoryService from "../services/category.service";
import * as commentService from "../services/comment.service";
import { buildFeed } from "../services/feed.service";
import {
  buildRenderContext,
  renderHome,
  renderPost,
  renderPage,
  renderTagPage,
  renderCategoryPage,
  renderKeywordPage,
  renderSearchPage,
  renderArchivePage,
  render404,
  buildArchiveUrl,
} from "./public-render";
import { tryServePageCache, htmlWithPageCache } from "../lib/page-cache";
import type { RenderContext } from "./public-render";
import type { Context } from "hono";

const publicRoutes = new Hono<{ Bindings: Env }>();

function respondHtml(c: Context<{ Bindings: Env }>, html: string, ctx: RenderContext, status = 200) {
  return htmlWithPageCache(c, html, ctx.site, !!ctx.currentUser, status);
}

publicRoutes.get("/", async (c) => {
  const ctx = await buildRenderContext(c.env, c.req);
  const cached = await tryServePageCache(c.req.raw, ctx.site, !!ctx.currentUser);
  if (cached) return cached;
  const page = parseInt(c.req.query("page") || "1", 10);
  const result = await postService.listPosts(c.env.DB, {
    page,
    pageSize: ctx.site.posts_per_page,
    status: "published",
    type: "post",
    stickyFirst: true,
  });
  const html = await renderHome(ctx, result.items, {
    page: result.page,
    totalPages: result.totalPages,
  }, c.env.DB);
  return respondHtml(c, html, ctx);
});

publicRoutes.get("/feed", async (c) => {
  const site = await getSiteSettings(c.env.DB);
  const xml = await buildFeed(c.env.DB, site);
  return c.body(xml, 200, { "Content-Type": "application/rss+xml; charset=utf-8" });
});

publicRoutes.get("/rss", (c) => c.redirect("/feed", 301));

publicRoutes.get("/api/captcha", async (c) => {
  const { createCaptchaChallenge } = await import("../services/captcha.service");
  const secret = c.env.JWT_SECRET || "dev-secret-change-me";
  return c.json(await createCaptchaChallenge(secret));
});

function wantsJsonCommentResponse(c: { req: { header: (name: string) => string | undefined } }): boolean {
  const contentType = c.req.header("Content-Type") || "";
  if (contentType.includes("application/json")) return true;
  const accept = c.req.header("Accept") || "";
  if (accept.includes("application/json")) return true;
  return c.req.header("X-Requested-With") === "XMLHttpRequest";
}

publicRoutes.post("/api/comments", async (c) => {
  const site = await getSiteSettings(c.env.DB);
  const { getOptionalUser } = await import("../middleware/auth");
  const { getUserById, isAdminRole } = await import("../services/user.service");
  const contentType = c.req.header("Content-Type") || "";
  const jsonResponse = wantsJsonCommentResponse(c);
  let data: {
    post_id?: number;
    author?: string;
    email?: string;
    url?: string;
    content?: string;
    parent_id?: number;
    captcha_token?: string;
    captcha_answer?: string;
  };

  if (contentType.includes("application/json")) {
    data = await c.req.json();
  } else {
    const form = await c.req.formData();
    data = {
      post_id: parseInt(String(form.get("post_id") || "0"), 10),
      parent_id: form.get("parent_id") ? parseInt(String(form.get("parent_id")), 10) : undefined,
      author: String(form.get("author") || ""),
      email: String(form.get("email") || ""),
      url: String(form.get("url") || ""),
      content: String(form.get("content") || ""),
      captcha_token: String(form.get("captcha_token") || ""),
      captcha_answer: String(form.get("captcha_answer") || ""),
    };
  }

  if (!data.post_id || !data.content?.trim()) {
    return c.json({ error: "Missing required fields" }, 400);
  }

  const content = data.content.trim();
  const minLen = site.comment_min_length;
  if (content.length < minLen) {
    return c.json({ error: `评论至少需要 ${minLen} 个字` }, 400);
  }

  const payload = await getOptionalUser(c);
  let authorId: number | null = null;
  let author = data.author?.trim() || "";
  let email = data.email?.trim() || "";
  let url = data.url?.trim() || "";
  let authorUser: Awaited<ReturnType<typeof getUserById>> = null;

  if (site.comment_require_login) {
    if (!payload) return c.json({ error: "Login required" }, 401);
    const user = await getUserById(c.env.DB, payload.sub);
    if (!user || user.status !== "active") return c.json({ error: "Login required" }, 401);
    authorUser = user;
    authorId = user.id;
    author = user.display_name || user.username;
    email = user.email;
  } else if (!site.comment_allow_guest) {
    if (!payload) return c.json({ error: "Login required" }, 403);
    const user = await getUserById(c.env.DB, payload.sub);
    if (!user || user.status !== "active") return c.json({ error: "Login required" }, 403);
    authorUser = user;
    authorId = user.id;
    author = user.display_name || user.username;
    email = user.email;
  } else if (payload) {
    const user = await getUserById(c.env.DB, payload.sub);
    if (user && user.status === "active") {
      authorUser = user;
      authorId = user.id;
      author = user.display_name || user.username;
      email = user.email;
    }
  }

  if (!author) return c.json({ error: "Author required" }, 400);
  if (authorId && !email) {
    email = `${authorId}@user.local`;
  }
  if (site.comment_require_email && !email && !authorId) {
    return c.json({ error: "Email required" }, 400);
  }

  const { shouldRequireCommentCaptcha } = await import("../services/user.service");
  if (shouldRequireCommentCaptcha(site.comment_captcha, authorUser)) {
    const { verifyCaptchaAnswer } = await import("../services/captcha.service");
    const secret = c.env.JWT_SECRET || "dev-secret-change-me";
    const ok = await verifyCaptchaAnswer(secret, data.captcha_token, data.captcha_answer);
    if (!ok) return c.json({ error: "验证码错误" }, 400);
  }

  const post = await postService.getPostById(c.env.DB, data.post_id);
  if (!post || !post.allow_comment) return c.json({ error: "Comments closed" }, 403);

  const moderation =
    site.comment_moderation && !(authorUser && isAdminRole(authorUser.role));

  const comment = await commentService.createComment(c.env.DB, {
    post_id: data.post_id,
    parent_id: data.parent_id,
    author_id: authorId,
    author,
    email,
    url,
    content,
    ip: c.req.header("CF-Connecting-IP") || "",
    moderation,
  });

  const pending = comment.status === "waiting";
  if (!pending) {
    const { bumpCacheVersion } = await import("../services/settings.service");
    await bumpCacheVersion(c.env.DB);
  }
  if (jsonResponse) {
    return c.json({ ok: true, comment, pending });
  }
  const referer = c.req.header("Referer") || "/";
  try {
    const url = new URL(referer, c.req.url);
    url.searchParams.set("comment", pending ? "pending" : "");
    if (!pending) url.searchParams.delete("comment");
    const redirectPath = url.pathname + (url.searchParams.toString() ? `?${url.searchParams}` : "");
    return c.redirect(redirectPath, 303);
  } catch {
    const join = referer.includes("?") ? "&" : "?";
    return c.redirect(referer + (pending ? `${join}comment=pending` : ""), 303);
  }
});

publicRoutes.post("/api/comments/:id/like", async (c) => {
  const id = parseInt(c.req.param("id"), 10);
  if (!id) return c.json({ error: "Invalid id" }, 400);
  const comment = await commentService.likeComment(c.env.DB, id);
  if (!comment) return c.json({ error: "Not found" }, 404);
  return c.json({ ok: true, like_count: comment.like_count ?? 0 });
});

publicRoutes.post("/api/posts/:id/like", async (c) => {
  const id = parseInt(c.req.param("id"), 10);
  if (!id) return c.json({ error: "Invalid id" }, 400);
  const post = await postService.likePost(c.env.DB, id);
  if (!post) return c.json({ error: "Not found" }, 404);
  return c.json({ ok: true, like_count: post.like_count ?? 0 });
});

publicRoutes.get("/uploads/*", async (c) => {
  if (!c.env.MEDIA) return c.notFound();
  const key = c.req.path.slice(1);
  const obj = await c.env.MEDIA.get(key);
  if (!obj) return c.notFound();
  const headers = new Headers();
  obj.writeHttpMetadata(headers);
  headers.set("Cache-Control", "public, max-age=31536000");
  return new Response(obj.body, { headers });
});

publicRoutes.get("*", async (c) => {
  const pathname = new URL(c.req.url).pathname;

  const redirect = await getRedirect(c.env.DB, pathname);
  if (redirect) return c.redirect(redirect.to_path, redirect.status_code as 301 | 302);

  const ctx = await buildRenderContext(c.env, c.req);
  const cached = await tryServePageCache(c.req.raw, ctx.site, !!ctx.currentUser);
  if (cached) return cached;
  const routes = ctx.site.routes;
  const matched = matchRoute(pathname, routes);

  if (!matched) {
    return respondHtml(c, await render404(ctx), ctx, 404);
  }

  const page = parseInt(c.req.query("page") || "1", 10);

  if (matched.type === "search") {
    const query = c.req.query(routes.searchParam) || c.req.query("s") || c.req.query("q") || "";
    const result = await postService.listPosts(c.env.DB, {
      page,
      pageSize: ctx.site.posts_per_page,
      status: "published",
      type: "post",
      search: query || undefined,
    });
    return respondHtml(
      c,
      await renderSearchPage(ctx, query, result.items, {
        page: result.page,
        totalPages: result.totalPages,
      }, c.env.DB),
      ctx
    );
  }

  if (matched.type === "archive") {
    const { year, month } = matched.params;
    const title = month ? `${year}年${month}月` : `${year}年`;
    const baseUrl = buildArchiveUrl(routes, year, month);
    const result = await postService.listPosts(c.env.DB, {
      page,
      pageSize: ctx.site.posts_per_page,
      status: "published",
      type: "post",
      year,
      month,
    });
    return respondHtml(
      c,
      await renderArchivePage(ctx, title, result.items, {
        page: result.page,
        totalPages: result.totalPages,
      }, baseUrl, c.env.DB),
      ctx
    );
  }

  if (matched.type === "post") {
    const slug = matched.params.slug;
    const post = await postService.getPostBySlug(c.env.DB, slug, "post");
    if (!post || post.status !== "published" || post.visibility === "hidden") {
      return respondHtml(c, await render404(ctx), ctx, 404);
    }
    await postService.incrementViewCount(c.env.DB, post.id);
    const comments = await commentService.getApprovedCommentsForPost(c.env.DB, post.id);
    const originUrl = new URL(c.req.url).origin;
    return respondHtml(c, await renderPost(ctx, post, comments, c.env.DB, originUrl), ctx);
  }

  if (matched.type === "page") {
    const slug = matched.params.slug;
    const pg = await postService.getPostBySlug(c.env.DB, slug, "page");
    if (!pg || pg.status !== "published") return respondHtml(c, await render404(ctx), ctx, 404);
    return respondHtml(c, await renderPage(ctx, pg, c.env.DB), ctx);
  }

  if (matched.type === "category") {
    const slug = matched.params.slug;
    const cat = await categoryService.getCategoryBySlug(c.env.DB, slug);
    if (!cat) return respondHtml(c, await render404(ctx), ctx, 404);
    const result = await postService.listPosts(c.env.DB, {
      page,
      pageSize: ctx.site.posts_per_page,
      status: "published",
      type: "post",
      categorySlug: slug,
    });
    return respondHtml(
      c,
      await renderCategoryPage(ctx, cat, result.items, {
        page: result.page,
        totalPages: result.totalPages,
        total: result.total,
      }, c.env.DB),
      ctx
    );
  }

  if (matched.type === "tag") {
    const slug = matched.params.slug;
    const tag = await tagService.getTagBySlug(c.env.DB, slug);
    if (!tag) return respondHtml(c, await render404(ctx), ctx, 404);
    const result = await postService.listPosts(c.env.DB, {
      page,
      pageSize: ctx.site.posts_per_page,
      status: "published",
      type: "post",
      tagSlug: slug,
    });
    return respondHtml(
      c,
      await renderTagPage(ctx, tag, result.items, {
        page: result.page,
        totalPages: result.totalPages,
        total: result.total,
      }, c.env.DB),
      ctx
    );
  }

  if (matched.type === "keyword") {
    const slug = matched.params.slug;
    const keyword = await tagService.getKeywordBySlug(c.env.DB, slug);
    if (!keyword) return respondHtml(c, await render404(ctx), ctx, 404);
    const result = await postService.getPublishedPostsByKeywordSlug(
      c.env.DB,
      slug,
      page,
      ctx.site.posts_per_page
    );
    return respondHtml(
      c,
      await renderKeywordPage(ctx, keyword, result.items, {
        page: result.page,
        totalPages: result.totalPages,
      }, c.env.DB),
      ctx
    );
  }

  return respondHtml(c, await render404(ctx), ctx, 404);
});

export default publicRoutes;
