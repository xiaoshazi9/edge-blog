import type { RouteSettings } from "../lib/types";
import {
  buildPostUrl,
  buildPageUrl,
  buildCategoryUrl,
  buildTagUrl,
  buildKeywordUrl,
  buildArchiveUrl,
  buildSearchUrl,
} from "../lib/router";
import { getRouteSettings } from "./settings.service";
import { getPrimaryCategorySlug } from "./category.service";

export type RoutePreviewItem = {
  url: string;
  title: string;
  exists: boolean;
};

export type RoutePreview = {
  templates: RouteSettings;
  samples: {
    slug: string;
    id: number;
    year: string;
    month: string;
    day: string;
    category: string;
  };
  examples: {
    post: RoutePreviewItem;
    category: RoutePreviewItem;
    page: RoutePreviewItem;
    archive: RoutePreviewItem;
    tag: RoutePreviewItem;
    keyword: RoutePreviewItem;
    search: RoutePreviewItem;
  };
};

const FALLBACK = {
  slug: "hello-world",
  title: "示例文章",
  id: 1,
  year: "2026",
  month: "06",
  day: "22",
  categorySlug: "default",
  categoryTitle: "默认分类",
};

export async function getRoutePreview(db: D1Database): Promise<RoutePreview> {
  const routes = await getRouteSettings(db);

  const post = await db
    .prepare(
      "SELECT id, title, slug, published_at FROM posts WHERE type='post' AND status='published' AND deleted_at IS NULL ORDER BY published_at DESC LIMIT 1"
    )
    .first<{ id: number; title: string; slug: string; published_at: string | null }>();

  const page = await db
    .prepare(
      "SELECT title, slug FROM posts WHERE type='page' AND status='published' AND deleted_at IS NULL ORDER BY sort_order ASC LIMIT 1"
    )
    .first<{ title: string; slug: string }>();

  const category = await db
    .prepare("SELECT name, slug FROM categories ORDER BY sort_order ASC, id ASC LIMIT 1")
    .first<{ name: string; slug: string }>();

  const tag = await db.prepare("SELECT name, slug FROM tags ORDER BY id ASC LIMIT 1").first<{ name: string; slug: string }>();

  const keyword = await db
    .prepare("SELECT name, slug FROM keywords ORDER BY id ASC LIMIT 1")
    .first<{ name: string; slug: string }>();

  const archive = await db
    .prepare(
      `SELECT strftime('%Y', published_at) as year, strftime('%m', published_at) as month
       FROM posts WHERE status='published' AND type='post' AND published_at IS NOT NULL AND deleted_at IS NULL
       ORDER BY published_at DESC LIMIT 1`
    )
    .first<{ year: string; month: string }>();

  let categorySlug = category?.slug ?? FALLBACK.categorySlug;
  if (post) {
    const primary = await getPrimaryCategorySlug(db, post.id);
    if (primary) categorySlug = primary;
  }

  const publishedAt = post?.published_at ?? new Date().toISOString();
  const d = new Date(publishedAt);

  const postUrl = buildPostUrl(routes, {
    slug: post?.slug ?? FALLBACK.slug,
    id: post?.id ?? FALLBACK.id,
    published_at: publishedAt,
    categorySlug,
  });

  const archiveYear = archive?.year ?? FALLBACK.year;
  const archiveMonth = archive?.month ?? FALLBACK.month;
  const day = String(d.getDate()).padStart(2, "0");

  return {
    templates: routes,
    samples: {
      slug: post?.slug ?? FALLBACK.slug,
      id: post?.id ?? FALLBACK.id,
      year: archive?.year ?? String(d.getFullYear()),
      month: archive?.month ?? String(d.getMonth() + 1).padStart(2, "0"),
      day: archive ? day : FALLBACK.day,
      category: categorySlug,
    },
    examples: {
      post: {
        url: postUrl,
        title: post?.title ?? FALLBACK.title,
        exists: !!post,
      },
      category: {
        url: buildCategoryUrl(routes, { slug: category?.slug ?? FALLBACK.categorySlug }),
        title: category?.name ?? FALLBACK.categoryTitle,
        exists: !!category,
      },
      page: {
        url: buildPageUrl(routes, { slug: page?.slug ?? "about" }),
        title: page?.title ?? "关于（示例）",
        exists: !!page,
      },
      archive: {
        url: buildArchiveUrl(routes, archiveYear, archiveMonth),
        title: `${archiveYear}年${archiveMonth}月`,
        exists: !!archive,
      },
      tag: {
        url: buildTagUrl(routes, { slug: tag?.slug ?? "example" }),
        title: tag?.name ?? "示例标签",
        exists: !!tag,
      },
      keyword: {
        url: buildKeywordUrl(routes, { slug: keyword?.slug ?? "example" }),
        title: keyword?.name ?? "示例关键词",
        exists: !!keyword,
      },
      search: {
        url: buildSearchUrl(routes, "示例"),
        title: "搜索：示例",
        exists: true,
      },
    },
  };
}
