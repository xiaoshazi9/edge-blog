import { renderMarkdown } from "../lib/markdown";
import { ZIBLL_THEME_DEFAULTS } from "../lib/types";
import { getGitHubConfig } from "./image-host.service";
import { rewriteGitHubImageUrlsInContent, rewriteGitHubImageUrlIfMatch } from "./github-image.service";

const IMAGE_FILE_EXT = "(?:bmp|gif|jpe?g|png|ico|tiff|svg|webp)";

/** 去掉「图片链接到自身」的外层 a，避免子比 imgbox 判定为普通外链而不弹出预览 */
function unwrapSelfLinkedImages(html: string): string {
  let result = html.replace(
    /<a\b[^>]*\bhref=["']([^"']+)["'][^>]*>\s*(<img\b[^>]*\bsrc=["']\1["'][^>]*>)\s*<\/a>/gi,
    "$2"
  );
  result = result.replace(
    /<a\b[^>]*\bhref=["']([^"']+)["'][^>]*>\s*(<img\b[^>]*\bdata-src=["']\1["'][^>]*>)\s*<\/a>/gi,
    "$2"
  );
  return result;
}

/** 将正文里指向图片文件的 a 标签转为子比 imgbox 灯箱格式（参考 zib-theme.php imgbox_replace） */
function applyImgboxLinks(html: string): string {
  const pattern = new RegExp(
    `<a([^>]*?)href=(["'])([^"']+\\.${IMAGE_FILE_EXT}(?:\\?[^"']*)?)\\2([^>]*)>([\\s\\S]*?)<\\/a>`,
    "gi"
  );
  return html.replace(pattern, (match, before, q, url, after, inner) => {
    if (!/<img\b/i.test(inner)) return match;
    const cleanedBefore = String(before).replace(/\sdata-imgbox=["'][^"']*["']/gi, "");
    return `<a${cleanedBefore}href="javascript:;" box-img=${q}${url}${q} data-imgbox="imgbox"${after}>${inner}</a>`;
  });
}

const LAZY_SKIP_CLASS = /\b(?:avatar|no-imgbox|img-icon|avatar-badge|smilie-icon)\b/i;

/** 将正文 img 转为子比 lazysizes 懒加载（placeholder + data-src）；首图保持直出，减少刷新时闪屏 */
export function applyLazyImagesToContent(
  html: string,
  placeholder = ZIBLL_THEME_DEFAULTS.lazy_thumb_lg
): string {
  let imageIndex = 0;
  return html.replace(/<img\b([^>]*)>/gi, (match, attrs: string) => {
    imageIndex += 1;
    if (imageIndex === 1) return match;

    if (/\bdata-src=/i.test(attrs) || /\blazyload\b/i.test(attrs)) return match;
    if (/\bclass=["'][^"']*["']/i.test(attrs) && LAZY_SKIP_CLASS.test(attrs)) return match;

    const srcMatch = attrs.match(/\bsrc=["']([^"']+)["']/i);
    if (!srcMatch) return match;
    const src = srcMatch[1];
    if (!src || src === placeholder) return match;

    let nextAttrs = attrs.replace(/\bsrc=["'][^"']+["']/i, "").trim();
    if (/\bclass=/i.test(nextAttrs)) {
      nextAttrs = nextAttrs.replace(/\bclass=["']([^"']*)["']/i, (_, cls: string) => {
        const merged = cls.includes("lazyload") ? cls : `${cls} lazyload`.trim();
        return `class="${merged}"`;
      });
    } else {
      nextAttrs = `${nextAttrs} class="lazyload"`.trim();
    }

    return `<img ${nextAttrs} src="${placeholder}" data-src="${src}">`;
  });
}

export async function renderPostContent(
  db: D1Database,
  content: string,
  opts: { lazyImages?: boolean } = {}
): Promise<string> {
  const config = await getGitHubConfig(db);
  let html = renderMarkdown(rewriteGitHubImageUrlsInContent(content, config));
  html = unwrapSelfLinkedImages(html);
  html = applyImgboxLinks(html);
  if (opts.lazyImages) {
    html = applyLazyImagesToContent(html);
  }
  // 懒加载后再次重写，确保 src / data-src 都按当前外链规则输出
  html = rewriteGitHubImageUrlsInContent(html, config);
  return html;
}

export async function rewritePostImageUrl(db: D1Database, url: string): Promise<string> {
  if (!url) return url;
  const config = await getGitHubConfig(db);
  return rewriteGitHubImageUrlIfMatch(url, config);
}
