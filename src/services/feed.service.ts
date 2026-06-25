import { escapeHtml, excerptPlain, formatDate } from "../lib/markdown";
import { renderPostContent } from "./content-render.service";
import { buildPostUrl, buildTagUrl, buildCategoryUrl } from "../lib/router";
import type { Post, SiteSettings } from "../lib/types";
import { getFeedPosts } from "./post.service";

export async function renderRssFeed(site: SiteSettings, posts: Post[], db: D1Database): Promise<string> {
  const items = (
    await Promise.all(
      posts.map(async (p) => {
        const link = buildPostUrl(site.routes, p);
        const desc = site.feed_full_text
          ? await renderPostContent(db, p.content)
          : escapeHtml(excerptPlain(p, 300));
        return `<item>
  <title>${escapeHtml(p.title)}</title>
  <link>${escapeHtml(link)}</link>
  <guid>${escapeHtml(link)}</guid>
  <pubDate>${new Date(p.published_at || p.created_at).toUTCString()}</pubDate>
  <description><![CDATA[${desc}]]></description>
</item>`;
      })
    )
  ).join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
<channel>
  <title>${escapeHtml(site.site_title)}</title>
  <link>/</link>
  <description>${escapeHtml(site.site_description)}</description>
  ${items}
</channel>
</rss>`;
}

export async function buildFeed(db: D1Database, site: SiteSettings): Promise<string> {
  const posts = await getFeedPosts(db, 20);
  return renderRssFeed(site, posts, db);
}
