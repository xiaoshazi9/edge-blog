import { marked } from "marked";

export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

marked.setOptions({ gfm: true, breaks: true });

/** 子比 EnlighterJS 识别 `pre code`；`special` 与古腾堡代码块一致 */
marked.use({
  renderer: {
    code({ text, lang }: { text: string; lang?: string }) {
      const language = (lang || "").trim().replace(/[^a-zA-Z0-9+#.-]/g, "");
      const cls = language
        ? ` class="language-${language} special"`
        : ' class="special"';
      return `<pre><code${cls}>${escapeHtml(text)}</code></pre>\n`;
    },
  },
});

export function renderMarkdown(content: string): string {
  return marked.parse(content, { async: false }) as string;
}

export function truncate(text: string, len: number): string {
  if (text.length <= len) return text;
  return text.slice(0, len).trimEnd() + "…";
}

/** 从 Markdown / HTML 中提取第一张图片 URL */
export function extractFirstImageUrl(text: string): string {
  if (!text) return "";
  const md = text.match(/!\[[^\]]*\]\(([^)\s]+)\)/);
  if (md?.[1]) return md[1];
  const html = text.match(/<img\b[^>]*\bsrc=["']([^"']+)["']/i);
  if (html?.[1]) return html[1];
  return "";
}

/** 列表缩略图：封面图优先，否则正文首图 */
export function resolvePostListThumb(post: {
  cover_image?: string | null;
  content?: string | null;
  list_thumb?: string | null;
}): string {
  return (
    post.list_thumb?.trim() ||
    post.cover_image?.trim() ||
    extractFirstImageUrl(post.content || "") ||
    ""
  );
}

/** 从 Markdown 提取纯文本，用于列表摘要、RSS 等（不渲染 HTML） */
export function plainTextFromMarkdown(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/!\[[^\]]*\]\[[^\]]*\]/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\[[^\]]*\]/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/(\*\*|__|\*|_|~~|`)/g, "")
    .replace(/^>\s?/gm, "")
    .replace(/^\s*[-*+]\s+/gm, "")
    .replace(/^\s*\d+\.\s+/gm, "")
    .replace(/\|/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function excerptPlain(
  post: { excerpt?: string | null; content?: string | null },
  maxLen = 160
): string {
  const raw = (post.excerpt?.trim() || post.content || "").trim();
  if (!raw) return "";
  return truncate(plainTextFromMarkdown(raw), maxLen);
}

export function formatDate(dateStr: string | null | undefined): string {
  if (!dateStr) return "";
  return new Date(dateStr).toLocaleDateString("zh-CN", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

export function formatRelativeTime(dateStr: string | null | undefined): string {
  if (!dateStr) return "";
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "刚刚";
  if (mins < 60) return `${mins}分钟前`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}小时前`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}天前`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months}个月前`;
  return formatDate(dateStr);
}
