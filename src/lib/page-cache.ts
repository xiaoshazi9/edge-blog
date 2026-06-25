import type { Context } from "hono";
import type { Env } from "../env";
import type { SiteSettings } from "./types";

export function buildPageCacheKey(req: Request, site: SiteSettings): Request {
  const url = new URL(req.url);
  return new Request(url.toString(), {
    method: "GET",
    headers: {
      "X-Blog-Cache-Version": String(site.cache_version),
      "X-Blog-Theme": site.active_theme,
    },
  });
}

export function pageCacheControlHeaders(
  site: SiteSettings,
  loggedIn: boolean
): Record<string, string> {
  if (!site.page_cache_enabled || loggedIn) {
    return { "Cache-Control": "private, no-store" };
  }
  const ttl = site.page_cache_ttl;
  return {
    "Cache-Control": `public, s-maxage=${ttl}, max-age=0, stale-while-revalidate=60`,
  };
}

export async function tryServePageCache(
  req: Request,
  site: SiteSettings,
  loggedIn: boolean
): Promise<Response | null> {
  if (!site.page_cache_enabled || loggedIn || req.method !== "GET") return null;
  try {
    const cache = caches.default;
    const key = buildPageCacheKey(req, site);
    const hit = await cache.match(key);
    if (!hit) return null;
    const headers = new Headers(hit.headers);
    for (const [k, v] of Object.entries(pageCacheControlHeaders(site, loggedIn))) {
      headers.set(k, v);
    }
    headers.set("X-Blog-Cache", "HIT");
    return new Response(hit.body, { status: hit.status, headers });
  } catch {
    return null;
  }
}

export function htmlWithPageCache(
  c: Context<{ Bindings: Env }>,
  html: string,
  site: SiteSettings,
  loggedIn: boolean,
  status = 200
): Response {
  const headers: Record<string, string> = {
    "Content-Type": "text/html; charset=UTF-8",
    ...pageCacheControlHeaders(site, loggedIn),
  };

  if (!site.page_cache_enabled || loggedIn) {
    return new Response(html, { status, headers });
  }

  headers["X-Blog-Cache"] = "MISS";
  const response = new Response(html, { status, headers });

  try {
    const cache = caches.default;
    const key = buildPageCacheKey(c.req.raw, site);
    c.executionCtx.waitUntil(cache.put(key, response.clone()));
  } catch {
    // caches.default may be unavailable in some local dev environments
  }

  return response;
}
