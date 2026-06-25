import type { WidgetsConfig, ArchiveMonth, Post, Tag, Category, Comment, Keyword, PublicUser } from "../lib/types";
import { getSiteSettings } from "./settings.service";
import { listCategories, buildCategoryTree } from "./category.service";
import { enrichPostsForList } from "./post.service";
import { buildPostUrl, buildCategoryUrl, buildArchiveUrl, buildSearchUrl, buildTagUrl, buildKeywordUrl } from "../lib/router";
import { escapeHtml, formatDate, truncate } from "../lib/markdown";
import {
  renderZibllSidebarUser,
  renderZibllWidgetSearch,
  renderZibllTagCloud,
  renderZibllHotPosts,
} from "../themes/zibll-render";

export async function getWidgetsConfig(db: D1Database): Promise<WidgetsConfig> {
  const settings = await getSiteSettings(db);
  return settings.widgets;
}

export async function getArchiveMonths(db: D1Database): Promise<ArchiveMonth[]> {
  const { results } = await db
    .prepare(
      `SELECT strftime('%Y', published_at) as year, strftime('%m', published_at) as month, COUNT(*) as count
       FROM posts WHERE status = 'published' AND type = 'post' AND published_at IS NOT NULL AND deleted_at IS NULL
       GROUP BY year, month ORDER BY year DESC, month DESC LIMIT 24`
    )
    .all<ArchiveMonth>();
  return results ?? [];
}

export type SidebarData = {
  recentPosts: Post[];
  hotPosts: Post[];
  recentComments: Array<Comment & { post_title: string }>;
  categories: ReturnType<typeof buildCategoryTree>;
  archives: ArchiveMonth[];
  tags: Tag[];
  keywords: Keyword[];
};

export async function loadSidebarData(db: D1Database): Promise<SidebarData> {
  const widgets = await getWidgetsConfig(db);

  const [recentPosts, hotPosts, recentComments, categories, archives, tags, keywords] = await Promise.all([
    widgets.recent_posts
      ? db
          .prepare(
            "SELECT * FROM posts WHERE status='published' AND type='post' AND deleted_at IS NULL ORDER BY published_at DESC LIMIT 5"
          )
          .all<Post>()
          .then(async (r) => {
            const posts = r.results ?? [];
            return posts.length ? await enrichPostsForList(db, posts) : [];
          })
      : Promise.resolve([]),
    db
      .prepare(
        "SELECT * FROM posts WHERE status='published' AND type='post' AND deleted_at IS NULL ORDER BY view_count DESC, published_at DESC LIMIT 6"
      )
      .all<Post>()
      .then(async (r) => {
        const posts = r.results ?? [];
        return posts.length ? await enrichPostsForList(db, posts) : [];
      }),
    widgets.recent_comments
      ? db
          .prepare(
            `SELECT c.*, p.title as post_title FROM comments c
             JOIN posts p ON p.id = c.post_id
             WHERE c.status = 'approved' ORDER BY c.created_at DESC LIMIT 5`
          )
          .all<Comment & { post_title: string }>()
          .then((r) => r.results ?? [])
      : Promise.resolve([]),
    widgets.categories ? listCategories(db).then(buildCategoryTree) : Promise.resolve([]),
    widgets.archives ? getArchiveMonths(db) : Promise.resolve([]),
    widgets.tag_cloud
      ? db.prepare("SELECT * FROM tags ORDER BY name ASC LIMIT 30").all<Tag>().then((r) => r.results ?? [])
      : Promise.resolve([]),
    widgets.keyword_cloud
      ? db.prepare("SELECT * FROM keywords ORDER BY name ASC LIMIT 30").all<Keyword>().then((r) => r.results ?? [])
      : Promise.resolve([]),
  ]);

  return { recentPosts, hotPosts, recentComments, categories, archives, tags, keywords };
}

function renderCategoryTree(
  nodes: Array<Category & { children?: Category[] }>,
  routes: import("../lib/types").RouteSettings,
  depth = 0
): string {
  return nodes
    .map((c) => {
      const url = buildCategoryUrl(routes, c);
      const indent = depth > 0 ? ` style="padding-left:${depth * 12}px"` : "";
      const childHtml =
        c.children && c.children.length > 0
          ? `<ul>${renderCategoryTree(c.children as Array<Category & { children?: Category[] }>, routes, depth + 1)}</ul>`
          : "";
      return `<li${indent}><a href="${escapeHtml(url)}">${escapeHtml(c.name)}</a> <span class="count">(${c.post_count})</span>${childHtml}</li>`;
    })
    .join("");
}

export function renderSidebar(
  data: SidebarData,
  site: Awaited<ReturnType<typeof getSiteSettings>>,
  opts: { themeSlug?: string; currentUser?: PublicUser | null } = {}
): string {
  if (opts.themeSlug === "zibll") {
    return renderZibllSidebar(data, site, opts.currentUser ?? null);
  }
  const routes = site.routes;
  const parts: string[] = [];

  if (site.widgets.search) {
    parts.push(`<div class="widget widget-search">
      <h3>搜索</h3>
      <form action="${escapeHtml(buildSearchUrl(routes))}" method="get">
        <input type="search" name="${escapeHtml(routes.searchParam)}" placeholder="搜索...">
        <button type="submit">→</button>
      </form>
    </div>`);
  }

  if (site.widgets.recent_posts && data.recentPosts.length > 0) {
    parts.push(`<div class="widget widget-recent-posts">
      <h3>最新文章</h3>
      <ul>${data.recentPosts
        .map((p) => {
          const url = buildPostUrl(routes, p);
          return `<li><a href="${escapeHtml(url)}">${escapeHtml(p.title)}</a></li>`;
        })
        .join("")}</ul>
    </div>`);
  }

  if (site.widgets.recent_comments && data.recentComments.length > 0) {
    parts.push(`<div class="widget widget-recent-comments">
      <h3>最新回复</h3>
      <ul>${data.recentComments
        .map(
          (c) =>
            `<li><span class="author">${escapeHtml(c.author)}</span>：${escapeHtml(truncate(c.content, 40))}</li>`
        )
        .join("")}</ul>
    </div>`);
  }

  if (site.widgets.categories && data.categories.length > 0) {
    parts.push(`<div class="widget widget-categories">
      <h3>分类</h3>
      <ul>${renderCategoryTree(data.categories, routes)}</ul>
    </div>`);
  }

  if (site.widgets.archives && data.archives.length > 0) {
    parts.push(`<div class="widget widget-archives">
      <h3>归档</h3>
      <ul>${data.archives
        .map((a) => {
          const url = buildArchiveUrl(routes, a.year, a.month);
          return `<li><a href="${escapeHtml(url)}">${a.year}年${a.month}月</a> (${a.count})</li>`;
        })
        .join("")}</ul>
    </div>`);
  }

  if (site.widgets.tag_cloud && data.tags.length > 0) {
    parts.push(`<div class="widget widget-tags">
      <h3>标签云</h3>
      <div class="tag-cloud">${data.tags
        .map((t) => `<a class="tag-link" href="${escapeHtml(buildTagUrl(routes, t))}">${escapeHtml(t.name)}</a>`)
        .join("")}</div>
    </div>`);
  }

  if (site.widgets.keyword_cloud && data.keywords.length > 0) {
    parts.push(`<div class="widget widget-keywords">
      <h3>关键词云</h3>
      <div class="tag-cloud">${data.keywords
        .map((k) => `<a class="kw-link" href="${escapeHtml(buildKeywordUrl(routes, k))}">${escapeHtml(k.name)}</a>`)
        .join("")}</div>
    </div>`);
  }

  return parts.length > 0 ? `<aside class="sidebar">${parts.join("")}</aside>` : "";
}

function renderZibllSidebar(
  data: SidebarData,
  site: Awaited<ReturnType<typeof getSiteSettings>>,
  currentUser: PublicUser | null
): string {
  const routes = site.routes;
  const parts: string[] = [];

  parts.push(renderZibllSidebarUser(currentUser, site.allow_registration, site.zibll_theme));

  if (site.widgets.tag_cloud && data.tags.length > 0) {
    parts.push(renderZibllTagCloud(data.tags, routes));
  }

  if (data.hotPosts.length > 0) {
    parts.push(renderZibllHotPosts(data.hotPosts, routes, site.zibll_theme));
  }

  if (site.widgets.search) {
    parts.push(renderZibllWidgetSearch(routes));
  }


  if (site.widgets.categories && data.categories.length > 0) {
    parts.push(`<div class="theme-box mb20">
  <div class="box-body notop"><div class="title-theme">分类</div></div>
  <div class="zib-widget padding-10">
  <ul class="list-unstyled mb0">${renderCategoryTree(data.categories, routes)}</ul>
  </div>
</div>`);
  }

  if (site.widgets.archives && data.archives.length > 0) {
    parts.push(`<div class="theme-box mb20">
  <div class="box-body notop"><div class="title-theme">归档</div></div>
  <div class="zib-widget padding-10">
  <ul class="list-unstyled mb0">${data.archives
    .map((a) => {
      const url = buildArchiveUrl(routes, a.year, a.month);
      return `<li class="mb6"><a href="${escapeHtml(url)}">${a.year}年${a.month}月</a> <span class="muted-2-color em09">(${a.count})</span></li>`;
    })
    .join("")}</ul>
  </div>
</div>`);
  }

  return parts.length > 0 ? `<div class="sidebar">${parts.join("")}</div>` : "";
}
