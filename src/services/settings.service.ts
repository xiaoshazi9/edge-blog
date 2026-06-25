import type { Env } from "../env";
import type {
  RouteSettings,
  SiteSettings,
  WidgetsConfig,
  ZibllHomeSliderConfig,
  ZibllThemeConfig,
} from "../lib/types";
import { PERMALINK_PRESETS, ZIBLL_THEME_DEFAULTS } from "../lib/types";

export async function getSetting(db: D1Database, key: string): Promise<string> {
  const row = await db
    .prepare("SELECT value FROM settings WHERE key = ?")
    .bind(key)
    .first<{ value: string }>();
  return row?.value ?? "";
}

export async function getSettings(db: D1Database, keys: string[]): Promise<Record<string, string>> {
  if (keys.length === 0) return {};
  const placeholders = keys.map(() => "?").join(",");
  const { results } = await db
    .prepare(`SELECT key, value FROM settings WHERE key IN (${placeholders})`)
    .bind(...keys)
    .all<{ key: string; value: string }>();
  const map: Record<string, string> = {};
  for (const row of results ?? []) map[row.key] = row.value;
  return map;
}

export async function setSetting(db: D1Database, key: string, value: string): Promise<void> {
  await db
    .prepare(
      "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value"
    )
    .bind(key, value)
    .run();
}

export async function setSettings(db: D1Database, entries: Record<string, string>): Promise<void> {
  const stmt = db.prepare(
    "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value"
  );
  await db.batch(Object.entries(entries).map(([k, v]) => stmt.bind(k, v)));
}

function parseWidgets(json: string): WidgetsConfig {
  try {
    return {
      recent_posts: true,
      recent_comments: true,
      categories: true,
      archives: true,
      tag_cloud: true,
      keyword_cloud: false,
      search: true,
      ...JSON.parse(json),
    } as WidgetsConfig;
  } catch {
    return {
      recent_posts: true,
      recent_comments: true,
      categories: true,
      archives: true,
      tag_cloud: true,
      keyword_cloud: false,
      search: true,
    };
  }
}

function parseZibllTheme(json: string): ZibllThemeConfig {
  try {
    return { ...ZIBLL_THEME_DEFAULTS, ...JSON.parse(json) } as ZibllThemeConfig;
  } catch {
    return { ...ZIBLL_THEME_DEFAULTS };
  }
}

function parseZibllHomeSlider(json: string): ZibllHomeSliderConfig {
  const defaults: ZibllHomeSliderConfig = {
    enabled: true,
    autoplay: true,
    interval: 4000,
    source: "posts",
    slides: [],
  };
  try {
    return { ...defaults, ...JSON.parse(json) } as ZibllHomeSliderConfig;
  } catch {
    return defaults;
  }
}

function parseCommentMinLength(value: string | undefined): number {
  const n = parseInt(value ?? "2", 10);
  if (!Number.isFinite(n)) return 2;
  return Math.min(500, Math.max(1, n));
}

function parsePageCacheTtl(value: string | undefined): number {
  const n = parseInt(value ?? "300", 10);
  if (!Number.isFinite(n)) return 300;
  return Math.min(86400, Math.max(60, n));
}

function parseCacheVersion(value: string | undefined): number {
  const n = parseInt(value ?? "1", 10);
  return Number.isFinite(n) && n > 0 ? n : 1;
}

export async function bumpCacheVersion(db: D1Database): Promise<number> {
  const next = parseCacheVersion(await getSetting(db, "cache_version")) + 1;
  await setSetting(db, "cache_version", String(next));
  return next;
}

export async function getSiteSettings(db: D1Database): Promise<SiteSettings> {
  const keys = [
    "site_title",
    "site_description",
    "site_logo",
    "site_logo_dark",
    "active_theme",
    "posts_per_page",
    "permalink_style",
    "comment_moderation",
    "comment_require_email",
    "comment_allow_guest",
    "comment_require_login",
    "comment_captcha",
    "admin_login_captcha",
    "comment_min_length",
    "allow_registration",
    "feed_full_text",
    "route_post",
    "route_tag",
    "route_keyword",
    "route_category",
    "route_page",
    "route_archive",
    "route_search",
    "route_search_param",
    "page_suffix",
    "widgets_config",
    "zibll_home_slider",
    "zibll_theme",
    "page_cache_enabled",
    "page_cache_ttl",
    "cache_version",
  ];
  const s = await getSettings(db, keys);
  const permalinkStyle = s.permalink_style || "default";
  const postRoute = s.route_post || PERMALINK_PRESETS[permalinkStyle] || "/post/{slug}";

  return {
    site_title: s.site_title || "Edge Blog",
    site_description: s.site_description || "",
    site_logo: s.site_logo || "",
    site_logo_dark: s.site_logo_dark || "",
    active_theme: s.active_theme || "default",
    posts_per_page: parseInt(s.posts_per_page || "10", 10),
    permalink_style: permalinkStyle,
    comment_moderation: s.comment_moderation !== "0",
    comment_require_email: s.comment_require_email !== "0",
    comment_allow_guest: s.comment_allow_guest !== "0",
    comment_require_login: s.comment_require_login === "1",
    comment_captcha: s.comment_captcha === "1",
    admin_login_captcha: s.admin_login_captcha === "1",
    comment_min_length: parseCommentMinLength(s.comment_min_length),
    allow_registration: s.allow_registration !== "0",
    feed_full_text: s.feed_full_text === "1",
    routes: {
      post: postRoute,
      tag: s.route_tag || "/tag/{slug}",
      keyword: s.route_keyword || "/keyword/{slug}",
      category: s.route_category || "/category/{slug}",
      page: s.route_page || "/{slug}",
      archive: s.route_archive || "/archives/{year}/{month}",
      search: s.route_search || "/search",
      searchParam: s.route_search_param || "q",
      pageSuffix: s.page_suffix || "",
    },
    widgets: parseWidgets(s.widgets_config || "{}"),
    zibll_home_slider: parseZibllHomeSlider(s.zibll_home_slider || "{}"),
    zibll_theme: parseZibllTheme(s.zibll_theme || "{}"),
    page_cache_enabled: s.page_cache_enabled === "1",
    page_cache_ttl: parsePageCacheTtl(s.page_cache_ttl),
    cache_version: parseCacheVersion(s.cache_version),
  };
}

export async function getRouteSettings(db: D1Database): Promise<RouteSettings> {
  const s = await getSiteSettings(db);
  return s.routes;
}

export async function getRedirect(
  db: D1Database,
  path: string
): Promise<{ to_path: string; status_code: number } | null> {
  return db
    .prepare("SELECT to_path, status_code FROM redirects WHERE from_path = ?")
    .bind(path)
    .first<{ to_path: string; status_code: number }>();
}

export async function ensureAdminUser(env: Env, username: string, password: string): Promise<void> {
  const existing = await env.DB.prepare("SELECT id, password_hash FROM users WHERE username = ?")
    .bind(username)
    .first<{ id: number; password_hash: string }>();
  const { hashPassword } = await import("../lib/password");
  if (!existing) {
    const hash = await hashPassword(password);
    await env.DB.prepare(
      "INSERT INTO users (username, password_hash, role, display_name) VALUES (?, ?, 'administrator', ?)"
    )
      .bind(username, hash, username)
      .run();
    return;
  }
  if (existing.password_hash.includes("placeholder")) {
    const hash = await hashPassword(password);
    await env.DB.prepare("UPDATE users SET password_hash = ? WHERE id = ?")
      .bind(hash, existing.id)
      .run();
  }
}

export async function getDashboardStats(db: D1Database): Promise<{
  posts: number;
  pages: number;
  comments: number;
  pendingComments: number;
  categories: number;
  tags: number;
  keywords: number;
  users: number;
}> {
  const [posts, pages, comments, pending, categories, tags, keywords, users] = await Promise.all([
    db.prepare("SELECT COUNT(*) as c FROM posts WHERE type='post' AND deleted_at IS NULL").first<{ c: number }>(),
    db.prepare("SELECT COUNT(*) as c FROM posts WHERE type='page' AND deleted_at IS NULL").first<{ c: number }>(),
    db.prepare("SELECT COUNT(*) as c FROM comments").first<{ c: number }>(),
    db.prepare("SELECT COUNT(*) as c FROM comments WHERE status='waiting'").first<{ c: number }>(),
    db.prepare("SELECT COUNT(*) as c FROM categories").first<{ c: number }>(),
    db.prepare("SELECT COUNT(*) as c FROM tags").first<{ c: number }>(),
    db.prepare("SELECT COUNT(*) as c FROM keywords").first<{ c: number }>(),
    db.prepare("SELECT COUNT(*) as c FROM users").first<{ c: number }>(),
  ]);
  return {
    posts: posts?.c ?? 0,
    pages: pages?.c ?? 0,
    comments: comments?.c ?? 0,
    pendingComments: pending?.c ?? 0,
    categories: categories?.c ?? 0,
    tags: tags?.c ?? 0,
    keywords: keywords?.c ?? 0,
    users: users?.c ?? 0,
  };
}
