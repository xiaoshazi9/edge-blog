import type { Theme, ThemeTemplates } from "../lib/types";
import { setSetting } from "./settings.service";
import { ZIBLL_TEMPLATES } from "../themes/zibll";

export async function listThemes(db: D1Database): Promise<Theme[]> {
  const { results } = await db.prepare("SELECT * FROM themes ORDER BY name ASC").all<Theme>();
  return results ?? [];
}

export async function getActiveTheme(db: D1Database): Promise<string> {
  const row = await db
    .prepare("SELECT value FROM settings WHERE key = 'active_theme'")
    .bind()
    .first<{ value: string }>();
  return row?.value || "default";
}

export async function setActiveTheme(db: D1Database, slug: string): Promise<boolean> {
  const theme = await db.prepare("SELECT slug FROM themes WHERE slug = ?").bind(slug).first();
  if (!theme) return false;
  await setSetting(db, "active_theme", slug);
  return true;
}

export type { ThemeTemplates } from "../lib/types";

const DEFAULT_TEMPLATES: ThemeTemplates = {
  layout: `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>{{document_title}}</title>
  <meta name="description" content="{{meta_description}}">
  <link rel="alternate" type="application/rss+xml" title="{{site_title}} RSS" href="/feed">
  <style>{{css}}</style>
</head>
<body>
  <header class="site-header">
    <div class="container-wide">
      <a href="/" class="logo">{{site_title}}</a>
      <nav>{{navigation}}</nav>
    </div>
  </header>
  <div class="container-wide layout-with-sidebar">
    <main class="main-content">{{content}}</main>
    {{sidebar}}
  </div>
  <footer class="site-footer">
    <div class="container-wide">&copy; {{year}} {{site_title}} · Powered by Edge Blog</div>
  </footer>
</body>
</html>`,
  home: `<section class="hero">
  <h1>{{site_title}}</h1>
  <p>{{site_description}}</p>
</section>
<section class="posts">
  {{posts_list}}
</section>
{{pagination}}`,
  post: `<article class="post-detail">
  {{cover}}
  <h1>{{post_title}}</h1>
  <div class="meta">{{post_date}} · {{view_count}} 次阅读 · {{comments_count}} 条评论</div>
  <div class="tags">{{tags}}</div>
  {{keywords}}
  <div class="content">{{post_content}}</div>
  {{comments}}
</article>`,
  page: `<article class="page-detail">
  <h1>{{post_title}}</h1>
  <div class="content">{{post_content}}</div>
</article>`,
  tag: `<section class="archive">
  <h1>标签：{{tag_name}}</h1>
  <p>{{tag_description}}</p>
  {{posts_list}}
  {{pagination}}
</section>`,
  keyword: `<section class="archive">
  <h1>关键词：{{keyword_name}}</h1>
  <p>{{keyword_description}}</p>
  {{posts_list}}
  {{pagination}}
</section>`,
  category: `<section class="archive">
  <h1>分类：{{category_name}}</h1>
  <p>{{category_description}}</p>
  {{posts_list}}
  {{pagination}}
</section>`,
  archive: `<section class="archive">
  <h1>归档：{{archive_title}}</h1>
  {{posts_list}}
  {{pagination}}
</section>`,
  search: `<section class="search-page">
  <h1>搜索</h1>
  <form action="{{search_url}}" method="get" class="search-form">
    <input type="search" name="{{search_param}}" value="{{query}}" placeholder="输入关键词搜索...">
    <button type="submit">搜索</button>
  </form>
  {{posts_list}}
  {{pagination}}
</section>`,
  css: `:root { --primary: #467b96; --text: #333; --muted: #666; --bg: #fff; --card: #fff; --border: #e6e6e6; }
* { box-sizing: border-box; margin: 0; padding: 0; }
body { font-family: "Helvetica Neue", Arial, "PingFang SC", "Microsoft YaHei", sans-serif; color: var(--text); background: var(--bg); line-height: 1.75; font-size: 14px; }
.container-wide { max-width: 1080px; margin: 0 auto; padding: 0 20px; }
.layout-with-sidebar { display: grid; grid-template-columns: 1fr 280px; gap: 2rem; padding: 1.5rem 20px 3rem; }
.main-content { min-width: 0; }
.site-header { background: var(--card); border-bottom: 1px solid var(--border); padding: 1rem 0; }
.site-header .container-wide { display: flex; align-items: center; justify-content: space-between; }
.logo { font-size: 1.4rem; font-weight: 600; color: var(--primary); text-decoration: none; }
nav a { margin-left: 1.25rem; color: var(--muted); text-decoration: none; }
nav a:hover { color: var(--primary); }
.site-footer { padding: 2rem 0; text-align: center; color: var(--muted); font-size: 12px; border-top: 1px solid var(--border); }
.sidebar .widget { margin-bottom: 1.5rem; padding-bottom: 1rem; border-bottom: 1px solid var(--border); }
.sidebar .widget h3 { font-size: 13px; color: var(--muted); margin-bottom: .75rem; font-weight: 600; }
.sidebar ul { list-style: none; }
.sidebar li { margin-bottom: .4rem; font-size: 13px; }
.sidebar a { color: var(--text); text-decoration: none; }
.sidebar a:hover { color: var(--primary); }
.sidebar .count { color: var(--muted); font-size: 12px; }
.widget-search form { display: flex; }
.widget-search input { flex: 1; padding: .4rem .6rem; border: 1px solid var(--border); font-size: 13px; }
.widget-search button { padding: .4rem .6rem; border: 1px solid var(--border); background: #f5f5f5; cursor: pointer; }
.tag-cloud .tag-link { margin: 0 .25rem .25rem 0; }
.hero { padding: 1rem 0 1.5rem; border-bottom: 1px solid var(--border); margin-bottom: 1.5rem; }
.hero h1 { font-size: 1.5rem; margin-bottom: .35rem; }
.hero p { color: var(--muted); font-size: 13px; }
.post-card { padding: 1.25rem 0; border-bottom: 1px solid var(--border); }
.post-card h2 { font-size: 1.15rem; margin-bottom: .35rem; font-weight: 600; }
.post-card h2 a { color: var(--text); text-decoration: none; }
.post-card h2 a:hover { color: var(--primary); }
.post-card .excerpt { color: var(--muted); font-size: 13px; margin-bottom: .5rem; }
.post-card .meta { font-size: 12px; color: #999; }
.sticky-badge { display: inline-block; font-size: 11px; font-weight: 500; color: #fff; background: var(--primary); padding: .1rem .45rem; border-radius: 3px; vertical-align: middle; margin-right: .35rem; }
.post-card.is-sticky { background: #fafcff; margin: 0 -1rem; padding: 1.25rem 1rem; border-radius: 4px; }
.post-detail h1, .page-detail h1 { font-size: 1.6rem; margin-bottom: .5rem; font-weight: 600; }
.post-detail .meta { color: #999; font-size: 12px; margin-bottom: 1rem; }
.post-detail .content, .page-detail .content { line-height: 1.85; font-size: 15px; }
.post-detail .content h2 { margin: 1.5rem 0 .75rem; font-size: 1.2rem; }
.post-detail .content pre { background: #2d2d2d; color: #f8f8f2; padding: 1rem; border-radius: 4px; overflow-x: auto; font-size: 13px; }
.post-detail .content code { background: #f5f5f5; padding: .1rem .35rem; border-radius: 3px; font-size: .9em; }
.tags { margin-bottom: 1rem; }
.tag-link { display: inline-block; color: var(--primary); font-size: 12px; text-decoration: none; margin-right: .5rem; }
.tag-link:before { content: "#"; opacity: .6; }
.kw-link { display: inline-block; color: #8b5cf6; font-size: 12px; text-decoration: none; margin-right: .5rem; }
.keywords { margin-bottom: 1rem; font-size: 12px; }
.keywords .label { color: var(--muted); margin-right: .25rem; }
.cover-image { width: 100%; max-height: 360px; object-fit: cover; border-radius: 4px; margin-bottom: 1rem; }
.search-form { display: flex; gap: .5rem; margin: 1rem 0; }
.search-form input { flex: 1; padding: .5rem .75rem; border: 1px solid var(--border); }
.search-form button { padding: .5rem 1rem; background: var(--primary); color: #fff; border: none; cursor: pointer; }
.pagination { display: flex; gap: .5rem; justify-content: center; margin: 2rem 0; }
.pagination a, .pagination span { padding: .35rem .7rem; border: 1px solid var(--border); text-decoration: none; color: var(--text); font-size: 13px; }
.pagination a:hover { background: var(--primary); color: #fff; border-color: var(--primary); }
.pagination .current { background: var(--primary); color: #fff; border-color: var(--primary); }
.archive h1 { font-size: 1.3rem; margin-bottom: .5rem; }
.comments-section { margin-top: 2.5rem; padding-top: 1.5rem; border-top: 1px solid var(--border); }
.comments-section h3 { font-size: 1rem; margin-bottom: 1rem; }
.comment-list { list-style: none; }
.comment-item { margin-bottom: 1rem; padding: .75rem; background: #fafafa; border-radius: 4px; }
.comment-author { font-weight: 600; font-size: 13px; margin-bottom: .25rem; }
.comment-meta { font-size: 11px; color: #999; margin-bottom: .35rem; }
.comment-content { font-size: 13px; }
.comment-replies { margin-left: 1.5rem; margin-top: .75rem; }
.comment-form { margin-top: 1rem; }
.comment-form input, .comment-form textarea { width: 100%; padding: .5rem; border: 1px solid var(--border); margin-bottom: .5rem; font-size: 13px; }
.comment-form textarea { min-height: 100px; }
.comment-form button { padding: .5rem 1.25rem; background: var(--primary); color: #fff; border: none; cursor: pointer; font-size: 13px; }
.comment-as { font-size: 13px; margin-bottom: .5rem; color: #666; }
.comment-hint { font-size: 12px; color: #888; margin-top: .5rem; }
.comment-auth { margin-top: 1rem; padding: 1rem; background: #fafafa; border-radius: 4px; }
.comment-auth-tabs { margin: .75rem 0; }
.comment-auth-tabs button { padding: .35rem .75rem; margin-right: .5rem; border: 1px solid var(--border); background: #fff; cursor: pointer; font-size: 13px; }
.comment-auth-tabs button.active { background: var(--primary); color: #fff; border-color: var(--primary); }
.comment-auth-form input { width: 100%; padding: .5rem; border: 1px solid var(--border); margin-bottom: .5rem; font-size: 13px; }
.comment-auth-form button { padding: .5rem 1.25rem; background: var(--primary); color: #fff; border: none; cursor: pointer; font-size: 13px; }
.comment-auth-form.hidden { display: none; }
.comment-auth-msg { font-size: 13px; margin-top: .5rem; }
.comment-auth-msg.err { color: #c0392b; }
.comment-auth-msg.ok { color: #27ae60; }
.hidden { display: none !important; }
@media(max-width:768px) { .layout-with-sidebar { grid-template-columns: 1fr; } .sidebar { order: 2; } }`,
};

export async function loadThemeTemplates(themeSlug: string): Promise<ThemeTemplates> {
  if (themeSlug === "zibll") return ZIBLL_TEMPLATES;
  return DEFAULT_TEMPLATES;
}

export function renderTemplate(template: string, vars: Record<string, string>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) => vars[key] ?? "");
}
