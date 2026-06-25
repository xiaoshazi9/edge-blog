import type { Env } from "../env.d";
import { validatePublicHttpUrl, isPrivateHost } from "../lib/public-url";
import {
  UNIVERSAL_CONTENT_RULES,
  detectBlogPlatform,
  SUPPORTED_BLOG_PLATFORM_NAMES,
  type BlogPlatformProfile,
  type PlatformContentRule,
} from "../lib/blog-platform-import";
import { getImageHostSettings, uploadImageFromUrl, type ImageHostMode } from "./image-host.service";

export type ImportArticlePreview = {
  title: string;
  content: string;
  excerpt: string;
  cover_image: string;
  source_url: string;
  word_count: number;
  images_total?: number;
  images_rehosted?: number;
  images_failed?: number;
  storage_provider?: ImageHostMode;
  extraction_hint?: string;
  platform_id?: string;
  platform_name?: string;
};

export { SUPPORTED_BLOG_PLATFORM_NAMES };

export type ImportFetchOptions = {
  env?: Env;
  rehostImages?: boolean;
};

const MAX_HTML_BYTES = 2 * 1024 * 1024;
const MAX_IMAGES_REHOST = 30;
const FETCH_TIMEOUT_MS = 15000;
const USER_AGENT = "EdgeBlog-Import/1.0";

const CONTENT_TOKENS = [
  "wp-posts-content",
  "wp-block-post-content",
  "entry-content",
  "post-content",
  "article-content",
  "article-body",
  "post-body",
  "markdown-body",
  "rich_media_content",
  "gh-content",
  "post-full-content",
  "main-content",
  "blog-content",
  "single-content",
  "article__content",
  "article-entry",
  "story-body",
  "content-body",
  "text-content",
  "post__content",
  "articleContent",
  "article-detail",
  "news-content",
  "detail-content",
  "page-content",
  "article-text",
  "td-post-content",
  "zib-post-content",
  "com-content-article__body",
  "field--name-body",
  "t_f",
  "blogtext",
];

const NEGATIVE_TOKENS =
  /\b(sidebar|side-bar|widget|comment|comments|related|recommend|footer|header|navbar|nav-menu|breadcrumb|share|social|advert|advertisement|promo|subscribe|newsletter|toc|table-of-contents|pagination|author-box|post-meta|meta-info|tags-list|nav-links|site-nav|menu-item|reply|replies|hot-post|rank-list|hot-posts|posts-mini|signin-loader|signup-loader|sign-content|payvip|fluid-widget)\b/i;

const NOISE_MARKERS =
  /\b(hot-posts|posts-mini|widget-tag-cloud|comment-mini|signin-loader|signup-loader|navbar|breadcrumb|payvip|sidebar|zib-widget|fluid-widget|login-form|sign-content|posts-nav-box|article-nav|posts-copyright)\b/i;

const POSITIVE_TOKENS =
  /\b(entry-content|post-content|article-content|article-body|post-body|markdown-body|rich_media_content|main-content|content-body|story-body|article__content|single-content|text-content|post__content|news-content|detail-content|page-content|articleContent|wp-posts-content|wp-block-post-content|gh-content|post-full-content|article-entry|article-text|com-content-article__body|field--name-body|t_f|blogtext)\b/i;

const NOISE_TAGS = ["header", "footer", "nav", "aside", "form", "dialog"];

function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, num) => String.fromCharCode(parseInt(num, 10)));
}

function stripTags(html: string): string {
  return decodeHtmlEntities(html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim());
}

function extractMeta(html: string, key: string): string {
  const patterns = [
    new RegExp(`<meta[^>]+property=["']${key}["'][^>]+content=["']([^"']+)["']`, "i"),
    new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+property=["']${key}["']`, "i"),
    new RegExp(`<meta[^>]+name=["']${key}["'][^>]+content=["']([^"']+)["']`, "i"),
    new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+name=["']${key}["']`, "i"),
  ];
  for (const re of patterns) {
    const m = html.match(re);
    if (m?.[1]) return decodeHtmlEntities(m[1].trim());
  }
  return "";
}

function extractTitle(html: string): string {
  const og = extractMeta(html, "og:title") || extractMeta(html, "twitter:title");
  if (og) return og.replace(/\s*[-|–—|丨]\s*.+$/, "").trim() || og;

  const titleSelectors = [
    /<h1[^>]*class=["'][^"']*\bpost-title\b[^"']*["'][^>]*>([\s\S]*?)<\/h1>/i,
    /<h1[^>]*class=["'][^"']*\barticle-title\b[^"']*["'][^>]*>([\s\S]*?)<\/h1>/i,
    /<h1[^>]*id=["']post-title["'][^>]*>([\s\S]*?)<\/h1>/i,
  ];
  for (const re of titleSelectors) {
    const m = html.match(re);
    if (m?.[1]) {
      const t = stripTags(m[1]);
      if (t.length >= 2) return t;
    }
  }

  const articleBlocks = extractAllTagBlocks(html, "article");
  for (const block of articleBlocks) {
    const h1 = block.inner.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
    if (h1?.[1]) {
      const t = stripTags(h1[1]);
      if (t.length >= 4) return t;
    }
  }

  const h1 = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
  if (h1?.[1]) {
    const t = stripTags(h1[1]);
    if (t) return t;
  }

  const titleTag = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (titleTag?.[1]) {
    const t = stripTags(titleTag[1]);
    if (t) return t.replace(/\s*[-|–—|丨]\s*.+$/, "").trim() || t;
  }
  return "";
}

function extractCoverImage(html: string, baseUrl: URL): string {
  const raw =
    extractMeta(html, "og:image") ||
    extractMeta(html, "twitter:image") ||
    extractMeta(html, "twitter:image:src");
  if (raw) return resolveUrl(raw, baseUrl);
  return "";
}

function resolveUrl(raw: string, baseUrl: URL): string {
  try {
    if (!raw) return "";
    return new URL(raw.trim(), baseUrl).href;
  } catch {
    return raw.trim();
  }
}

function removeBlocks(html: string): string {
  return html
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, "")
    .replace(/<svg[\s\S]*?<\/svg>/gi, "")
    .replace(/<iframe[\s\S]*?<\/iframe>/gi, "");
}

function stripNoiseElements(html: string): string {
  let out = removeBlocks(html);
  out = out.replace(/<div style="position:\s*fixed[^>]*>[\s\S]*?<\/div>/gi, "");
  for (const tag of NOISE_TAGS) {
    out = out.replace(new RegExp(`<${tag}\\b[^>]*>[\\s\\S]*?<\\/${tag}>`, "gi"), "");
  }
  out = out.replace(
    /<(div|section|ul|ol|aside)[^>]*(?:class|id)=["'][^"']*(?:sidebar|comment|widget|advert|related-post|footer|header|breadcrumb|share-box|author-info|hot-posts|posts-mini|sign-content)[^"']*["'][^>]*>[\s\S]*?<\/\1>/gi,
    ""
  );
  return out;
}

type TagBlock = { inner: string; attrs: string };

function extractBalancedInner(html: string, contentStart: number, tagName: string): string | null {
  const tagRe = new RegExp(`<\\/?${tagName}\\b[^>]*>`, "gi");
  tagRe.lastIndex = contentStart;
  let depth = 1;
  let m: RegExpExecArray | null;
  while ((m = tagRe.exec(html)) !== null) {
    if (m[0].startsWith("</")) depth--;
    else depth++;
    if (depth === 0) return html.slice(contentStart, m.index);
  }
  return null;
}

function extractAllTagBlocks(html: string, tagName: string, attrFilter?: RegExp): TagBlock[] {
  const results: TagBlock[] = [];
  const openRe = new RegExp(`<${tagName}\\b([^>]*)>`, "gi");
  let m: RegExpExecArray | null;
  while ((m = openRe.exec(html)) !== null) {
    if (attrFilter && !attrFilter.test(m[1])) continue;
    const start = m.index + m[0].length;
    const inner = extractBalancedInner(html, start, tagName);
    if (inner) results.push({ inner, attrs: m[1] });
  }
  return results;
}

function extractByClassOrIdToken(html: string, token: string): string[] {
  const results: string[] = [];
  const re = new RegExp(
    `<(div|section|article|main|td)\\b([^>]*(?:class|id)=["'][^"']*\\b${token}\\b[^"']*["'][^>]*)>`,
    "gi"
  );
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) {
    const tag = m[1].toLowerCase();
    const start = m.index + m[0].length;
    const inner = extractBalancedInner(html, start, tag);
    if (inner && stripTags(inner).length > 60) results.push(inner);
  }
  return results;
}

function extractByElementId(html: string, id: string): string[] {
  const escaped = id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(`<([a-z0-9]+)\\b[^>]*\\bid=["']${escaped}["'][^>]*>`, "gi");
  const results: string[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) {
    const tag = m[1].toLowerCase();
    const start = m.index + m[0].length;
    const inner = extractBalancedInner(html, start, tag);
    if (inner && stripTags(inner).length > 60) results.push(inner);
  }
  return results;
}

function extractArticleWithClass(html: string, classToken: string): string[] {
  const results: string[] = [];
  for (const article of extractAllTagBlocks(html, "article")) {
    for (const block of extractByClassOrIdToken(article.inner, classToken)) {
      results.push(block);
    }
  }
  return results;
}

function applyContentRule(html: string, rule: PlatformContentRule): string[] {
  switch (rule.kind) {
    case "id":
      return extractByElementId(html, rule.value);
    case "article-class":
      return extractArticleWithClass(html, rule.value);
    default:
      return extractByClassOrIdToken(html, rule.value);
  }
}

function tryContentRules(
  html: string,
  rules: PlatformContentRule[],
  platformLabel?: string
): { html: string; hint: string } | null {
  for (const rule of rules) {
    for (const block of applyContentRule(html, rule)) {
      if (rule.drillClass) {
        for (const inner of extractByClassOrIdToken(block, rule.drillClass)) {
          const pruned = prunePostFooter(inner);
          if (stripTags(pruned).length >= 80) {
            const hint = platformLabel
              ? `${platformLabel} · ${rule.hint} → .${rule.drillClass}`
              : `${rule.hint} → .${rule.drillClass}`;
            return { html: pruned, hint };
          }
        }
      }
      const pruned = prunePostFooter(block);
      if (stripTags(pruned).length >= 80) {
        const hint = platformLabel ? `${platformLabel} · ${rule.hint}` : rule.hint;
        return { html: pruned, hint };
      }
    }
  }
  return null;
}

function extractJsonLdArticleBody(html: string): string | null {
  const re = /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) {
    try {
      const parsed = JSON.parse(m[1].trim());
      const nodes = Array.isArray(parsed) ? parsed : [parsed];
      for (const node of nodes) {
        const found = findArticleBodyInNode(node);
        if (found) return found;
      }
    } catch {
      /* ignore invalid json-ld */
    }
  }
  return null;
}

function findArticleBodyInNode(node: unknown): string | null {
  if (!node || typeof node !== "object") return null;
  const obj = node as Record<string, unknown>;
  if (typeof obj.articleBody === "string" && obj.articleBody.trim().length > 80) {
    return obj.articleBody;
  }
  if (Array.isArray(obj["@graph"])) {
    for (const child of obj["@graph"]) {
      const found = findArticleBodyInNode(child);
      if (found) return found;
    }
  }
  return null;
}

function extractItempropArticleBody(html: string): string | null {
  const blocks = extractAllTagBlocks(html, "div", /itemprop=["']articleBody["']/i);
  for (const block of blocks) {
    if (stripTags(block.inner).length > 80) return block.inner;
  }
  const re = /<[^>]+itemprop=["']articleBody["'][^>]*>([\s\S]*?)<\/[^>]+>/i;
  const m = html.match(re);
  return m?.[1] && stripTags(m[1]).length > 80 ? m[1] : null;
}

function scoreContentBlock(html: string, attrs = "", label = ""): number {
  const text = stripTags(html);
  const textLen = text.length;
  if (textLen < 80) return -1;

  const pCount = (html.match(/<p[\s>]/gi) || []).length;
  const preCount = (html.match(/<pre[\s>]/gi) || []).length;
  const hCount = (html.match(/<h[1-6][\s>]/gi) || []).length;
  const linkCount = (html.match(/<a[\s>]/gi) || []).length;
  const imgCount = (html.match(/<img[\s>]/gi) || []).length;
  const liCount = (html.match(/<li[\s>]/gi) || []).length;

  const linkDensity = linkCount / Math.max(textLen / 120, 1);
  const listHeavy = liCount > pCount * 2 && liCount > 8;

  let score = textLen + pCount * 90 + preCount * 120 + hCount * 45 + imgCount * 25;
  if (linkDensity > 2.5) score -= (linkDensity - 2.5) * 120;
  if (listHeavy) score -= 400;
  if (NOISE_MARKERS.test(html)) score -= 2500;
  if (label === "body") score -= 3500;

  const attrStr = `${attrs} ${label} ${html.slice(0, 300)}`;
  if (POSITIVE_TOKENS.test(attrStr)) score += 650;
  if (NEGATIVE_TOKENS.test(attrStr)) score -= 900;

  return score;
}

function prunePostFooter(html: string): string {
  const markers = [
    /<div\s+class="em09\s+muted-3-color">/i,
    /<div\s+class="posts-copyright"/i,
    /<div\s+class="text-center\s+theme-box\s+muted-3-color\s+box-body\s+separator"/i,
    /<div\s+class="theme-box\s+article-tags"/i,
    /<div\s+class="post-actions"/i,
    /<div\s+class="posts-nav-box"/i,
    /<div\s+class="article-nav"/i,
    /<div[^>]+class="[^"]*\bpost-tags\b[^"]*"/i,
    /<div[^>]+class="[^"]*\bpost-near\b[^"]*"/i,
    /<p[^>]+class="[^"]*\blicense\b[^"]*"/i,
    /<footer[^>]+class="[^"]*\bpost-footer\b[^"]*"/i,
    /<div[^>]+class="[^"]*\bgh-post-footer\b[^"]*"/i,
    /<div[^>]+id=["']comments["']/i,
    /<section[^>]+id=["']comments["']/i,
    /<div[^>]+id=["']comment(?:s)?-wrap["']/i,
    /<a[^>]+name=["']comments?["']/i,
  ];
  let cutAt = html.length;
  for (const re of markers) {
    const m = re.exec(html);
    if (m && m.index > 80 && m.index < cutAt) cutAt = m.index;
  }
  return html.slice(0, cutAt).trim();
}

function extractPriorityContent(
  html: string,
  platform: BlogPlatformProfile | null
): { html: string; hint: string } | null {
  if (platform) {
    const matched = tryContentRules(html, platform.rules, platform.name);
    if (matched) return matched;
  }
  return tryContentRules(html, UNIVERSAL_CONTENT_RULES);
}

type Candidate = { html: string; score: number; hint: string };

function extractArticleHtml(html: string): { html: string; hint: string; platform: BlogPlatformProfile | null } {
  const platform = detectBlogPlatform(html);
  const cleaned = stripNoiseElements(html);

  const priority = extractPriorityContent(cleaned, platform);
  if (priority) {
    return { html: pruneArticleBlock(priority.html), hint: priority.hint, platform };
  }

  const candidates: Candidate[] = [];

  const jsonLd = extractJsonLdArticleBody(html);
  if (jsonLd) {
    const score = scoreContentBlock(jsonLd, "", "json-ld") + 700;
    candidates.push({ html: jsonLd, score, hint: "JSON-LD 正文" });
  }

  const itemprop = extractItempropArticleBody(cleaned);
  if (itemprop) {
    candidates.push({
      html: itemprop,
      score: scoreContentBlock(itemprop, "", "itemprop") + 650,
      hint: "结构化数据 articleBody",
    });
  }

  for (const block of extractAllTagBlocks(cleaned, "article")) {
    const nested = extractPriorityContent(block.inner, platform);
    if (nested) {
      return { html: pruneArticleBlock(nested.html), hint: nested.hint, platform };
    }
    const score = scoreContentBlock(block.inner, block.attrs, "article") + 250;
    candidates.push({ html: block.inner, score, hint: "article 标签" });
  }

  for (const block of extractAllTagBlocks(cleaned, "main")) {
    const nested = extractPriorityContent(block.inner, platform);
    if (nested) {
      return { html: pruneArticleBlock(nested.html), hint: nested.hint, platform };
    }
    const score = scoreContentBlock(block.inner, block.attrs, "main") + 180;
    if (score > 0) candidates.push({ html: block.inner, score, hint: "main 区域" });
  }

  for (const token of CONTENT_TOKENS) {
    for (const block of extractByClassOrIdToken(cleaned, token)) {
      const pruned = prunePostFooter(block);
      const score = scoreContentBlock(pruned, token, token) + 320;
      if (score > 0) candidates.push({ html: pruned, score, hint: `正文容器 .${token}` });
    }
  }

  const roleMain = extractAllTagBlocks(cleaned, "div", /role=["']main["']/i);
  for (const block of roleMain) {
    candidates.push({
      html: block.inner,
      score: scoreContentBlock(block.inner, block.attrs, "role=main") + 200,
      hint: "role=main",
    });
  }

  const ranked = candidates.filter((c) => c.score > 0).sort((a, b) => b.score - a.score);
  if (ranked.length > 0) {
    const best = ranked[0];
    const hint = platform ? `${platform.name} · ${best.hint}` : best.hint;
    return { html: pruneArticleBlock(best.html), hint, platform };
  }

  const bodyMatch = cleaned.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
  return {
    html: pruneArticleBlock(bodyMatch?.[1] || cleaned),
    hint: platform ? `${platform.name} · 默认提取` : "默认提取",
    platform,
  };
}

function pruneArticleBlock(html: string): string {
  let out = prunePostFooter(html);
  out = out.replace(/<(div|section)[^>]*(?:class|id)=["'][^"']*(?:related|comment|share|sidebar|widget|advert|hot-posts|posts-mini|posts-nav|article-nav|post-actions)[^"']*["'][^>]*>[\s\S]*?<\/\1>/gi, "");
  out = out.replace(/<h1[^>]*>[\s\S]*?<\/h1>/i, "");
  return out.trim();
}

function protectCodeBlocks(html: string): { html: string; blocks: string[] } {
  const blocks: string[] = [];
  const next = html.replace(/<pre[^>]*>([\s\S]*?)<\/pre>/gi, (_, inner) => {
    const codeMatch = inner.match(/<code[^>]*>([\s\S]*?)<\/code>/i);
    const code = stripTags(codeMatch?.[1] || inner);
    const fence = "```\n" + code + "\n```";
    blocks.push(fence);
    return `\n\n%%CODE${blocks.length - 1}%%\n\n`;
  });
  return { html: next, blocks };
}

function restoreCodeBlocks(md: string, blocks: string[]): string {
  return md.replace(/%%CODE(\d+)%%/g, (_, i) => blocks[Number(i)] || "");
}

function htmlToMarkdown(html: string, baseUrl: URL): string {
  const isPlainText = !/<[a-z][\s\S]*>/i.test(html);
  if (isPlainText) return html.trim();

  let text = removeBlocks(html);
  const { html: withPlaceholders, blocks } = protectCodeBlocks(text);
  text = withPlaceholders;

  for (let level = 6; level >= 1; level--) {
    const re = new RegExp(`<h${level}[^>]*>([\\s\\S]*?)<\\/h${level}>`, "gi");
    text = text.replace(re, (_, inner) => `\n\n${"#".repeat(level)} ${stripTags(inner)}\n\n`);
  }

  text = text.replace(/<img[^>]+>/gi, (tag) => {
    const srcMatch = tag.match(/\ssrc=["']([^"']+)["']/i) || tag.match(/\sdata-src=["']([^"']+)["']/i);
    const altMatch = tag.match(/\salt=["']([^"']*)["']/i);
    const src = srcMatch ? resolveUrl(srcMatch[1], baseUrl) : "";
    const alt = altMatch ? decodeHtmlEntities(altMatch[1]) : "image";
    if (!src || src.startsWith("data:")) return "";
    return `\n\n![${alt}](${src})\n\n`;
  });

  text = text.replace(/<a[^>]+href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi, (_, href, inner) => {
    const label = stripTags(inner) || href;
    const url = resolveUrl(href, baseUrl);
    return `[${label}](${url})`;
  });

  text = text.replace(/<(strong|b)[^>]*>([\s\S]*?)<\/\1>/gi, (_, __, inner) => `**${stripTags(inner)}**`);
  text = text.replace(/<(em|i)[^>]*>([\s\S]*?)<\/\1>/gi, (_, __, inner) => `*${stripTags(inner)}*`);
  text = text.replace(/<blockquote[^>]*>([\s\S]*?)<\/blockquote>/gi, (_, inner) => {
    const lines = stripTags(inner).split(/\n+/).filter(Boolean);
    return `\n\n${lines.map((l) => `> ${l}`).join("\n")}\n\n`;
  });

  text = text.replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, (_, inner) => `\n- ${stripTags(inner)}`);
  text = text.replace(/<\/?(?:ul|ol)[^>]*>/gi, "\n");
  text = text.replace(/<br\s*\/?>/gi, "\n");
  text = text.replace(/<\/p>/gi, "\n\n");
  text = text.replace(/<p[^>]*>/gi, "\n\n");
  text = text.replace(/<[^>]+>/g, "");
  text = decodeHtmlEntities(text);
  text = text.replace(/\n{3,}/g, "\n\n").trim();

  return restoreCodeBlocks(text, blocks);
}

function buildExcerpt(html: string, markdown: string, maxLen = 200): string {
  const meta = extractMeta(html, "description") || extractMeta(html, "og:description");
  if (meta) return meta.length > maxLen ? meta.slice(0, maxLen) + "…" : meta;

  const plain = markdown.replace(/!\[[^\]]*\]\([^)]+\)/g, "").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");
  const firstPara = plain.split(/\n\n+/).find((p) => p.trim().length > 20)?.trim() || plain.trim();
  if (!firstPara) return "";
  return firstPara.length > maxLen ? firstPara.slice(0, maxLen) + "…" : firstPara;
}

function countWords(text: string): number {
  const cjk = (text.match(/[\u4e00-\u9fff]/g) || []).length;
  const words = text.replace(/[\u4e00-\u9fff]/g, " ").split(/\s+/).filter(Boolean).length;
  return cjk + words;
}

export function validateImportUrl(raw: string): URL {
  return validatePublicHttpUrl(raw);
}

async function fetchHtml(url: URL): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url.href, {
      method: "GET",
      redirect: "follow",
      signal: controller.signal,
      headers: {
        Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8",
        "User-Agent": USER_AGENT,
      },
    });
    if (!res.ok) throw new Error(`请求失败 (${res.status})`);

    const finalUrl = new URL(res.url);
    if (isPrivateHost(finalUrl.hostname)) {
      throw new Error("重定向到了不允许的地址");
    }

    const buf = await res.arrayBuffer();
    if (buf.byteLength > MAX_HTML_BYTES) {
      throw new Error("页面体积过大，暂不支持采集");
    }

    const ct = res.headers.get("content-type") || "";
    if (ct && !/text\/html|application\/xhtml\+xml/i.test(ct) && !/text\/plain/i.test(ct)) {
      throw new Error("目标不是 HTML 页面");
    }

    const decoder = new TextDecoder("utf-8");
    let html = decoder.decode(buf);
    const charsetMatch = html.slice(0, 4096).match(/charset=["']?([\w-]+)/i);
    if (charsetMatch && !/^utf-8$/i.test(charsetMatch[1])) {
      try {
        html = new TextDecoder(charsetMatch[1].toLowerCase()).decode(buf);
      } catch {
        /* keep utf-8 fallback */
      }
    }
    return html;
  } catch (e) {
    if (e instanceof Error && e.name === "AbortError") {
      throw new Error("请求超时，请稍后重试");
    }
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

function extractMarkdownImages(markdown: string): Array<{ alt: string; url: string; full: string }> {
  const results: Array<{ alt: string; url: string; full: string }> = [];
  const re = /!\[([^\]]*)\]\(([^)]+)\)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(markdown)) !== null) {
    results.push({ alt: m[1], url: m[2].trim(), full: m[0] });
  }
  return results;
}

function isRehostableImageUrl(url: string): boolean {
  if (!url || url.startsWith("data:")) return false;
  return /^https?:\/\//i.test(url);
}

async function rehostMarkdownImages(
  env: Env,
  markdown: string,
  referer: string
): Promise<{ markdown: string; total: number; rehosted: number; failed: number; provider: ImageHostMode }> {
  const settings = await getImageHostSettings(env.DB, env);
  const images = extractMarkdownImages(markdown).filter((img) => isRehostableImageUrl(img.url));
  const unique = [...new Map(images.map((img) => [img.url, img])).values()].slice(0, MAX_IMAGES_REHOST);

  let result = markdown;
  let rehosted = 0;
  let failed = 0;
  const urlMap = new Map<string, string>();

  for (const img of unique) {
    if (urlMap.has(img.url)) continue;
    try {
      const uploaded = await uploadImageFromUrl(env, img.url, { referer });
      urlMap.set(img.url, uploaded.url);
      rehosted++;
    } catch {
      failed++;
    }
  }

  for (const [from, to] of urlMap) {
    result = result.split(from).join(to);
  }

  return {
    markdown: result,
    total: unique.length,
    rehosted,
    failed,
    provider: settings.mode,
  };
}

async function rehostCoverImage(env: Env, cover: string, referer: string): Promise<string> {
  if (!isRehostableImageUrl(cover)) return cover;
  try {
    const uploaded = await uploadImageFromUrl(env, cover, { referer });
    return uploaded.url;
  } catch {
    return cover;
  }
}

export async function applyImportImageRehost(
  env: Env,
  preview: ImportArticlePreview
): Promise<ImportArticlePreview> {
  const contentResult = await rehostMarkdownImages(env, preview.content, preview.source_url);
  let cover = preview.cover_image;
  if (cover) {
    cover = await rehostCoverImage(env, cover, preview.source_url);
  }
  return {
    ...preview,
    content: contentResult.markdown,
    cover_image: cover,
    images_total: contentResult.total + (preview.cover_image ? 1 : 0),
    images_rehosted: contentResult.rehosted + (cover !== preview.cover_image ? 1 : 0),
    images_failed: contentResult.failed,
    storage_provider: contentResult.provider,
  };
}

export async function fetchArticlePreview(
  rawUrl: string,
  opts: ImportFetchOptions = {}
): Promise<ImportArticlePreview> {
  const url = validateImportUrl(rawUrl);
  const html = await fetchHtml(url);
  const { html: articleHtml, hint, platform } = extractArticleHtml(html);
  const title = extractTitle(html) || "未命名文章";
  let content = htmlToMarkdown(articleHtml, url);
  if (!content || content.length < 30) {
    throw new Error("未能提取到有效正文，请尝试其他链接或手动复制");
  }
  const excerpt = buildExcerpt(html, content);
  let cover_image = extractCoverImage(html, url);
  if (!cover_image) {
    const imgMatch = content.match(/!\[[^\]]*\]\(([^)]+)\)/);
    if (imgMatch?.[1]) cover_image = imgMatch[1];
  }

  let preview: ImportArticlePreview = {
    title,
    content,
    excerpt,
    cover_image,
    source_url: url.href,
    word_count: countWords(content),
    extraction_hint: hint,
    platform_id: platform?.id,
    platform_name: platform?.name,
  };

  if (opts.rehostImages && opts.env) {
    preview = await applyImportImageRehost(opts.env, preview);
  }

  return preview;
}
