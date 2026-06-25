import type { Post, RouteSettings, SiteSettings, Tag, Keyword, Category, Comment, PublicUser, ZibllThemeConfig } from "../lib/types";
import { buildPostUrl, buildTagUrl, buildKeywordUrl, buildSearchUrl, buildCategoryUrl, buildArchiveUrl } from "../lib/router";
import { formatDate, escapeHtml, excerptPlain } from "../lib/markdown";
import { renderPostContent, rewritePostImageUrl } from "../services/content-render.service";
import { loadThemeTemplates, renderTemplate } from "../services/theme.service";
import { loadSidebarData, renderSidebar } from "../services/widget.service";
import { enrichPostsForList, getAdjacentPosts } from "../services/post.service";
import { buildCommentTree } from "../services/comment.service";
import { ZIBLL_STYLESHEETS, buildZibllInlineCss, buildZibllFooterScripts, buildZibllBodyBootScript, type ZibllThemeMode, parseZibllThemeMode } from "../themes/zibll";
import { buildZibllAuthExtras } from "../themes/zibll-auth";
import {
  renderZibllHeader,
  renderZibllSortBar,
  renderZibllPostsList,
  renderZibllPagination,
  renderZibllPostArticle,
  renderZibllPostNav,
  renderZibllCommentsBlock,
  renderZibllFluidSlider,
  resolveHomeSliderSlides,
  renderZibllSearchOverlay,
  renderZibllSearchForm,
  renderZibllCategoryCover,
  renderZibllTagCover,
} from "../themes/zibll-render";
import { getUserById, isAdminRole, shouldRequireCommentCaptcha } from "../services/user.service";
import type { Navigation } from "../lib/types";
import type { Env } from "../env";

export type RenderContext = {
  site: SiteSettings;
  navigations: Navigation[];
  categories: Category[];
  themeSlug: string;
  sidebarHtml: string;
  currentUser: PublicUser | null;
  themeMode: ZibllThemeMode;
};

export async function buildRenderContext(
  env: Env,
  req?: { header: (name: string) => string | undefined }
): Promise<RenderContext> {
  const { getSiteSettings } = await import("../services/settings.service");
  const { listNavigations } = await import("../services/nav.service");
  const { getActiveTheme } = await import("../services/theme.service");
  const { getOptionalUser } = await import("../middleware/auth");
  const { rewritePostImageUrl } = await import("../services/content-render.service");

  const { listCategories } = await import("../services/category.service");

  const [site, navigations, themeSlug, sidebarData, categories] = await Promise.all([
    getSiteSettings(env.DB),
    listNavigations(env.DB, true),
    getActiveTheme(env.DB),
    loadSidebarData(env.DB),
    listCategories(env.DB),
  ]);

  let currentUser: PublicUser | null = null;
  if (req) {
    const payload = await getOptionalUser({ env, req });
    if (payload) {
      const user = await getUserById(env.DB, payload.sub);
      if (user && user.status === "active") {
        const avatar_url = user.avatar_url
          ? await rewritePostImageUrl(env.DB, user.avatar_url)
          : "";
        currentUser = {
          id: user.id,
          username: user.username,
          email: user.email,
          display_name: user.display_name,
          avatar_url,
          role: user.role,
        };
      }
    }
  }

  return {
    site,
    navigations,
    categories,
    themeSlug,
    sidebarHtml: renderSidebar(sidebarData, site, { themeSlug, currentUser }),
    currentUser,
    themeMode: parseZibllThemeMode(req?.header("Cookie")),
  };
}

function renderNavigation(navigations: Navigation[]): string {
  return navigations
    .filter((n) => n.visible)
    .map((n) => `<a href="${escapeHtml(n.url)}">${escapeHtml(n.label)}</a>`)
    .join("");
}

function renderPostCard(post: Post, routes: RouteSettings, themeSlug = "default"): string {
  const url = buildPostUrl(routes, post);
  const excerpt = escapeHtml(excerptPlain(post, 120));
  const date = formatDate(post.published_at || post.created_at);
  const stickyDefault = post.is_sticky ? `<span class="sticky-badge">置顶</span> ` : "";
  return `<article class="post-card${post.is_sticky ? " is-sticky" : ""}">
  <h2>${stickyDefault}<a href="${escapeHtml(url)}">${escapeHtml(post.title)}</a></h2>
  <p class="excerpt">${excerpt}</p>
  <div class="meta">${date}</div>
</article>`;
}

async function renderPostsList(
  posts: Post[],
  routes: RouteSettings,
  themeSlug: string,
  db?: D1Database,
  authorName?: string,
  zibllTheme?: ZibllThemeConfig
): Promise<string> {
  if (posts.length === 0) {
    return themeSlug === "zibll"
      ? '<div class="text-center muted-3-color em09" style="padding:3rem 0">暂无内容</div>'
      : '<p class="empty">暂无内容</p>';
  }
  if (themeSlug === "zibll" && db) {
    const enriched = await enrichPostsForList(db, posts);
    return renderZibllPostsList(enriched, routes, authorName || "博主", zibllTheme);
  }
  return posts.map((p) => renderPostCard(p, routes, themeSlug)).join("\n");
}

function renderTags(tags: Tag[], routes: RouteSettings, themeSlug = "default"): string {
  if (tags.length === 0) return "";
  if (themeSlug === "zibll") {
    return tags
      .map((t) => `<a class="but" href="${escapeHtml(buildTagUrl(routes, t))}"># ${escapeHtml(t.name)}</a>`)
      .join("");
  }
  return tags
    .map((t) => `<a class="tag-link" href="${escapeHtml(buildTagUrl(routes, t))}">${escapeHtml(t.name)}</a>`)
    .join("");
}

function renderKeywords(keywords: Keyword[], routes: RouteSettings): string {
  if (keywords.length === 0) return "";
  return keywords
    .map((k) => `<a class="kw-link" href="${escapeHtml(buildKeywordUrl(routes, k))}">${escapeHtml(k.name)}</a>`)
    .join("");
}

function renderPagination(
  page: number,
  totalPages: number,
  baseUrl: string,
  themeSlug = "default"
): string {
  if (totalPages <= 1) return "";
  if (themeSlug === "zibll") {
    return renderZibllPagination(page, totalPages, baseUrl);
  }
  const parts: string[] = ['<div class="pagination">'];
  if (page > 1) parts.push(`<a href="${baseUrl}${baseUrl.includes("?") ? "&" : "?"}page=${page - 1}">上一页</a>`);
  parts.push(`<span class="current">${page} / ${totalPages}</span>`);
  if (page < totalPages) parts.push(`<a href="${baseUrl}${baseUrl.includes("?") ? "&" : "?"}page=${page + 1}">下一页</a>`);
  parts.push("</div>");
  return parts.join("");
}

function renderCommentItem(c: Comment & { replies?: Comment[] }, depth = 0): string {
  let html = `<li class="comment-item" style="margin-left:${depth * 20}px">
    <div class="comment-author">${escapeHtml(c.author)}</div>
    <div class="comment-meta">${formatDate(c.created_at)}</div>
    <div class="comment-content">${escapeHtml(c.content)}</div>
  </li>`;
  if (c.replies?.length) {
    html += `<ul class="comment-replies">${c.replies.map((r) => renderCommentItem(r as Comment & { replies?: Comment[] }, depth + 1)).join("")}</ul>`;
  }
  return html;
}

function renderDefaultCommentCaptchaFields(): string {
  return `<div class="comment-captcha" style="margin:.5rem 0;display:flex;flex-wrap:wrap;align-items:center;gap:.5rem">
<input type="hidden" name="captcha_token" id="comment-captcha-token" value="">
<span id="comment-captcha-q" style="font-size:13px;color:#666">验证码加载中…</span>
<input type="text" name="captcha_answer" id="comment-captcha-answer" inputmode="numeric" autocomplete="off" placeholder="计算结果" style="max-width:100px;padding:.45rem .5rem">
<button type="button" id="comment-captcha-refresh" style="padding:.35rem .65rem">换一题</button>
</div>
<script>
(function(){
  function loadCaptcha(){
    fetch('/api/captcha',{credentials:'same-origin'}).then(function(r){return r.json();}).then(function(d){
      var t=document.getElementById('comment-captcha-token');
      var q=document.getElementById('comment-captcha-q');
      if(t)t.value=d.token||'';
      if(q)q.textContent='验证码：'+(d.question||'');
      var a=document.getElementById('comment-captcha-answer');
      if(a)a.value='';
    }).catch(function(){
      var q=document.getElementById('comment-captcha-q');
      if(q)q.textContent='验证码加载失败';
    });
  }
  loadCaptcha();
  document.getElementById('comment-captcha-refresh')?.addEventListener('click',function(e){e.preventDefault();loadCaptcha();});
})();
</script>`;
}

export function renderCommentsSection(
  postId: number,
  comments: Comment[],
  allowComment: boolean,
  site: SiteSettings,
  currentUser: PublicUser | null,
  themeSlug = "default",
  postAuthor?: { name: string; userId: number | null },
  isAdmin = false
): string {
  if (!allowComment && comments.length === 0) return "";
  const tree = buildCommentTree(comments);
  const list =
    tree.length > 0
      ? `<ol class="comment-list">${tree.map((c) => renderCommentItem(c)).join("")}</ol>`
      : "<p>暂无评论，快来抢沙发吧。</p>";

  let form = "";
  const minLen = site.comment_min_length;
  const needCaptcha = shouldRequireCommentCaptcha(site.comment_captcha, currentUser);
  const captchaBlock = needCaptcha ? renderDefaultCommentCaptchaFields() : "";
  if (!allowComment) {
    form = "<p>评论已关闭</p>";
  } else if (site.comment_require_login && !currentUser) {
    form = renderCommentAuthPanel(site.allow_registration);
  } else if (!site.comment_allow_guest && !currentUser) {
    form = renderCommentAuthPanel(site.allow_registration, "请登录后发表评论");
  } else if (currentUser) {
    form = `<form class="comment-form" method="post" action="/api/comments">
    <input type="hidden" name="post_id" value="${postId}">
    <p class="comment-as">以 <strong>${escapeHtml(currentUser.display_name)}</strong> 的身份评论 · <a href="#" onclick="BlogAuth.logout();return false">退出</a></p>
    <textarea name="content" placeholder="写下你的评论...（至少 ${minLen} 字）" required minlength="${minLen}"></textarea>
    ${captchaBlock}
    <button type="submit">提交评论</button>
  </form>`;
  } else {
    const emailRequired = site.comment_require_email ? " required" : "";
    form = `<form class="comment-form" method="post" action="/api/comments">
    <input type="hidden" name="post_id" value="${postId}">
    <input type="text" name="author" placeholder="昵称 *" required>
    <input type="email" name="email" placeholder="邮箱${site.comment_require_email ? " *" : ""}"${emailRequired}>
    <input type="url" name="url" placeholder="网站">
    <textarea name="content" placeholder="写下你的评论...（至少 ${minLen} 字）" required minlength="${minLen}"></textarea>
    ${captchaBlock}
    <button type="submit">提交评论</button>
    ${site.allow_registration ? `<p class="comment-hint">已有账号？<a href="#" onclick="BlogAuth.showLogin();return false">登录</a> · <a href="#" onclick="BlogAuth.showRegister();return false">注册</a></p>` : ""}
  </form>
  ${site.allow_registration ? renderCommentAuthScript() : ""}`;
  }

  const zibWrap = themeSlug === "zibll";
  if (zibWrap) {
    return renderZibllCommentsBlock({
      postId,
      commentCount: comments.length,
      tree,
      allowComment,
      currentUser,
      allowRegister: site.allow_registration,
      requireLogin: site.comment_require_login,
      allowGuest: site.comment_allow_guest,
      requireEmail: site.comment_require_email,
      postAuthorName: postAuthor?.name || site.site_title,
      postAuthorUserId: postAuthor?.userId ?? null,
      isAdmin,
      commentCaptcha: needCaptcha,
      commentMinLength: minLen,
    });
  }

  return `<section class="comments-section">
    <h3>评论 (${comments.length})</h3>
    ${list}
    ${form}
  </section>`;
}

function renderCommentAuthPanel(allowRegister: boolean, message = "请登录后发表评论"): string {
  return `<div class="comment-auth" id="comment-auth">
    <p>${escapeHtml(message)}</p>
    <div class="comment-auth-tabs">
      <button type="button" class="active" onclick="BlogAuth.showLogin()">登录</button>
      ${allowRegister ? `<button type="button" onclick="BlogAuth.showRegister()">注册</button>` : ""}
    </div>
    <form id="comment-login-form" class="comment-auth-form" onsubmit="return BlogAuth.login(event)">
      <input type="text" name="username" placeholder="用户名" required>
      <input type="password" name="password" placeholder="密码" required>
      <button type="submit">登录</button>
    </form>
    ${allowRegister ? `<form id="comment-register-form" class="comment-auth-form hidden" onsubmit="return BlogAuth.register(event)">
      <input type="text" name="username" placeholder="用户名" required>
      <input type="password" name="password" placeholder="密码（至少6位）" required minlength="6">
      <input type="email" name="email" placeholder="邮箱">
      <input type="text" name="display_name" placeholder="显示名称">
      <button type="submit">注册</button>
    </form>` : ""}
    <p id="comment-auth-msg" class="comment-auth-msg"></p>
  </div>
  ${renderCommentAuthScript()}`;
}

function renderCommentAuthScript(): string {
  return `<script>
  window.BlogAuth = window.BlogAuth || {
    showLogin() {
      const lf = document.getElementById('comment-login-form');
      const rf = document.getElementById('comment-register-form');
      if (lf) lf.classList.remove('hidden');
      if (rf) rf.classList.add('hidden');
    },
    showRegister() {
      const lf = document.getElementById('comment-login-form');
      const rf = document.getElementById('comment-register-form');
      if (lf) lf.classList.add('hidden');
      if (rf) rf.classList.remove('hidden');
    },
    msg(t, ok) {
      const el = document.getElementById('comment-auth-msg');
      if (el) { el.textContent = t; el.className = 'comment-auth-msg ' + (ok ? 'ok' : 'err'); }
    },
    async login(e) {
      e.preventDefault();
      const f = e.target;
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ username: f.username.value, password: f.password.value }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { this.msg(data.error || '登录失败', false); return false; }
      location.reload();
      return false;
    },
    async register(e) {
      e.preventDefault();
      const f = e.target;
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          username: f.username.value,
          password: f.password.value,
          email: f.email?.value || '',
          display_name: f.display_name?.value || '',
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { this.msg(data.error || '注册失败', false); return false; }
      location.reload();
      return false;
    },
    async logout() {
      await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' });
      location.reload();
    },
  };
  </script>`;
}

type LayoutOptions = { bodyExtraClass?: string; siteUrl?: string; fluidWidget?: string; isHome?: boolean };

function buildDocumentTitle(pageTitle: string, site: RenderContext["site"], isHome = false): string {
  if (isHome) {
    return site.site_description.trim()
      ? `${site.site_title} - ${site.site_description}`
      : site.site_title;
  }
  if (pageTitle.trim() === site.site_title.trim()) return site.site_title;
  return `${pageTitle} - ${site.site_title}`;
}

async function wrapLayout(
  ctx: RenderContext,
  title: string,
  content: string,
  metaDesc?: string,
  opts: LayoutOptions = {}
): Promise<string> {
  const templates = await loadThemeTemplates(ctx.themeSlug);
  const isZibll = ctx.themeSlug === "zibll";
  const bodyExtra = opts.bodyExtraClass ? ` ${opts.bodyExtraClass}` : "";
  const authModal = isZibll ? buildZibllAuthExtras(ctx.currentUser, ctx.site.allow_registration) : "";
  const footerScripts = isZibll ? buildZibllFooterScripts(opts.siteUrl || "") + authModal : "";
  const documentTitle = buildDocumentTitle(title, ctx.site, opts.isHome);
  return renderTemplate(templates.layout, {
    title: escapeHtml(title),
    document_title: escapeHtml(documentTitle),
    site_title: escapeHtml(ctx.site.site_title),
    site_description: escapeHtml(ctx.site.site_description),
    meta_description: escapeHtml(metaDesc || ctx.site.site_description),
    body_boot_scripts: isZibll ? buildZibllBodyBootScript() : "",
    navigation: renderNavigation(ctx.navigations),
    header: isZibll
      ? renderZibllHeader(
          ctx.site.site_title,
          ctx.site.site_description,
          ctx.navigations,
          ctx.site.routes,
          ctx.site.site_logo,
          ctx.site.site_logo_dark,
          ctx.categories,
          ctx.currentUser,
          ctx.site.allow_registration
        )
      : "",
    fluid_widget: isZibll ? opts.fluidWidget || "" : "",
    body_class: isZibll ? `${ctx.themeMode} nav-fixed site-layout-2${bodyExtra}` : "",
    theme_inline_css: isZibll ? buildZibllInlineCss() : "",
    stylesheets: isZibll ? ZIBLL_STYLESHEETS : "",
    footer_scripts: footerScripts,
    search_overlay: isZibll ? renderZibllSearchOverlay(ctx.site.routes) : "",
    auth_modal: "",
    content,
    sidebar: ctx.sidebarHtml,
    css: templates.css,
    year: String(new Date().getFullYear()),
    search_url: escapeHtml(buildSearchUrl(ctx.site.routes)),
    search_param: escapeHtml(ctx.site.routes.searchParam),
  });
}

export async function renderHome(
  ctx: RenderContext,
  posts: Post[],
  pagination: { page: number; totalPages: number },
  db?: D1Database
): Promise<string> {
  const templates = await loadThemeTemplates(ctx.themeSlug);
  const isZibll = ctx.themeSlug === "zibll";
  let sortBar = "";
  let fluidWidget = "";
  if (isZibll && db) {
    const enriched = posts.length > 0 ? await enrichPostsForList(db, posts) : [];
    const slides = resolveHomeSliderSlides(ctx.site.zibll_home_slider, enriched, ctx.site.routes);
    fluidWidget = renderZibllFluidSlider(slides, ctx.site.zibll_home_slider, ctx.site.zibll_theme);
    sortBar = renderZibllSortBar();
  } else if (isZibll) {
    sortBar = renderZibllSortBar();
  }
  const postsList = await renderPostsList(
    posts,
    ctx.site.routes,
    ctx.themeSlug,
    db,
    ctx.site.site_title,
    ctx.site.zibll_theme
  );
  const content = renderTemplate(templates.home, {
    home_tab: "",
    sort_bar: sortBar,
    featured_banner: "",
    site_title: escapeHtml(ctx.site.site_title),
    site_description: escapeHtml(ctx.site.site_description),
    posts_list: postsList,
    pagination: renderPagination(pagination.page, pagination.totalPages, "/", ctx.themeSlug),
  });
  return wrapLayout(ctx, ctx.site.site_title, content, undefined, {
    bodyExtraClass: "home blog",
    fluidWidget,
    isHome: true,
  });
}

export async function renderPost(
  ctx: RenderContext,
  post: Post & { tags: Tag[]; keywords?: Keyword[]; categories?: Category[] },
  comments: Comment[] = [],
  db: D1Database,
  originUrl = ""
): Promise<string> {
  const templates = await loadThemeTemplates(ctx.themeSlug);
  const postView = {
    ...post,
    cover_image: post.cover_image ? await rewritePostImageUrl(db, post.cover_image) : "",
  };
  if (ctx.themeSlug === "zibll") {
    const postUrl = buildPostUrl(ctx.site.routes, postView);
    const absolutePostUrl = originUrl
      ? originUrl.replace(/\/$/, "") + (postUrl.startsWith("/") ? postUrl : `/${postUrl}`)
      : postUrl;
    const { getSiteAuthorUser } = await import("../services/user.service");
    const siteAuthor = await getSiteAuthorUser(db);
    const commentsHtml = renderCommentsSection(
      post.id,
      comments,
      !!post.allow_comment,
      ctx.site,
      ctx.currentUser,
      ctx.themeSlug,
      {
        name: siteAuthor?.display_name || ctx.site.site_title,
        userId: siteAuthor?.id ?? null,
      },
      ctx.currentUser ? isAdminRole(ctx.currentUser.role) : false
    );
    const adjacent = await getAdjacentPosts(db, post);
    const prevNextHtml = renderZibllPostNav(
      adjacent.prev
        ? { title: adjacent.prev.title, url: buildPostUrl(ctx.site.routes, adjacent.prev) }
        : null,
      adjacent.next
        ? { title: adjacent.next.title, url: buildPostUrl(ctx.site.routes, adjacent.next) }
        : null
    );
    const content = renderTemplate(templates.post, {
      post_article: renderZibllPostArticle({
        post: postView,
        postUrl,
        absolutePostUrl,
        tags: postView.tags,
        categories: postView.categories ?? [],
        routes: ctx.site.routes,
        authorName: ctx.site.site_title,
        contentHtml: await renderPostContent(db, post.content, { lazyImages: true }),
        commentsHtml,
        prevNextHtml,
        theme: ctx.site.zibll_theme,
      }),
    });
    return wrapLayout(ctx, post.title, content, post.seo_description || post.excerpt, {
      bodyExtraClass: "single single-post",
    });
  }

  const cover = postView.cover_image
    ? `<img class="cover-image" src="${escapeHtml(postView.cover_image)}" alt="${escapeHtml(post.title)}">`
    : "";
  const keywords = post.keywords ?? [];
  const kwHtml = keywords.length
    ? `<div class="keywords"><span class="label">关键词：</span>${renderKeywords(keywords, ctx.site.routes)}</div>`
    : "";
  const content = renderTemplate(templates.post, {
    cover,
    post_title: escapeHtml(post.title),
    post_date: formatDate(post.published_at || post.created_at),
    view_count: String(post.view_count),
    comments_count: String(post.comments_count),
    tags: renderTags(post.tags, ctx.site.routes, ctx.themeSlug),
    keywords: kwHtml,
    post_content: await renderPostContent(db, post.content),
    comments: renderCommentsSection(
      post.id,
      comments,
      !!post.allow_comment,
      ctx.site,
      ctx.currentUser,
      ctx.themeSlug
    ),
  });
  return wrapLayout(ctx, post.title, content, post.seo_description || post.excerpt);
}

export async function renderPage(ctx: RenderContext, page: Post, db: D1Database): Promise<string> {
  const templates = await loadThemeTemplates(ctx.themeSlug);
  const content = renderTemplate(templates.page, {
    post_title: escapeHtml(page.title),
    post_content: await renderPostContent(db, page.content, {
      lazyImages: ctx.themeSlug === "zibll",
    }),
  });
  return wrapLayout(ctx, page.title, content, page.seo_description);
}

export async function renderTagPage(
  ctx: RenderContext,
  tag: Tag,
  posts: Post[],
  pagination: { page: number; totalPages: number; total?: number },
  db?: D1Database
): Promise<string> {
  const templates = await loadThemeTemplates(ctx.themeSlug);
  const baseUrl = buildTagUrl(ctx.site.routes, tag);
  const sortBar = ctx.themeSlug === "zibll" ? renderZibllSortBar() : "";
  const postCount = pagination.total ?? posts.length;
  const tagHeader =
    ctx.themeSlug === "zibll" ? renderZibllTagCover(tag, postCount, ctx.site.zibll_theme) : "";
  const content = renderTemplate(templates.tag, {
    tag_name: escapeHtml(tag.name),
    tag_description: escapeHtml(tag.description),
    tag_header: tagHeader,
    sort_bar: sortBar,
    posts_list: await renderPostsList(
      posts,
      ctx.site.routes,
      ctx.themeSlug,
      db,
      ctx.site.site_title,
      ctx.site.zibll_theme
    ),
    pagination: renderPagination(pagination.page, pagination.totalPages, baseUrl, ctx.themeSlug),
  });
  return wrapLayout(ctx, `标签：${tag.name}`, content);
}

export async function renderCategoryPage(
  ctx: RenderContext,
  category: Category,
  posts: Post[],
  pagination: { page: number; totalPages: number; total?: number },
  db?: D1Database
): Promise<string> {
  const templates = await loadThemeTemplates(ctx.themeSlug);
  const baseUrl = buildCategoryUrl(ctx.site.routes, category);
  const sortBar = ctx.themeSlug === "zibll" ? renderZibllSortBar() : "";
  const postCount = pagination.total ?? category.post_count ?? posts.length;
  const categoryHeader =
    ctx.themeSlug === "zibll" ? renderZibllCategoryCover(category, postCount, ctx.site.zibll_theme) : "";
  const content = renderTemplate(templates.category, {
    category_name: escapeHtml(category.name),
    category_description: escapeHtml(category.description),
    category_header: categoryHeader,
    sort_bar: sortBar,
    posts_list: await renderPostsList(
      posts,
      ctx.site.routes,
      ctx.themeSlug,
      db,
      ctx.site.site_title,
      ctx.site.zibll_theme
    ),
    pagination: renderPagination(pagination.page, pagination.totalPages, baseUrl, ctx.themeSlug),
  });
  return wrapLayout(ctx, `分类：${category.name}`, content);
}

export async function renderArchivePage(
  ctx: RenderContext,
  title: string,
  posts: Post[],
  pagination: { page: number; totalPages: number },
  baseUrl: string,
  db?: D1Database
): Promise<string> {
  const templates = await loadThemeTemplates(ctx.themeSlug);
  const content = renderTemplate(templates.archive, {
    archive_title: escapeHtml(title),
    posts_list: await renderPostsList(
      posts,
      ctx.site.routes,
      ctx.themeSlug,
      db,
      ctx.site.site_title,
      ctx.site.zibll_theme
    ),
    pagination: renderPagination(pagination.page, pagination.totalPages, baseUrl, ctx.themeSlug),
  });
  return wrapLayout(ctx, title, content);
}

export async function renderKeywordPage(
  ctx: RenderContext,
  keyword: { name: string; slug: string; description: string },
  posts: Post[],
  pagination: { page: number; totalPages: number },
  db?: D1Database
): Promise<string> {
  const templates = await loadThemeTemplates(ctx.themeSlug);
  const baseUrl = buildKeywordUrl(ctx.site.routes, keyword);
  const content = renderTemplate(templates.keyword, {
    keyword_name: escapeHtml(keyword.name),
    keyword_description: escapeHtml(keyword.description),
    posts_list: await renderPostsList(
      posts,
      ctx.site.routes,
      ctx.themeSlug,
      db,
      ctx.site.site_title,
      ctx.site.zibll_theme
    ),
    pagination: renderPagination(pagination.page, pagination.totalPages, baseUrl, ctx.themeSlug),
  });
  return wrapLayout(ctx, `关键词：${keyword.name}`, content);
}

export async function renderSearchPage(
  ctx: RenderContext,
  query: string,
  posts: Post[],
  pagination: { page: number; totalPages: number },
  db?: D1Database
): Promise<string> {
  const templates = await loadThemeTemplates(ctx.themeSlug);
  const searchUrl = buildSearchUrl(ctx.site.routes);
  const baseUrl = query ? `${searchUrl}?${ctx.site.routes.searchParam}=${encodeURIComponent(query)}` : searchUrl;
  const searchBox =
    ctx.themeSlug === "zibll"
      ? renderZibllSearchForm(ctx.site.routes, query, { extraClass: "main-search" })
      : "";
  const content = renderTemplate(templates.search, {
    search_url: escapeHtml(searchUrl),
    search_param: escapeHtml(ctx.site.routes.searchParam),
    query: escapeHtml(query),
    search_box: searchBox,
    posts_list: await renderPostsList(
      posts,
      ctx.site.routes,
      ctx.themeSlug,
      db,
      ctx.site.site_title,
      ctx.site.zibll_theme
    ),
    pagination: renderPagination(pagination.page, pagination.totalPages, baseUrl, ctx.themeSlug),
  });
  const title = query ? `搜索：${query}` : "搜索";
  return wrapLayout(ctx, title, content);
}

export async function render404(ctx: RenderContext): Promise<string> {
  const content = `<section class="error-page"><h1>404</h1><p>页面不存在</p><a href="/">返回首页</a></section>`;
  return wrapLayout(ctx, "404", content);
}

export { buildArchiveUrl };
