export type PlatformContentRule = {
  kind: "class" | "id" | "article-class";
  value: string;
  hint: string;
  drillClass?: string;
};

export type BlogPlatformProfile = {
  id: string;
  name: string;
  detect: RegExp[];
  rules: PlatformContentRule[];
};

/** 市面常见博客 / CMS 正文容器规则（按 detect 匹配后优先使用） */
export const BLOG_PLATFORMS: BlogPlatformProfile[] = [
  {
    id: "wordpress",
    name: "WordPress",
    detect: [/WordPress/i, /wp-content\/themes\//i, /wp-theme-/i, /wp-block-/i, /wp-posts-content/i],
    rules: [
      { kind: "class", value: "wp-posts-content", hint: "Zibll / 子比正文" },
      { kind: "class", value: "wp-block-post-content", hint: "古腾堡正文" },
      { kind: "id", value: "content", hint: "#content 正文区" },
      { kind: "class", value: "entry-content", hint: "entry-content" },
      { kind: "class", value: "post-content", hint: "post-content" },
      { kind: "class", value: "article-content", hint: "article-content", drillClass: "wp-posts-content" },
      { kind: "class", value: "single-content", hint: "single-content" },
    ],
  },
  {
    id: "typecho",
    name: "Typecho",
    detect: [/Typecho/i, /\/usr\/themes\//i, /typecho\.org/i, /id=["']post-content["']/i],
    rules: [
      { kind: "id", value: "post-content", hint: "#post-content", drillClass: "entry-content" },
      { kind: "id", value: "post-content", hint: "#post-content" },
      { kind: "class", value: "entry-content", hint: "entry-content" },
      { kind: "article-class", value: "content", hint: "article .content" },
      { kind: "class", value: "post-content", hint: "post-content" },
      { kind: "id", value: "archives-content", hint: "#archives-content" },
    ],
  },
  {
    id: "ghost",
    name: "Ghost",
    detect: [/Ghost\s*\d/i, /ghost\.io/i, /gh-content/i, /post-full-content/i],
    rules: [
      { kind: "class", value: "gh-content", hint: "gh-content" },
      { kind: "class", value: "post-full-content", hint: "post-full-content" },
      { kind: "class", value: "post-content", hint: "post-content" },
    ],
  },
  {
    id: "hexo",
    name: "Hexo",
    detect: [/Hexo/i, /hexo-theme/i, /powered by hexo/i],
    rules: [
      { kind: "class", value: "post-content", hint: "post-content" },
      { kind: "class", value: "article-entry", hint: "article-entry" },
      { kind: "article-class", value: "content", hint: "article .content" },
    ],
  },
  {
    id: "halo",
    name: "Halo",
    detect: [/Halo\s*\d/i, /halo\.run/i, /\/themes\/[^/"']*halo/i],
    rules: [
      { kind: "class", value: "markdown-body", hint: "markdown-body" },
      { kind: "class", value: "post-content", hint: "post-content" },
      { kind: "article-class", value: "content", hint: "article 正文" },
    ],
  },
  {
    id: "zblog",
    name: "Z-Blog",
    detect: [/Z-Blog/i, /zblogphp/i, /zb_users\//i],
    rules: [
      { kind: "class", value: "article-content", hint: "article-content" },
      { kind: "id", value: "divArticle", hint: "#divArticle" },
      { kind: "class", value: "post-body", hint: "post-body" },
    ],
  },
  {
    id: "emlog",
    name: "Emlog",
    detect: [/emlog/i, /\/content\/templates\//i],
    rules: [
      { kind: "id", value: "emlogPost", hint: "#emlogPost" },
      { kind: "class", value: "markdown", hint: "markdown 正文" },
      { kind: "class", value: "blogtext", hint: "blogtext" },
    ],
  },
  {
    id: "pbootcms",
    name: "PbootCMS",
    detect: [/PbootCMS/i, /pbootcms/i],
    rules: [
      { kind: "class", value: "article-content", hint: "article-content" },
      { kind: "class", value: "content", hint: ".content 正文" },
    ],
  },
  {
    id: "dedecms",
    name: "DedeCMS",
    detect: [/DedeCMS|Dedecms/i, /\/templets\//i],
    rules: [
      { kind: "class", value: "article-text", hint: "article-text" },
      { kind: "id", value: "content_main", hint: "#content_main" },
    ],
  },
  {
    id: "joomla",
    name: "Joomla",
    detect: [/Joomla!/i, /com_content/i],
    rules: [
      { kind: "class", value: "com-content-article__body", hint: "文章正文" },
      { kind: "class", value: "article-content", hint: "article-content" },
    ],
  },
  {
    id: "drupal",
    name: "Drupal",
    detect: [/Drupal/i, /drupal\.js/i],
    rules: [
      { kind: "class", value: "field--name-body", hint: "field-body" },
      { kind: "article-class", value: "content", hint: "article 正文" },
    ],
  },
  {
    id: "discuz",
    name: "Discuz",
    detect: [/Discuz!/i, /discuz/i],
    rules: [
      { kind: "class", value: "t_f", hint: "帖子正文 t_f" },
      { kind: "class", value: "pcb", hint: "帖子内容 pcb" },
    ],
  },
];

/** 未识别平台时的通用正文规则 */
export const UNIVERSAL_CONTENT_RULES: PlatformContentRule[] = [
  { kind: "class", value: "wp-posts-content", hint: "WordPress / Zibll 正文" },
  { kind: "class", value: "wp-block-post-content", hint: "WordPress 古腾堡正文" },
  { kind: "class", value: "entry-content", hint: "entry-content" },
  { kind: "class", value: "post-content", hint: "post-content" },
  { kind: "class", value: "markdown-body", hint: "Markdown 正文" },
  { kind: "class", value: "rich_media_content", hint: "微信文章正文" },
  { kind: "class", value: "gh-content", hint: "Ghost 正文" },
  { kind: "class", value: "article-content", hint: "article-content", drillClass: "wp-posts-content" },
  { kind: "id", value: "post-content", hint: "#post-content", drillClass: "entry-content" },
];

export const SUPPORTED_BLOG_PLATFORM_NAMES = BLOG_PLATFORMS.map((p) => p.name).join("、");

export function detectBlogPlatform(html: string): BlogPlatformProfile | null {
  const head = html.slice(0, 120000);
  let best: { platform: BlogPlatformProfile; score: number } | null = null;

  for (const platform of BLOG_PLATFORMS) {
    let score = 0;
    for (const re of platform.detect) {
      if (re.test(head)) score += 1;
    }
    if (score > 0 && (!best || score > best.score)) {
      best = { platform, score };
    }
  }
  return best?.platform ?? null;
}
