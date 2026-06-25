export type ContentType = "post" | "page";
export type ContentStatus = "draft" | "published";
export type Visibility = "public" | "hidden" | "password";
export type CommentStatus = "waiting" | "approved" | "spam";

export type Post = {
  id: number;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  cover_image: string;
  status: ContentStatus;
  type: ContentType;
  sort_order: number;
  is_sticky: number;
  template: string;
  allow_comment: number;
  comments_count: number;
  visibility: Visibility;
  password: string;
  seo_description: string;
  view_count: number;
  like_count: number;
  created_at: string;
  updated_at: string;
  published_at: string | null;
  deleted_at: string | null;
};

export type Tag = {
  id: number;
  name: string;
  slug: string;
  description: string;
  created_at: string;
};

export type Keyword = {
  id: number;
  name: string;
  slug: string;
  description: string;
  created_at: string;
};

export type Category = {
  id: number;
  name: string;
  slug: string;
  description: string;
  parent_id: number | null;
  sort_order: number;
  post_count: number;
  created_at: string;
};

export type Comment = {
  id: number;
  post_id: number;
  parent_id: number | null;
  author_id: number | null;
  author: string;
  email: string;
  url: string;
  ip: string;
  content: string;
  status: CommentStatus;
  like_count: number;
  is_topping: number;
  is_hot: number;
  created_at: string;
  /** 由 enrichCommentsWithAuthors 填充 */
  author_avatar_url?: string;
};

export type UserRole = "administrator" | "editor" | "subscriber";
export type UserStatus = "active" | "disabled";

export type PublicUser = {
  id: number;
  username: string;
  email: string;
  display_name: string;
  avatar_url: string;
  role: UserRole;
};

export type Media = {
  id: number;
  filename: string;
  r2_key: string;
  mime_type: string;
  size_bytes: number;
  alt_text: string;
  created_at: string;
};

export type ContentField = {
  id: number;
  content_id: number;
  name: string;
  type: "str" | "int" | "float";
  value: string;
};

export type Navigation = {
  id: number;
  label: string;
  url: string;
  type: "internal" | "external" | "page";
  parent_id: number | null;
  sort_order: number;
  visible: number;
  created_at: string;
};

export type Theme = {
  id: number;
  name: string;
  slug: string;
  description: string;
  preview_image: string;
  is_builtin: number;
  path: string;
  created_at: string;
};

export type ThemeTemplates = {
  layout: string;
  home: string;
  post: string;
  page: string;
  tag: string;
  keyword: string;
  category: string;
  archive: string;
  search: string;
  css: string;
};

export type RouteSettings = {
  post: string;
  tag: string;
  keyword: string;
  category: string;
  page: string;
  archive: string;
  search: string;
  searchParam: string;
  pageSuffix: string;
};

export type ZibllSliderSlide = {
  image: string;
  link?: string;
  alt?: string;
};

export type ZibllHomeSliderConfig = {
  enabled: boolean;
  autoplay: boolean;
  interval: number;
  /** manual=仅用手动图片；posts=无手动图时用带封面的文章 */
  source: "manual" | "posts";
  slides: ZibllSliderSlide[];
};

/** 子比主题外观素材（侧栏用户卡封面、懒加载占位图等） */
export type ZibllThemeConfig = {
  user_card_cover: string;
  user_card_cover_link: string;
  lazy_thumb: string;
  lazy_thumb_lg: string;
  lazy_avatar: string;
};

export const ZIBLL_THEME_DEFAULTS: ZibllThemeConfig = {
  user_card_cover: "/themes/zibll/img/user_t.jpg",
  user_card_cover_link: "",
  lazy_thumb: "/themes/zibll/img/thumbnail.svg",
  lazy_thumb_lg: "/themes/zibll/img/thumbnail-lg.svg",
  lazy_avatar: "/themes/zibll/img/avatar-default.png",
};

export type WidgetsConfig = {
  recent_posts: boolean;
  recent_comments: boolean;
  categories: boolean;
  archives: boolean;
  tag_cloud: boolean;
  keyword_cloud: boolean;
  search: boolean;
};

export type SiteSettings = {
  site_title: string;
  site_description: string;
  site_logo: string;
  site_logo_dark: string;
  active_theme: string;
  posts_per_page: number;
  permalink_style: string;
  comment_moderation: boolean;
  comment_require_email: boolean;
  comment_allow_guest: boolean;
  comment_require_login: boolean;
  comment_captcha: boolean;
  admin_login_captcha: boolean;
  comment_min_length: number;
  allow_registration: boolean;
  feed_full_text: boolean;
  routes: RouteSettings;
  widgets: WidgetsConfig;
  zibll_home_slider: ZibllHomeSliderConfig;
  zibll_theme: ZibllThemeConfig;
  page_cache_enabled: boolean;
  page_cache_ttl: number;
  cache_version: number;
};

export type PostWithRelations = Post & {
  tags: Tag[];
  keywords: Keyword[];
  categories: Category[];
  fields: ContentField[];
};

export type CommentWithPost = Comment & {
  post_title?: string;
};

export type Paginated<T> = {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

export type ArchiveMonth = {
  year: string;
  month: string;
  count: number;
};

export const PERMALINK_PRESETS: Record<string, string> = {
  default: "/post/{slug}",
  typecho_id: "/archives/{id}",
  typecho_slug: "/archives/{slug}.html",
  date: "/archives/{year}/{month}/{day}/{slug}.html",
  category: "/{category}/{slug}.html",
};
