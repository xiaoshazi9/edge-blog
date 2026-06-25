import type { RouteSettings } from "./types";

const PLACEHOLDERS = ["slug", "year", "month", "day", "id", "category"] as const;
export type Placeholder = (typeof PLACEHOLDERS)[number];

export type RouteMatch = {
  type: "post" | "tag" | "keyword" | "category" | "page" | "archive" | "search";
  params: Record<string, string>;
};

export function templateToRegex(template: string, suffix = ""): RegExp {
  let pattern = template.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  for (const ph of PLACEHOLDERS) {
    pattern = pattern.replace(`\\{${ph}\\}`, `(?<${ph}>[^/]+)`);
  }
  if (suffix) {
    pattern = pattern.replace(/\\\.html$/, "") + suffix.replace(".", "\\.");
  }
  return new RegExp(`^${pattern}$`);
}

export function buildUrl(template: string, params: Record<string, string | number>): string {
  let url = template;
  for (const [key, value] of Object.entries(params)) {
    url = url.replace(`{${key}}`, String(value));
  }
  return url;
}

const DEFAULT_CATEGORY_SLUG = "default";

/** 解析文章主分类 slug（显式传入 > 文章 categories 第一项） */
export function resolvePostCategorySlug(post: {
  categorySlug?: string;
  categories?: { slug: string; sort_order?: number }[];
}): string | undefined {
  if (post.categorySlug) return post.categorySlug;
  if (!post.categories?.length) return undefined;
  const sorted = [...post.categories].sort(
    (a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0) || a.slug.localeCompare(b.slug)
  );
  return sorted[0]?.slug;
}

export function buildPostUrl(
  routes: RouteSettings,
  post: {
    slug: string;
    published_at?: string | null;
    id?: number;
    categorySlug?: string;
    categories?: { slug: string; sort_order?: number }[];
  }
): string {
  const params: Record<string, string | number> = { slug: post.slug };
  if (post.published_at) {
    const d = new Date(post.published_at);
    params.year = d.getFullYear();
    params.month = String(d.getMonth() + 1).padStart(2, "0");
    params.day = String(d.getDate()).padStart(2, "0");
  }
  if (post.id) params.id = post.id;
  const categorySlug = resolvePostCategorySlug(post);
  if (categorySlug) {
    params.category = categorySlug;
  } else if (routes.post.includes("{category}")) {
    params.category = DEFAULT_CATEGORY_SLUG;
  }
  let url = buildUrl(routes.post, params);
  if (routes.pageSuffix && !url.endsWith(routes.pageSuffix)) {
    url += routes.pageSuffix;
  }
  return url;
}

export function buildPageUrl(routes: RouteSettings, page: { slug: string }): string {
  let url = buildUrl(routes.page, { slug: page.slug });
  if (routes.pageSuffix && !url.endsWith(routes.pageSuffix)) url += routes.pageSuffix;
  return url;
}

export function buildTagUrl(routes: RouteSettings, tag: { slug: string }): string {
  return buildUrl(routes.tag, { slug: tag.slug });
}

export function buildKeywordUrl(routes: RouteSettings, kw: { slug: string }): string {
  return buildUrl(routes.keyword, { slug: kw.slug });
}

export function buildCategoryUrl(routes: RouteSettings, cat: { slug: string }): string {
  return buildUrl(routes.category, { slug: cat.slug });
}

export function buildArchiveUrl(
  routes: RouteSettings,
  year: string | number,
  month?: string | number
): string {
  const params: Record<string, string | number> = { year };
  if (month !== undefined) params.month = String(month).padStart(2, "0");
  return buildUrl(routes.archive, params);
}

export function buildSearchUrl(routes: RouteSettings, query?: string): string {
  if (!query) return routes.search;
  return `${routes.search}?${routes.searchParam}=${encodeURIComponent(query)}`;
}

export function matchRoute(pathname: string, routes: RouteSettings): RouteMatch | null {
  const cleanPath = pathname.replace(/\.html$/, "");

  if (pathname === routes.search || pathname.startsWith(routes.search + "?")) {
    return { type: "search", params: {} };
  }

  const checks: Array<{ type: RouteMatch["type"]; template: string; useSuffix?: boolean }> = [
    { type: "archive", template: routes.archive },
    { type: "category", template: routes.category },
    { type: "post", template: routes.post, useSuffix: true },
    { type: "tag", template: routes.tag },
    { type: "keyword", template: routes.keyword },
    { type: "page", template: routes.page, useSuffix: true },
  ];

  for (const { type, template, useSuffix } of checks) {
    const suffix = useSuffix && routes.pageSuffix ? routes.pageSuffix : "";
    const regex = templateToRegex(template, suffix);
    for (const path of [pathname, cleanPath]) {
      const m = path.match(regex);
      if (m?.groups) return { type, params: m.groups as Record<string, string> };
    }
  }
  return null;
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-\u4e00-\u9fff]/g, "")
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

export const RESERVED_PATHS = [
  "/admin",
  "/api",
  "/assets",
  "/uploads",
  "/themes",
  "/feed",
  "/rss",
  "/archives",
];

export function isReservedPath(path: string): boolean {
  return RESERVED_PATHS.some((p) => path === p || path.startsWith(p + "/"));
}

export function validateRouteTemplate(template: string): string | null {
  if (!template.startsWith("/")) return "Route must start with /";
  const base = template.split("{")[0].replace(/\/$/, "");
  if (isReservedPath(base) && !template.startsWith("/archives")) {
    return "Route conflicts with reserved path";
  }
  const placeholders = template.match(/\{(\w+)\}/g) ?? [];
  for (const ph of placeholders) {
    const name = ph.slice(1, -1);
    if (!PLACEHOLDERS.includes(name as Placeholder)) {
      return `Unknown placeholder: ${name}`;
    }
  }
  return null;
}

export function applyPermalinkPreset(preset: string): Partial<RouteSettings> {
  const post = preset;
  return { post };
}
