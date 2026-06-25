import type {
  Post,
  RouteSettings,
  Navigation,
  PublicUser,
  Tag,
  Category,
  ZibllHomeSliderConfig,
  ZibllThemeConfig,
  Comment,
} from "../lib/types";
import { ZIBLL_THEME_DEFAULTS } from "../lib/types";
import { resolveAvatarUrl } from "../services/comment.service";
import type { PostListItem } from "../services/post.service";
import { buildPostUrl, buildTagUrl, buildCategoryUrl, buildSearchUrl } from "../lib/router";
import { escapeHtml, truncate, formatRelativeTime, formatDate, excerptPlain, resolvePostListThumb } from "../lib/markdown";
import { isAdminRole } from "../services/user.service";

const CAT_COLORS = ["c-blue", "c-yellow", "c-green", "c-purple", "c-red"];

type NavNode = Navigation & { children: NavNode[] };

function buildNavTree(navigations: Navigation[]): NavNode[] {
  const visible = navigations.filter((n) => n.visible);
  const byParent = new Map<number | null, Navigation[]>();
  for (const n of visible) {
    const pid = n.parent_id ?? null;
    if (!byParent.has(pid)) byParent.set(pid, []);
    byParent.get(pid)!.push(n);
  }
  for (const list of byParent.values()) {
    list.sort((a, b) => a.sort_order - b.sort_order || a.id - b.id);
  }
  function walk(parentId: number | null): NavNode[] {
    return (byParent.get(parentId) ?? []).map((n) => ({
      ...n,
      children: walk(n.id),
    }));
  }
  return walk(null);
}

function renderNavMenuItem(item: NavNode, extraClass = ""): string {
  const hasChildren = item.children.length > 0;
  const childCls = hasChildren ? " menu-item-has-children" : "";
  const cls = `menu-item${childCls}${extraClass ? ` ${extraClass}` : ""}`;
  let html = `<li class="${cls}"><a href="${escapeHtml(item.url)}">${escapeHtml(item.label)}</a>`;
  if (hasChildren) {
    html += `<ul class="sub-menu">${item.children.map((c) => renderNavMenuItem(c)).join("")}</ul>`;
  }
  html += "</li>";
  return html;
}

export function renderZibllNavMenu(
  navigations: Navigation[],
  routes?: RouteSettings,
  categories: Category[] = []
): string {
  const tree = buildNavTree(navigations);
  let html =
    tree.length > 0
      ? tree.map((n) => renderNavMenuItem(n)).join("")
      : '<li class="menu-item menu-item-home current-menu-item"><a href="/">首页</a></li>';

  if (routes && categories.length > 0 && navigations.filter((n) => n.visible).length <= 1) {
    html += categories
      .slice(0, 10)
      .map(
        (c) =>
          `<li class="menu-item"><a href="${escapeHtml(buildCategoryUrl(routes, c))}">${escapeHtml(c.name)}</a></li>`
      )
      .join("");
  }
  return html;
}

export function zibSvg(name: string, viewBox = "0 0 1024 1024", className = "icon"): string {
  return `<svg class="${className}" aria-hidden="true"${viewBox !== "0 0 1024 1024" ? ` data-viewBox="${viewBox}"` : ""} viewBox="${viewBox}"><use xlink:href="#icon-${name}"></use></svg>`;
}

const AVATAR_DEFAULT = ZIBLL_THEME_DEFAULTS.lazy_avatar;

function zibLazyImg(
  src: string,
  placeholder: string,
  alt: string,
  className: string,
  lazy = true
): string {
  const safeAlt = escapeHtml(alt);
  const safeSrc = escapeHtml(src?.trim() || "");
  const safePlaceholder = escapeHtml(placeholder);
  if (!safeSrc || safeSrc === safePlaceholder) {
    return `<img class="${className}" src="${safePlaceholder}" alt="${safeAlt}">`;
  }
  if (!lazy) {
    return `<img class="${className}" src="${safeSrc}" alt="${safeAlt}">`;
  }
  return `<img class="${className} lazyload" src="${safePlaceholder}" data-src="${safeSrc}" alt="${safeAlt}">`;
}

function renderUserCover(cover: string, placeholder: string, link = ""): string {
  const img = zibLazyImg(cover, placeholder, "", "fit-cover", false);
  const inner = link.trim()
    ? `<a href="${escapeHtml(link.trim())}" target="_blank" rel="noopener noreferrer">${img}</a>`
    : img;
  return `<div class="user-cover graphic" style="padding-bottom:50%;">${inner}</div>`;
}

function renderAvatarImgHtml(src: string, name: string, outerClass = "avatar-img"): string {
  const safeName = escapeHtml(name);
  return `<span class="${outerClass}"><img class="fit-cover avatar" src="${escapeHtml(src)}" alt="${safeName}"></span>`;
}

function renderHeaderAvatarImg(currentUser: PublicUser, size = 29): string {
  const name = currentUser.display_name || currentUser.username;
  const src = resolveAvatarUrl({
    avatarUrl: currentUser.avatar_url,
    email: currentUser.email,
    fallback: AVATAR_DEFAULT,
    size: size * 2,
  });
  return renderAvatarImgHtml(src, name);
}

function renderZibllHeaderUserMenu(currentUser: PublicUser | null, allowRegister: boolean): string {
  if (currentUser) {
    const name = escapeHtml(currentUser.display_name || currentUser.username);
    const sub = escapeHtml(currentUser.email || currentUser.role);
    const avatar = renderHeaderAvatarImg(currentUser);
    const canAccessAdmin = isAdminRole(currentUser.role);
    const adminLinks = canAccessAdmin
      ? `<a href="/admin/"><div class="badg mb6 toggle-radius c-blue">${zibSvg("user", "50 0 924 924")}</div><div class="c-blue">后台</div></a>
                <a href="/admin/write"><div class="badg mb6 toggle-radius c-green"><i class="fa fa-fw fa-pencil-square-o"></i></div><div class="c-green">写文章</div></a>`
      : "";
    return `<li>
      <a href="javascript:;" class="btn">${zibSvg("user", "50 0 924 924")}</a>
      <ul class="sub-menu">
        <div class="padding-10">
          <div class="sub-user-box">
            <div class="user-info flex ac relative">
              ${avatar}
              <div class="user-right flex flex1 ac jsb ml10">
                <div class="flex1" style="max-width:calc(100% - 40px)"><b>${name}</b><div class="px12 muted-2-color text-ellipsis">${sub}</div></div>
              </div>
            </div>
            <div class="relative opacity5"><i class="line-form-line"></i></div>
            <div class="mt10 text-center">
              <div class="flex jsa header-user-href">
                ${adminLinks}
                <a href="javascript:;" onclick="BlogAuth.logout();return false"><div class="badg mb6 toggle-radius c-red">${zibSvg("signout")}</div><div class="c-red">退出</div></a>
              </div>
            </div>
          </div>
        </div>
      </ul>
    </li>`;
  }

  const registerLink = allowRegister
    ? `<a href="javascript:;" class="signup-loader"><div class="badg mb6 toggle-radius c-green">${zibSvg("signup")}</div><div class="c-green">注册</div></a>`
    : "";

  return `<li><a href="javascript:;" class="btn signin-loader">${zibSvg("user", "50 0 924 924")}</a>
      <ul class="sub-menu">
        <div class="padding-10">
          <div class="sub-user-box">
            <div class="text-center">
              <div class="flex jsa header-user-href">
                <a href="javascript:;" class="signin-loader"><div class="badg mb6 toggle-radius c-blue">${zibSvg("user", "50 0 924 924")}</div><div class="c-blue">登录</div></a>
                ${registerLink}
              </div>
            </div>
          </div>
        </div>
      </ul>
    </li>`;
}

function renderZibllMobileUserAuth(currentUser: PublicUser | null, allowRegister: boolean): string {
  if (currentUser) {
    const name = escapeHtml(currentUser.display_name || currentUser.username);
    const canAccessAdmin = isAdminRole(currentUser.role);
    const adminLink = canAccessAdmin
      ? `<a href="/admin/"><div class="badg mb6 toggle-radius c-blue"><i class="fa fa-fw fa-cog"></i></div><div class="c-blue">管理后台</div></a>`
      : "";
    const logoutLink = `<a href="javascript:;" onclick="BlogAuth.logout();return false"><div class="badg mb6 toggle-radius c-red">${zibSvg("signout")}</div><div class="c-red">退出</div></a>`;
    return `<div class="padding-10 mobile-user-auth">
      <div class="sub-user-box">
        <p class="muted-color text-center em12 mb10">Hi，${name}</p>
        <div class="text-center">
          <div class="flex jsa header-user-href">${adminLink}${logoutLink}</div>
        </div>
      </div>
    </div>`;
  }

  const registerLink = allowRegister
    ? `<a href="javascript:;" class="signup-loader"><div class="badg mb6 toggle-radius c-green">${zibSvg("signup")}</div><div class="c-green">注册</div></a>`
    : "";

  return `<div class="padding-10 mobile-user-auth">
    <div class="sub-user-box">
      <p class="muted-color text-center em12 mb10">HI！请登录</p>
      <div class="text-center">
        <div class="flex jsa header-user-href">
          <a href="javascript:;" class="signin-loader"><div class="badg mb6 toggle-radius c-blue">${zibSvg("user", "50 0 924 924")}</div><div class="c-blue">登录</div></a>
          ${registerLink}
        </div>
      </div>
    </div>
  </div>`;
}

function renderZibllNavbarLogo(
  siteTitle: string,
  siteDescription: string,
  logoUrl: string,
  logoDarkUrl: string
): string {
  const alt = siteDescription ? `${siteTitle} - ${siteDescription}` : siteTitle;
  if (logoUrl.trim()) {
    const dark = (logoDarkUrl.trim() || logoUrl).trim();
    return `<img src="${escapeHtml(logoUrl.trim())}" switch-src="${escapeHtml(dark)}" alt="${escapeHtml(alt)}">`;
  }
  return `<span class="navbar-logo-text">${escapeHtml(siteTitle)}</span>`;
}

export function renderZibllHeader(
  siteTitle: string,
  siteDescription: string,
  navigations: Navigation[],
  routes: RouteSettings,
  logoUrl = "",
  logoDarkUrl = "",
  categories: Category[] = [],
  currentUser: PublicUser | null = null,
  allowRegister = true
): string {
  const navItems = renderZibllNavMenu(navigations, routes, categories);
  const logo = renderZibllNavbarLogo(siteTitle, siteDescription, logoUrl, logoDarkUrl);
  const canPublish = currentUser ? isAdminRole(currentUser.role) : false;

  return `<header class="header header-layout-1">
  <nav class="navbar navbar-top center">
    <div class="container-fluid container-header">
      <div class="navbar-header">
        <div class="navbar-brand"><a class="navbar-logo" href="/">${logo}</a></div>
        <button type="button" data-toggle-class="mobile-navbar-show" data-target="body" class="navbar-toggle"><i class="em12 css-icon i-menu"><i></i></i></button>
        <a class="main-search-btn navbar-toggle" href="javascript:;">${zibSvg("search")}</a>
      </div>
      <div class="collapse navbar-collapse">
        <ul class="nav navbar-nav">${navItems}</ul>
        <div class="navbar-form navbar-right hide show-nav-but" style="margin-right:-10px;"><a data-toggle-class data-target=".nav.navbar-nav" href="javascript:;" class="but">${zibSvg("menu_2", "0 0 1024 1024", "")}</a></div>
        <div class="navbar-form navbar-right navbar-tools">
          <ul class="list-inline splitters relative">
            ${renderZibllHeaderUserMenu(currentUser, allowRegister)}
            <li class="relative"><a class="main-search-btn btn nav-search-btn" href="javascript:;" aria-label="搜索">${zibSvg("search")}</a></li>
          </ul>
          <a href="javascript:;" class="toggle-theme toggle-radius" title="切换深色模式" aria-label="切换深色模式">${zibSvg("theme")}</a>
          ${canPublish || !currentUser ? `<span class="navbar-but inline-block"><a href="/admin/write" class="newadd-btns but nowave jb-purple radius"><i class="fa fa-fw fa-pencil"></i>发布</a></span>` : ""}
        </div>
      </div>
    </div>
  </nav>
</header>
<div class="mobile-header">
  <nav mini-touch="mobile-nav" touch-direction="left" class="mobile-navbar visible-xs-block scroll-y mini-scrollbar left">
    <a href="javascript:;" class="toggle-theme toggle-radius" title="切换深色模式" aria-label="切换深色模式">${zibSvg("theme")}</a>
    <ul class="mobile-menus theme-box">${navItems}</ul>
    ${renderZibllMobileUserAuth(currentUser, allowRegister)}
  </nav>
  <div class="fixed-body" data-toggle-class="mobile-navbar-show" data-target="body"></div>
</div>`;
}

const DEFAULT_COVER = ZIBLL_THEME_DEFAULTS.lazy_thumb_lg;

/** 子比搜索表单（顶栏弹层 / 搜索页 / 侧栏小工具共用） */
export function renderZibllSearchForm(
  routes: RouteSettings,
  query = "",
  opts: { placeholder?: string; extraClass?: string } = {}
): string {
  const searchUrl = buildSearchUrl(routes);
  const placeholder = opts.placeholder || "开启精彩搜索";
  const extraClass = opts.extraClass ? ` ${opts.extraClass}` : "";
  const hasQuery = Boolean(query.trim());
  return `<div class="search-input${extraClass}">
  <form method="get" class="padding-10 search-form" action="${escapeHtml(searchUrl)}">
    <div class="line-form">
      <div class="search-input-text">
        <input type="search" name="${escapeHtml(routes.searchParam)}" class="line-form-input" tabindex="1" value="${escapeHtml(query)}" autocomplete="off">
        <i class="line-form-line"></i>
        <div class="scale-placeholder${hasQuery ? " is-focus" : ""}" default="${escapeHtml(placeholder)}">${escapeHtml(placeholder)}</div>
        <div class="abs-right muted-color"><button type="submit" tabindex="2" class="null">${zibSvg("search")}</button></div>
      </div>
    </div>
  </form>
</div>`;
}

/** 顶栏搜索弹层 */
export function renderZibllSearchOverlay(routes: RouteSettings): string {
  return `<div mini-touch="nav_search" touch-direction="top" class="main-search fixed-body main-bg box-body navbar-search nopw-sm">
  <div class="container">
    <div class="mb20"><button type="button" class="close" data-toggle-class data-target=".navbar-search">${zibSvg("close", "0 0 1024 1024", "ic-close")}</button></div>
    ${renderZibllSearchForm(routes)}
  </div>
</div>`;
}

/** 分类 / 标签等归档页头图 */
export function renderZibllPageCover(
  titleHtml: string,
  description = "",
  coverImage = DEFAULT_COVER,
  theme: ZibllThemeConfig = ZIBLL_THEME_DEFAULTS
): string {
  const cover = coverImage || theme.lazy_thumb_lg;
  const desc = description.trim();
  return `<div class="page-cover zib-widget mb20">
  ${zibLazyImg(cover, theme.lazy_thumb_lg, "", "fit-cover", cover !== theme.lazy_thumb_lg)}
  <div class="absolute linear-mask"></div>
  <div class="list-inline box-body page-cover-con">
    <div class="title-h-left"><b>${titleHtml}</b></div>
    ${desc ? `<div class="em09 page-desc">${escapeHtml(desc)}</div>` : ""}
  </div>
</div>`;
}

export function renderZibllCategoryCover(
  category: Category,
  postCount: number,
  theme: ZibllThemeConfig = ZIBLL_THEME_DEFAULTS
): string {
  const title = `<i class="fa fa-folder-open em12 mr10 ml6" aria-hidden="true"></i>${escapeHtml(category.name)}<span class="icon-spot">共${postCount}篇</span>`;
  return renderZibllPageCover(title, category.description, theme.lazy_thumb_lg, theme);
}

export function renderZibllTagCover(tag: Tag, postCount: number, theme: ZibllThemeConfig = ZIBLL_THEME_DEFAULTS): string {
  const title = `<i class="fa fa-tags em12 mr10 ml6" aria-hidden="true"></i>${escapeHtml(tag.name)}<span class="icon-spot">共${postCount}篇</span>`;
  return renderZibllPageCover(title, tag.description, theme.lazy_thumb_lg, theme);
}

export type SliderSlide = { image: string; link: string; alt: string };

export function resolveHomeSliderSlides(
  config: ZibllHomeSliderConfig,
  posts: PostListItem[],
  routes: RouteSettings
): SliderSlide[] {
  if (!config.enabled) return [];
  const manual = (config.slides || []).filter((s) => s.image?.trim());
  if (manual.length > 0) {
    return manual.map((s) => ({
      image: s.image.trim(),
      link: s.link?.trim() || "/",
      alt: s.alt?.trim() || "",
    }));
  }
  if (config.source === "posts") {
    return posts
      .map((p) => ({ p, thumb: resolvePostListThumb(p) }))
      .filter((x) => x.thumb)
      .slice(0, 6)
      .map(({ p, thumb }) => ({
        image: thumb,
        link: buildPostUrl(routes, p),
        alt: p.title,
      }));
  }
  return [];
}

/** xiaoil.cn 首页顶部幻灯片（fluid-widget + swiper） */
export function renderZibllFluidSlider(
  slides: SliderSlide[],
  config: Pick<ZibllHomeSliderConfig, "autoplay" | "interval">,
  theme: ZibllThemeConfig = ZIBLL_THEME_DEFAULTS
): string {
  if (slides.length === 0) return "";
  const autoplay = config.autoplay ? "1" : "0";
  const interval = config.interval || 4000;
  const loop = slides.length > 1 ? "true" : "false";
  const items = slides
    .map((s) => {
      const alt = escapeHtml(s.alt);
      const inner = `<span>${zibLazyImg(s.image, theme.lazy_thumb_lg, s.alt, "radius8", false)}</span>`;
      return s.link
        ? `<div class="swiper-slide"><a href="${escapeHtml(s.link)}">${inner}</a></div>`
        : `<div class="swiper-slide">${inner}</div>`;
    })
    .join("");
  return `<div class="container fluid-widget"><div class="mb20"><div class="relative zib-slider"><div class="new-swiper slide-widget swiper-container" data-direction="horizontal" data-effect="slide" data-loop="${loop}" data-autoplay="${autoplay}" data-interval="${interval}" data-spaceBetween="15" style="--m-height:240px;--pc-height:400px;"><div class="swiper-wrapper">${items}</div></div></div></div></div>`;
}

/** @deprecated 使用 renderZibllFluidSlider */
export function renderZibllSlideBanner(posts: PostListItem[], routes: RouteSettings): string {
  const slides = resolveHomeSliderSlides(
    { enabled: true, autoplay: true, interval: 4000, source: "posts", slides: [] },
    posts,
    routes
  );
  return renderZibllFluidSlider(slides, { autoplay: true, interval: 4000 });
}

export function renderZibllHomeTab(title = "最新发布"): string {
  return `<div class="index-tab affix-header-sm relative home-tab-nav-box mb10">
  <ul style="width:100%;" class="scroll-x no-scrollbar">
    <li class="active"><a href="/">${escapeHtml(title)}</a></li>
  </ul>
</div>`;
}

export function renderZibllSortBar(): string {
  return `<div class="ajax-option ajax-replace" win-ajax-replace="filter"><div class="flex ac"><div class="option-dropdown splitters-this-r dropdown flex0">排序</div><ul class="list-inline scroll-x mini-scrollbar option-items"><a rel="nofollow" ajax-replace="true" class="ajax-next focus-color" href="/">更新</a><a rel="nofollow" ajax-replace="true" class="ajax-next" href="/?orderby=views">浏览</a><a rel="nofollow" ajax-replace="true" class="ajax-next" href="/?orderby=like">点赞</a><a rel="nofollow" ajax-replace="true" class="ajax-next" href="/?orderby=comment">评论</a></ul></div></div><div></div>`;
}

function renderItemTags(item: PostListItem, routes: RouteSettings): string {
  const catHtml = item.categories
    .slice(0, 3)
    .map(
      (c, i) =>
        `<a class="but ${CAT_COLORS[i % CAT_COLORS.length]}" title="查看更多分类文章" href="${escapeHtml(buildCategoryUrl(routes, c))}"><i class="fa fa-folder-open-o" aria-hidden="true"></i>${escapeHtml(c.name)}</a>`
    )
    .join("");
  const tagHtml = item.tags
    .slice(0, 3)
    .map(
      (t) =>
        `<a href="${escapeHtml(buildTagUrl(routes, t))}" title="查看此标签更多文章" class="but"># ${escapeHtml(t.name)}</a>`
    )
    .join("");
  const badge = catHtml + tagHtml;
  return badge ? `<div class="item-tags scroll-x no-scrollbar mb6">${badge}</div>` : "";
}

function renderPostMeta(
  item: PostListItem,
  routes: RouteSettings,
  authorName: string,
  theme: ZibllThemeConfig = ZIBLL_THEME_DEFAULTS
): string {
  const url = buildPostUrl(routes, item);
  const time = item.published_at || item.created_at;
  const timeAgo = formatRelativeTime(time);

  return `<div class="item-meta muted-2-color flex jsb ac"><item class="meta-author flex ac"><span class="avatar-mini"><img class="avatar" src="${escapeHtml(theme.lazy_avatar)}" alt=""></span><span class="hide-sm ml6">${escapeHtml(authorName)}</span><span title="${escapeHtml(time || "")}" class="icon-circle">${escapeHtml(timeAgo)}</span></item><div class="meta-right"><item class="meta-comm"><a rel="nofollow" title="去评论" href="${escapeHtml(url)}#comments">${zibSvg("comment")}${item.comments_count}</a></item><item class="meta-view">${zibSvg("view")}${item.view_count}</item><item class="meta-like">${zibSvg("like")}${item.like_count ?? 0}</item></div></div>`;
}

/** 子比 list 模式文章卡片 — 与 zib_posts_mian_list_list 结构一致 */
export function renderZibllPostItem(
  item: PostListItem,
  routes: RouteSettings,
  authorName: string,
  theme: ZibllThemeConfig = ZIBLL_THEME_DEFAULTS
): string {
  const url = buildPostUrl(routes, item);
  const excerptText = excerptPlain(item, 160);
  const excerptHtml = excerptText
    ? `<div class="item-excerpt muted-color text-ellipsis mb6">${escapeHtml(excerptText)}</div>`
    : "";
  const sticky = item.is_sticky ? '<badge class="img-badge left jb-red">置顶</badge>' : "";
  const thumbUrl = resolvePostListThumb(item);
  const hasRealThumb = Boolean(thumbUrl);
  const thumbInner = hasRealThumb
    ? `<a href="${escapeHtml(url)}">${zibLazyImg(thumbUrl, theme.lazy_thumb, item.title, "fit-cover radius8")}</a>`
    : `<a href="${escapeHtml(url)}"><img src="${escapeHtml(theme.lazy_thumb)}" alt="${escapeHtml(item.title)}" class="fit-cover radius8"></a>`;
  const graphic = `<div class="post-graphic"><div class="item-thumbnail">${thumbInner}${sticky}</div></div>`;
  const title = `<h2 class="item-heading"><a href="${escapeHtml(url)}">${escapeHtml(item.title)}</a></h2>`;
  const tagsHtml = renderItemTags(item, routes);
  const meta = renderPostMeta(item, routes, authorName, theme);

  return `<posts class="posts-item list ajax-item flex">
  ${graphic}
  <div class="item-body flex xx flex1 jsb">
    ${title}
    ${excerptHtml}
    <div>
      ${tagsHtml}
      ${meta}
    </div>
  </div>
</posts>`;
}

export function renderZibllPostsList(
  items: PostListItem[],
  routes: RouteSettings,
  authorName: string,
  theme: ZibllThemeConfig = ZIBLL_THEME_DEFAULTS
): string {
  if (items.length === 0) {
    return '<div class="text-center muted-3-color em09" style="padding:3rem 0">暂无内容</div>';
  }
  return items.map((p) => renderZibllPostItem(p, routes, authorName, theme)).join("\n");
}

export function renderZibllPagination(page: number, totalPages: number, baseUrl: string): string {
  if (totalPages <= 1) return "";
  const parts: string[] = ['<div class="pagenav ajax-pag">'];
  if (page > 1) {
    parts.push(
      `<a class="prev page-numbers" href="${baseUrl}${baseUrl.includes("?") ? "&" : "?"}page=${page - 1}"><i class="fa fa-angle-left em12"></i><span class="hide-sm ml6">上一页</span></a>`
    );
  }
  parts.push(`<span aria-current="page" class="page-numbers current">${page}</span>`);
  if (page < totalPages) {
    parts.push(
      `<a class="next page-numbers" href="${baseUrl}${baseUrl.includes("?") ? "&" : "?"}page=${page + 1}"><span class="hide-sm mr6">下一页</span><i class="fa fa-angle-right em12"></i></a>`
    );
  }
  parts.push("</div>");
  return parts.join("");
}

export function renderZibllSidebarUser(
  currentUser: PublicUser | null,
  allowRegister: boolean,
  theme: ZibllThemeConfig = ZIBLL_THEME_DEFAULTS
): string {
  const cover = theme.user_card_cover || ZIBLL_THEME_DEFAULTS.user_card_cover;
  const coverLink = theme.user_card_cover_link || "";
  const coverBlock = renderUserCover(cover, theme.lazy_thumb_lg, coverLink);
  const avatar = theme.lazy_avatar;

  if (currentUser) {
    const name = currentUser.display_name || currentUser.username;
    const avatarSrc = resolveAvatarUrl({
      avatarUrl: currentUser.avatar_url,
      email: currentUser.email || currentUser.username,
      fallback: avatar,
      size: 120,
    });
    const adminBtn = isAdminRole(currentUser.role)
      ? `<p><a href="/admin/" class="but jb-blue padding-lg">进入后台</a></p>`
      : "";
    return `<div class="user-card zib-widget widget mb20">
  ${coverBlock}
  <div class="card-content mt10">
    <div class="user-content">
      <div class="user-avatar">${renderAvatarImgHtml(avatarSrc, name, "avatar-img avatar-lg")}</div>
      <div class="user-info mt10">
        <div class="text-center box-body em12"><p class="muted-color">Hi，${escapeHtml(name)}</p>${adminBtn}</div>
      </div>
    </div>
  </div>
</div>`;
  }

  return `<div class="mb20"><div class="user-card zib-widget widget">${coverBlock}
  <div class="card-content mt10">
    <div class="user-content">
      <div class="user-avatar"><span class="avatar-img avatar-lg"><img alt="默认头像" class="fit-cover avatar" src="${escapeHtml(avatar)}"></span></div>
      <div class="user-info mt10">
        <div class="text-center ">
          <p class="muted-color box-body em12">HI！请登录</p>
          <p>
            <a href="javascript:;" class="signin-loader but jb-blue padding-lg"><i class="fa fa-fw fa-sign-in" aria-hidden="true"></i>登录</a>
            ${allowRegister ? `<a href="javascript:;" class="signup-loader ml10 but jb-yellow padding-lg">${zibSvg("signup")}注册</a>` : ""}
          </p>
        </div>
      </div>
    </div>
  </div>
</div></div>`;
}

export function renderZibllWidgetSearch(routes: RouteSettings): string {
  return `<div class="theme-box mb20">
  <div class="box-body notop"><div class="title-theme">搜索</div></div>
  <div class="zib-widget padding-10">
    ${renderZibllSearchForm(routes, "", { placeholder: "搜索文章..." })}
  </div>
</div>`;
}

export function renderZibllWidgetTitle(title: string): string {
  return `<div class="theme-box mb20">
  <div class="box-body notop"><div class="title-theme">${escapeHtml(title)}</div></div>
  <div class="zib-widget padding-10">`;
}

export function renderZibllWidgetClose(): string {
  return `</div></div>`;
}

const TAG_CLOUD_COLORS = [
  "c-purple-2",
  "c-red-2",
  "c-blue",
  "c-yellow",
  "c-green",
  "c-purple",
  "c-red",
  "",
  "c-blue-2",
  "c-yellow-2",
  "c-green-2",
];

export function renderZibllTagCloud(
  tags: Array<{ name: string; slug: string }>,
  routes: RouteSettings
): string {
  if (tags.length === 0) return "";
  const links = tags
    .map((t, i) => {
      const color = TAG_CLOUD_COLORS[i % TAG_CLOUD_COLORS.length];
      const cls = color ? `text-ellipsis but ${color}` : "text-ellipsis but";
      return `<a href="${escapeHtml(buildTagUrl(routes, t))}" class="${cls}">${escapeHtml(t.name)}</a>`;
    })
    .join("");
  return `<div class="theme-box"><div class="box-body notop"><div class="title-theme">标签云</div></div><div class="zib-widget widget-tag-cloud author-tag">${links}</div></div>`;
}

const HOT_BADGES = ["hot em12", "hot jb-red", "hot jb-yellow", "hot b-gray"];

export function renderZibllHotPosts(
  posts: Post[],
  routes: RouteSettings,
  theme: ZibllThemeConfig = ZIBLL_THEME_DEFAULTS
): string {
  if (posts.length === 0) return "";
  const items = posts.map((p, i) => {
    const url = buildPostUrl(routes, p);
    const title = escapeHtml(p.title);
    const thumbUrl = resolvePostListThumb(p);
    const views = `${p.view_count}人已阅读`;
    const time = formatRelativeTime(p.published_at || p.created_at);
    const badgeCls = HOT_BADGES[Math.min(i, HOT_BADGES.length - 1)];
    const top = i + 1;
    const thumbHtml = thumbUrl
      ? zibLazyImg(thumbUrl, theme.lazy_thumb, p.title, "fit-cover radius8")
      : `<img src="${escapeHtml(theme.lazy_thumb)}" alt="${title}" class="fit-cover radius8">`;

    if (i === 0) {
      return `<div class="relative"><a target="_blank" href="${escapeHtml(url)}"><div class="graphic hover-zoom-img" style="padding-bottom: 60%!important;">${thumbHtml}<div class="absolute linear-mask"></div><div class="abs-center left-bottom box-body"><div class="mb6"><span class="badg b-theme badg-sm">${views}</span></div>${title}</div></div></a><badge class="img-badge left ${badgeCls}"><i>TOP${top}</i></badge></div>`;
    }

    return `<div class="flex mt15 relative hover-zoom-img"><a target="_blank" href="${escapeHtml(url)}"><div class="graphic">${thumbHtml}</div></a><div class="term-title ml10 flex xx flex1 jsb"><div class="text-ellipsis-2"><a target="_blank" href="${escapeHtml(url)}">${title}</a></div><div class="px12 muted-3-color text-ellipsis flex jsb"><span><i class="fa fa-clock-o mr3" aria-hidden="true"></i>${escapeHtml(time)}</span><span>${views}</span></div></div><badge class="img-badge left ${badgeCls}"><i>TOP${top}</i></badge></div>`;
  });
  return `<div><div class="zib-widget hot-posts">${items.join("")}</div></div>`;
}

export function renderZibllArticleTags(
  categories: Category[],
  tags: Tag[],
  routes: RouteSettings
): string {
  const catHtml = categories
    .map(
      (c) =>
        `<a class="but ml6 radius c-blue" title="查看更多分类文章" href="${escapeHtml(buildCategoryUrl(routes, c))}"><i class="fa fa-folder-open-o" aria-hidden="true"></i>${escapeHtml(c.name)}</a>`
    )
    .join("<br>");
  const tagHtml = tags
    .map(
      (t) =>
        `<a href="${escapeHtml(buildTagUrl(routes, t))}" title="查看此标签更多文章" class="but ml6 radius"># ${escapeHtml(t.name)}</a>`
    )
    .join("");
  const inner = [catHtml, tagHtml].filter(Boolean).join(catHtml && tagHtml ? "<br>" : "");
  return inner ? `<div class="theme-box article-tags">${inner}</div>` : "";
}

export function renderZibllPostNav(
  prev: { title: string; url: string } | null,
  next: { title: string; url: string } | null
): string {
  const prevTitle = prev ? escapeHtml(prev.title) : "无更多文章";
  const prevLink = prev ? escapeHtml(prev.url) : "javascript:;";
  const nextTitle = next ? escapeHtml(next.title) : "无更多文章";
  const nextLink = next ? escapeHtml(next.url) : "javascript:;";
  return `<div class="theme-box" style="height:99px">
<nav class="article-nav">
<div class="main-bg box-body radius8 main-shadow">
<a href="${prevLink}">
<p class="muted-2-color"><i class="fa fa-angle-left em12"></i><i class="fa fa-angle-left em12 mr6"></i>上一篇</p>
<div class="text-ellipsis-2">${prevTitle}</div>
</a>
</div>
<div class="main-bg box-body radius8 main-shadow">
<a href="${nextLink}">
<p class="muted-2-color">下一篇<i class="fa fa-angle-right em12 ml6"></i><i class="fa fa-angle-right em12"></i></p>
<div class="text-ellipsis-2">${nextTitle}</div>
</a>
</div>
</nav>
</div>`;
}

function renderZibllPostLikeBtn(postId: number, likeCount: number): string {
  return `<a href="javascript:;" data-blog-like data-pid="${postId}" class="action action-like">${zibSvg("like")}<text>点赞</text><count>${likeCount}</count></a>`;
}

function renderZibllPostFavoriteBtn(postId: number): string {
  return `<a href="javascript:;" data-blog-favorite data-pid="${postId}" class="action action-favorite">${zibSvg("favorite")}<text>收藏</text><count></count></a>`;
}

function renderZibllPostShareBtn(shareUrl: string, title: string, excerpt: string, cover = ""): string {
  const enc = (v: string) => encodeURIComponent(v);
  const url = enc(shareUrl);
  const shareTitle = enc(title);
  const shareDesc = enc(excerpt.slice(0, 160));
  const sharePic = enc(cover);
  const btns = [
    {
      key: "qzone",
      href: `https://sns.qzone.qq.com/cgi-bin/qzshare/cgi_qzshare_onekey?url=${url}&title=${shareTitle}&pics=${sharePic}&summary=${shareDesc}`,
      icon: "qzone-color",
      text: "QQ空间",
    },
    {
      key: "weibo",
      href: `https://service.weibo.com/share/share.php?url=${url}&title=${shareTitle}&pic=${sharePic}&searchPic=false`,
      icon: "weibo-color",
      text: "微博",
    },
    {
      key: "qq",
      href: `https://connect.qq.com/widget/shareqq/index.html?url=${url}&title=${shareTitle}&pics=${sharePic}&desc=${shareDesc}`,
      icon: "qq-color",
      text: "QQ好友",
    },
  ]
    .map(
      (b) =>
        `<a rel="nofollow" class="share-btn ${b.key}" target="_blank" title="${escapeHtml(b.text)}" href="${b.href}"><icon>${zibSvg(b.icon)}</icon><text>${escapeHtml(b.text)}</text></a>`
    )
    .join("");
  const copyBtn = `<a rel="nofollow" class="share-btn copy" href="javascript:;" data-share-copy="${escapeAttr(shareUrl)}" title="复制链接"><icon>${zibSvg("copy-color")}</icon><text>复制链接</text></a>`;
  return `<span class="hover-show dropup action action-share">${zibSvg("share")}<text>分享</text><div class="zib-widget hover-show-con share-button dropdown-menu"><div>${btns}${copyBtn}</div></div></span>`;
}

function renderZibllPostActionsFooter(postId: number, likeCount: number, shareUrl: string, title: string, excerpt: string, cover = ""): string {
  return `<div class="text-center muted-3-color box-body em09">喜欢就支持一下吧</div>
<div class="text-center post-actions">
${renderZibllPostLikeBtn(postId, likeCount)}
${renderZibllPostShareBtn(shareUrl, title, excerpt, cover)}
${renderZibllPostFavoriteBtn(postId)}
</div>`;
}

function renderZibllPostActionsScript(): string {
  return `<script>
(function(){
  var LIKED_KEY='blog_liked_posts';
  var FAV_KEY='blog_favorite_posts';
  var liked=JSON.parse(localStorage.getItem(LIKED_KEY)||'[]');
  var favs=JSON.parse(localStorage.getItem(FAV_KEY)||'[]');

  function toast(msg,type){
    if(typeof notyf==='function')notyf(msg,type||'');
  }
  function saveLiked(){localStorage.setItem(LIKED_KEY,JSON.stringify(liked));}
  function saveFavs(){localStorage.setItem(FAV_KEY,JSON.stringify(favs));}

  function syncLikeState(btn){
    var id=parseInt(btn.getAttribute('data-pid')||'0',10);
    if(!id)return;
    if(liked.indexOf(id)>=0)btn.classList.add('actived');
  }
  function syncFavState(btn){
    var id=parseInt(btn.getAttribute('data-pid')||'0',10);
    if(!id)return;
    if(favs.indexOf(id)>=0)btn.classList.add('actived');
  }

  document.querySelectorAll('[data-blog-like]').forEach(syncLikeState);
  document.querySelectorAll('[data-blog-favorite]').forEach(syncFavState);

  document.addEventListener('click',function(ev){
    var likeBtn=ev.target.closest('[data-blog-like]');
    if(likeBtn){
      ev.preventDefault();
      var id=parseInt(likeBtn.getAttribute('data-pid')||'0',10);
      if(!id||liked.indexOf(id)>=0){toast('已赞过此文章了！','warning');return;}
      likeBtn.classList.add('action-animation');
      fetch('/api/posts/'+id+'/like',{method:'POST',credentials:'same-origin'})
        .then(function(r){return r.json();})
        .then(function(data){
          if(!data||!data.ok){toast('点赞失败，请稍后再试','danger');return;}
          liked.push(id);
          saveLiked();
          likeBtn.classList.add('actived');
          var countEl=likeBtn.querySelector('count');
          if(countEl)countEl.textContent=String(data.like_count||0);
          document.querySelectorAll('.meta-like').forEach(function(el){
            var svg=el.querySelector('svg');
            el.textContent='';
            if(svg)el.appendChild(svg);
            el.appendChild(document.createTextNode(String(data.like_count||0)));
          });
          toast('已赞！感谢您的支持');
        })
        .catch(function(){toast('点赞失败，请稍后再试','danger');});
      return;
    }

    var favBtn=ev.target.closest('[data-blog-favorite]');
    if(favBtn){
      ev.preventDefault();
      var fid=parseInt(favBtn.getAttribute('data-pid')||'0',10);
      if(!fid)return;
      var idx=favs.indexOf(fid);
      if(idx>=0){
        favs.splice(idx,1);
        favBtn.classList.remove('actived');
        toast('已取消收藏','warning');
      }else{
        favs.push(fid);
        favBtn.classList.add('actived');
        toast('收藏成功');
      }
      saveFavs();
      return;
    }

    var copyBtn=ev.target.closest('[data-share-copy]');
    if(copyBtn){
      ev.preventDefault();
      var link=copyBtn.getAttribute('data-share-copy')||window.location.href;
      if(navigator.clipboard&&navigator.clipboard.writeText){
        navigator.clipboard.writeText(link).then(function(){toast('链接已复制');}).catch(fallbackCopy);
      }else fallbackCopy();
      function fallbackCopy(){
        var ta=document.createElement('textarea');
        ta.value=link;
        ta.style.position='fixed';
        ta.style.left='-9999px';
        document.body.appendChild(ta);
        ta.select();
        try{document.execCommand('copy');toast('链接已复制');}catch(e){toast('复制失败，请手动复制','danger');}
        document.body.removeChild(ta);
      }
      return;
    }

    var shareWrap=ev.target.closest('.action-share');
    if(shareWrap&&window.innerWidth<=768&&!ev.target.closest('.share-button')){
      ev.preventDefault();
      ev.stopPropagation();
      shareWrap.classList.toggle('open');
    }
  },true);
})();
</script>`;
}

export function renderZibllPostArticle(opts: {
  post: Post;
  postUrl: string;
  absolutePostUrl?: string;
  tags: Tag[];
  categories: Category[];
  routes: RouteSettings;
  authorName: string;
  contentHtml: string;
  commentsHtml: string;
  prevNextHtml?: string;
  theme?: ZibllThemeConfig;
}): string {
  const { post, postUrl, tags, categories, routes, authorName, contentHtml, commentsHtml, prevNextHtml = "" } = opts;
  const theme = opts.theme ?? ZIBLL_THEME_DEFAULTS;
  const time = post.published_at || post.created_at;
  const timeAgo = formatRelativeTime(time);
  const fullDate = formatDate(time);
  const title = escapeHtml(post.title);
  const likeCount = post.like_count ?? 0;
  const shareUrl = opts.absolutePostUrl || postUrl;
  const shareExcerpt = post.excerpt || post.seo_description || "";

  const cover = post.cover_image
    ? `<div class="single-cover-con mb10">${zibLazyImg(post.cover_image, theme.lazy_thumb_lg, post.title, "fit-cover radius8 lazyload")}</div>`
    : "";

  const metas = `<div class="post-metas"><item class="meta-comm"><a rel="nofollow" data-toggle="tooltip" title="去评论" href="javascript:(scrollTopTo('#comments'));">${zibSvg("comment")}${post.comments_count}</a></item><item class="meta-view">${zibSvg("view")}${post.view_count}</item><item class="meta-like">${zibSvg("like")}${likeCount}</item></div>`;

  const header = `<div class="article-header theme-box clearfix relative">
  <h1 class="article-title"><a href="${escapeHtml(postUrl)}">${title}</a></h1>
  <div class="article-avatar">
    <div class="user-info flex ac article-avatar">
      <a href="#"><span class="avatar-img"><img alt="${escapeHtml(authorName)}" class="avatar lazyload" src="${escapeHtml(theme.lazy_avatar)}"></span></a>
      <div class="user-right flex flex1 ac jsb ml10">
        <div class="flex1">
          <name class="flex ac flex1"><a class="display-name text-ellipsis" href="#">${escapeHtml(authorName)}</a></name>
          <div class="px12-sm muted-2-color text-ellipsis"><span data-toggle="tooltip" title="${escapeHtml(fullDate)}">${escapeHtml(timeAgo)}发布</span></div>
        </div>
      </div>
    </div>
    <div class="relative"><i class="line-form-line"></i><div class="flex ac single-metabox abs-right">${metas}</div></div>
  </div>
</div>`;

  const tagsBlock = renderZibllArticleTags(categories, tags, routes);
  const actionsFooter = renderZibllPostActionsFooter(
    post.id,
    likeCount,
    shareUrl,
    post.title,
    shareExcerpt,
    post.cover_image || ""
  );

  return `<article class="article main-bg theme-box box-body radius8 main-shadow">
${cover}
${header}
<div class="article-content">
  <div data-nav="posts" class="theme-box wp-posts-content">
    ${contentHtml}
    <div class="posts-copyright muted-3-color em09">文章版权归作者所有，未经允许请勿转载。</div>
  </div>
  <div class="text-center theme-box muted-3-color box-body separator em09">THE END</div>
  ${tagsBlock}
  ${actionsFooter}
  ${prevNextHtml}
</div>
</article>
${commentsHtml}
${renderZibllPostActionsScript()}`;
}

type CommentTreeNode = Comment & { replies?: CommentTreeNode[] };

function renderZibllCommentAvatar(c: Comment, defaultAvatar = AVATAR_DEFAULT): string {
  const src = resolveAvatarUrl({
    avatarUrl: c.author_avatar_url,
    email: c.email || c.author,
    fallback: defaultAvatar,
    size: 120,
  });
  return `<span class="avatar-img comt-avatar"><img class="avatar lazyload fit-cover" src="${escapeHtml(src)}" alt="${escapeHtml(c.author)}"></span>`;
}

function escapeAttr(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function renderZibllUserAuthBadge(className = "ml3"): string {
  return `<icon class="user-auth-icon ${className}" title="官方认证">${zibSvg("user-auth", "0 0 1024 1024", "icon")}</icon>`;
}

function renderZibllUserLevelBadge(level = 1, className = "ml3"): string {
  const label = `LV.${level}`;
  return `<span class="badg jb-yellow badg-sm flex0 ${className}" title="${label}">${label}</span>`;
}

function renderZibllCommentUserName(
  c: Comment,
  postAuthorName: string,
  postAuthorUserId: number | null
): string {
  const name = escapeHtml(c.author);
  const isAuthor =
    (postAuthorUserId != null && c.author_id === postAuthorUserId) ||
    c.author === postAuthorName;
  let badges = "";
  if (c.is_topping) {
    badges += `<badge class="badge-topping jb-blue mr6 flex0" title="置顶评论">${zibSvg("topping", "0 0 1024 1024", "icon")}</badge>`;
  }
  if (c.author_id) {
    badges += renderZibllUserAuthBadge();
    badges += renderZibllUserLevelBadge(1);
  }
  const nameHtml = c.author_id
    ? `<a class="text-ellipsis font-bold" href="javascript:;">${name}</a>`
    : `<b class="mr6">${name}</b>`;
  if (isAuthor) {
    badges += `<span class="badg c-green badg-sm flex0 ml3">作者</span>`;
  }
  return `<name class="flex ac flex1">${badges}${nameHtml}</name>`;
}

function renderZibllCommentHotBadge(isHot: boolean): string {
  if (!isHot) return "";
  return `<span class="img-badge top badge-status comment-hot"><img class="img-icon" src="/themes/zibll/img/hot-comment.svg" alt="神评"></span>`;
}

function renderZibllCommentLike(c: Comment): string {
  const count = c.like_count ?? 0;
  return `<a class="action action-comment-like muted-2-color flex0 ml10" href="javascript:;" title="点赞" data-comment-id="${c.id}">${zibSvg("like", "0 0 1024 1024", "icon mr3")}<text></text><count>${count}</count></a>`;
}

function renderZibllCommentAdminMenu(c: Comment, isAdmin: boolean): string {
  if (!isAdmin) return "";
  const toppingText = c.is_topping ? "取消置顶" : "设置置顶";
  const hotText = c.is_hot ? "取消神评" : "设为神评";
  const toppingLi = c.parent_id
    ? ""
    : `<li><a class="comment-topping-btn" href="javascript:;" data-comment-id="${c.id}" data-topping="${c.is_topping ? 1 : 0}">${zibSvg("topping", "0 0 1024 1024", "mr10 icon fa-fw")}${toppingText}</a></li>`;
  return `<span class="dropdown drop-fixed-sm padding-6 comment-admin-menu">
<a href="javascript:;" class="muted-color padding-6" data-toggle="dropdown">${zibSvg("menu_2", "0 0 1024 1024", "icon")}</a>
<ul class="dropdown-menu">
${toppingLi}
<li><a class="comment-hot-btn" href="javascript:;" data-comment-id="${c.id}" data-hot="${c.is_hot ? 1 : 0}">${zibSvg("like", "0 0 1024 1024", "mr10 icon fa-fw")}${hotText}</a></li>
<li><a class="comment-delete-btn c-red" href="javascript:;" data-comment-id="${c.id}"><i class="fa fa-trash-o mr10 fa-fw" aria-hidden="true"></i>删除</a></li>
</ul>
</span>`;
}

function renderZibllCommentHeader(
  c: Comment,
  postAuthorName: string,
  postAuthorUserId: number | null
): string {
  const hotBadge = renderZibllCommentHotBadge(!!c.is_hot);
  return `<div class="comment-header mb10">${hotBadge}<div class="author-box flex ac">
${renderZibllCommentAvatar(c)}
${renderZibllCommentUserName(c, postAuthorName, postAuthorUserId)}
${renderZibllCommentLike(c)}
</div></div>`;
}

function renderZibllCommentFooter(
  c: Comment,
  allowReply: boolean,
  isAdmin: boolean,
  parentAuthor?: string
): string {
  const timeTitle = escapeHtml(formatDate(c.created_at));
  const timeAgo = escapeHtml(formatRelativeTime(c.created_at));
  let replyHtml = "";
  if (allowReply) {
    replyHtml = `<span class="reply-link"><a rel="nofollow" class="comment-reply-link" href="#respond" data-commentid="${c.id}" data-author="${escapeHtml(c.author)}" data-replyto="回复给 ${escapeHtml(c.author)}">回复</a></span>`;
  }
  const parentHtml = parentAuthor
    ? `<span>@<a rel="nofollow" class="url" href="javascript:;" data-scroll-comment="comment-${c.parent_id}">${escapeHtml(parentAuthor)}</a></span>`
    : "";
  const adminMenu = renderZibllCommentAdminMenu(c, isAdmin);
  return `<div class="comt-meta muted-2-color"><span class="comt-author" title="${timeTitle}">${timeAgo}</span>${parentHtml}${replyHtml}${adminMenu}</div>`;
}

function renderZibllCommentItem(
  c: CommentTreeNode,
  depth: number,
  opts: {
    postAuthorName: string;
    postAuthorUserId: number | null;
    allowReply: boolean;
    isAdmin: boolean;
    authorById: Map<number, string>;
  }
): string {
  const hasReplies = (c.replies?.length ?? 0) > 0;
  const depthClass = depth > 1 ? ` depth-${depth}` : "";
  const parentClass = hasReplies ? " parent" : "";
  const authorAttr = escapeAttr(c.author);
  const likeCount = c.like_count ?? 0;
  const parentAuthor =
    c.parent_id && opts.authorById.has(c.parent_id) ? opts.authorById.get(c.parent_id) : undefined;
  let html = `<li class="comment${depthClass}${parentClass}" id="comment-${c.id}" data-comment-author="${authorAttr}" data-comment-time="${escapeAttr(c.created_at)}" data-like-count="${likeCount}" data-is-hot="${c.is_hot ? 1 : 0}" data-is-topping="${c.is_topping ? 1 : 0}">`;
  html += `<ul class="list-inline"><li class="comt-main" id="div-comment-${c.id}">`;
  html += renderZibllCommentHeader(c, opts.postAuthorName, opts.postAuthorUserId);
  html += `<div class="comment-footer">`;
  html += `<div class="mb10 comment-content" id="comment-content-${c.id}">${escapeHtml(c.content)}</div>`;
  html += renderZibllCommentFooter(c, opts.allowReply, opts.isAdmin, parentAuthor);
  html += `</div></li></ul>`;
  if (hasReplies) {
    html += `<ul class="children">${(c.replies ?? []).map((r) => renderZibllCommentItem(r, depth + 1, opts)).join("")}</ul>`;
  }
  html += `</li>`;
  return html;
}

const QUICK_REPLIES = [
  "路过一下，我只是来打酱油的！",
  "说得太对了，点赞！",
  "感谢分享，学到了。",
  "前排围观~",
  "有收获，已收藏！",
];

const COMMENT_EMOJIS = ["😀", "😂", "😊", "😍", "🤔", "👍", "👏", "🎉", "❤️", "🔥", "💯", "🙏", "😎", "🤝", "✨", "💡"];

function renderZibllCommentSmilieExpand(): string {
  const items = COMMENT_EMOJIS.map(
    (e) => `<a class="emoji-item" href="javascript:;" data-emoji="${e}" title="${e}">${e}</a>`
  ).join("");
  return `<span class="dropup relative smilie drop-fixed-sm">
<a class="but btn-input-expand input-smilie mr6" href="javascript:;"><i class="fa fa-fw fa-smile-o"></i><span class="hide-sm">表情</span></a>
<div class="dropdown-menu box-body"><div class="dropdown-emoji scroll-y mini-scrollbar">${items}</div></div>
</span>`;
}

function renderZibllCommentQuickExpand(): string {
  const items = QUICK_REPLIES.map((t) => `<div class="quick-reply-item">${escapeHtml(t)}</div>`).join("");
  return `<span class="dropup relative quick drop-fixed-sm">
<a class="but btn-input-expand input-quick mr6" href="javascript:;">${zibSvg("quick-reply")}<span class="hide-sm">快捷回复</span></a>
<div class="dropdown-menu box-body"><div class="relative dropdown-quick-often"><div class="quick-often-box scroll-y mini-scrollbar">${items}</div></div></div>
</span>`;
}

function renderZibllCommentToolbar(currentUser: PublicUser | null, requireEmail: boolean): string {
  const guestFields = currentUser ? "" : renderZibllGuestUserInfo(requireEmail);
  return `${guestFields}${renderZibllCommentSmilieExpand()}${renderZibllCommentQuickExpand()}`;
}

function renderZibllCommentInteractionsScript(isAdmin = false): string {
  return `<script>
(function(){
  var form=document.getElementById('commentform');
  var IS_ADMIN=${isAdmin ? "true" : "false"};
  var LIKED_KEY='blog_liked_comments';
  var liked=JSON.parse(localStorage.getItem(LIKED_KEY)||'[]');

  function saveLiked(){
    localStorage.setItem(LIKED_KEY,JSON.stringify(liked));
  }

  document.querySelectorAll('[data-scroll-comment]').forEach(function(a){
    a.addEventListener('click',function(e){
      e.preventDefault();
      var id=a.getAttribute('data-scroll-comment');
      var el=id&&document.getElementById(id);
      if(el)el.scrollIntoView({behavior:'smooth',block:'center'});
    });
  });

  document.querySelectorAll('.action-comment-like').forEach(function(btn){
    var id=parseInt(btn.getAttribute('data-comment-id')||'0',10);
    if(!id)return;
    if(liked.indexOf(id)>=0)btn.classList.add('actived');
    btn.addEventListener('click',function(e){
      e.preventDefault();
      if(liked.indexOf(id)>=0)return;
      fetch('/api/comments/'+id+'/like',{
        method:'POST',
        credentials:'same-origin',
        headers:{'Accept':'application/json','X-Requested-With':'XMLHttpRequest'}
      })
        .then(function(res){return res.json().then(function(data){if(!res.ok)throw new Error(data.error||'点赞失败');return data;});})
        .then(function(data){
          liked.push(id);
          saveLiked();
          btn.classList.add('actived');
          var countEl=btn.querySelector('count');
          if(countEl)countEl.textContent=String(data.like_count||0);
          var li=document.getElementById('comment-'+id);
          if(li)li.setAttribute('data-like-count',String(data.like_count||0));
        })
        .catch(function(err){alert(err.message||'点赞失败');});
    });
  });

  if(IS_ADMIN){
    document.addEventListener('click',function(e){
      var topping=e.target.closest('.comment-topping-btn');
      if(topping){
        e.preventDefault();
        var tid=parseInt(topping.getAttribute('data-comment-id')||'0',10);
        if(!tid)return;
        fetch('/api/admin/comments/'+tid+'/topping',{method:'POST',credentials:'same-origin'})
          .then(function(res){return res.json().then(function(data){if(!res.ok)throw new Error(data.error||'操作失败');return data;});})
          .then(function(){location.reload();})
          .catch(function(err){alert(err.message||'操作失败');});
        return;
      }
      var hot=e.target.closest('.comment-hot-btn');
      if(hot){
        e.preventDefault();
        var hid=parseInt(hot.getAttribute('data-comment-id')||'0',10);
        if(!hid)return;
        fetch('/api/admin/comments/'+hid+'/hot',{method:'POST',credentials:'same-origin'})
          .then(function(res){return res.json().then(function(data){if(!res.ok)throw new Error(data.error||'操作失败');return data;});})
          .then(function(){location.reload();})
          .catch(function(err){alert(err.message||'操作失败');});
        return;
      }
      var del=e.target.closest('.comment-delete-btn');
      if(del){
        e.preventDefault();
        var did=parseInt(del.getAttribute('data-comment-id')||'0',10);
        if(!did||!confirm('确定删除这条评论？'))return;
        fetch('/api/admin/comments/'+did,{method:'DELETE',credentials:'same-origin'})
          .then(function(res){return res.json().then(function(data){if(!res.ok)throw new Error(data.error||'删除失败');return data;});})
          .then(function(){location.reload();})
          .catch(function(err){alert(err.message||'删除失败');});
      }
    });
  }

  var authorBtn=document.querySelector('.btn-only-author');
  if(authorBtn){
    var filtering=false;
    authorBtn.addEventListener('click',function(e){
      e.preventDefault();
      e.stopPropagation();
      filtering=!filtering;
      var name=authorBtn.getAttribute('data-author-filter')||'';
      authorBtn.textContent=filtering?'查看全部':'只看作者';
      document.querySelectorAll('#postcomments .commentlist > .comment').forEach(function(li){
        var author=li.getAttribute('data-comment-author')||'';
        li.style.display=(!filtering||author===name)?'':'none';
      });
    });
  }

  document.addEventListener('click',function(e){
    var li=e.target.closest('.comment-order-box li[data-order]');
    if(!li)return;
    e.preventDefault();
    e.stopPropagation();
    document.querySelectorAll('.comment-order-box li').forEach(function(x){x.classList.remove('active');});
    li.classList.add('active');
    var order=li.getAttribute('data-order')||'latest';
    var list=document.querySelector('#postcomments .commentlist');
    if(!list)return;
    var items=Array.prototype.filter.call(list.children,function(el){
      return el.classList&&el.classList.contains('comment');
    });
    items.sort(function(a,b){
      var taTop=parseInt(a.getAttribute('data-is-topping')||'0',10);
      var tbTop=parseInt(b.getAttribute('data-is-topping')||'0',10);
      if(tbTop!==taTop)return tbTop-taTop;
      if(order==='hot'){
        var ha=parseInt(a.getAttribute('data-is-hot')||'0',10);
        var hb=parseInt(b.getAttribute('data-is-hot')||'0',10);
        if(hb!==ha)return hb-ha;
        var la=parseInt(a.getAttribute('data-like-count')||'0',10);
        var lb=parseInt(b.getAttribute('data-like-count')||'0',10);
        if(lb!==la)return lb-la;
      }
      var ta=a.getAttribute('data-comment-time')||'';
      var tb=b.getAttribute('data-comment-time')||'';
      return ta<tb?1:-1;
    });
    items.forEach(function(el){list.appendChild(el);});
  },true);
})();
</script>`;
}

function renderZibllRespondMobile(currentUser: PublicUser | null, placeholder: string): string {
  const avatarSrc = currentUser
    ? resolveAvatarUrl({
        avatarUrl: currentUser.avatar_url,
        email: currentUser.email,
        fallback: AVATAR_DEFAULT,
        size: 56,
      })
    : AVATAR_DEFAULT;
  return `<div class="flex ac jsb virtual-input" fixed-input="#respond">
<div class="flex flex1 ac">
<img class="avatar fit-cover" src="${escapeHtml(avatarSrc)}" alt="">
<div class="text-ellipsis simulation mr10">${escapeHtml(placeholder)}</div>
</div>
<span class="but c-blue">提交</span>
</div>`;
}

function renderZibllCommentFormScript(): string {
  return `<script>
(function(){
  var form=document.getElementById('commentform');
  if(!form)return;
  var ta=document.getElementById('comment');
  var submitBtn=document.getElementById('blog-comment-submit');
  var parentInput=document.getElementById('comment_parent_id');
  var replyText=document.getElementById('comment-reply-text');
  var cancelBtn=document.getElementById('cancel-comment-reply-link');
  var respond=document.getElementById('respond');
  var userInfo=document.getElementById('comment-user-info');
  var submitDefault=submitBtn?submitBtn.getAttribute('data-default-text')||'提交评论':'提交评论';
  var submitReply=submitBtn?submitBtn.getAttribute('data-reply-text')||'提交回复':'提交回复';
  var minLen=parseInt(form.getAttribute('data-min-length')||'2',10)||2;

  function isMobile(){
    return window.matchMedia&&window.matchMedia('(max-width:767px)').matches;
  }

  function showFixedInput(){
    if(!respond)return;
    respond.classList.add('show');
    setTimeout(function(){ if(ta)ta.focus(); },100);
  }

  function hideFixedInput(){
    if(!respond)return;
    respond.classList.remove('show');
    if(ta)ta.blur();
    respond.querySelectorAll('.dropup.open').forEach(function(el){ el.classList.remove('open'); });
  }

  function scrollToComments(){
    var comments=document.getElementById('comments');
    if(comments)comments.scrollIntoView({behavior:'smooth',block:'start'});
  }

  function setReplyState(link){
    var commentId=link.getAttribute('data-commentid')||'';
    if(!commentId||!respond)return false;
    respond.classList.add('is-reply-mode');
    if(parentInput)parentInput.value=commentId;
    if(replyText)replyText.textContent=link.getAttribute('data-replyto')||('回复给 '+(link.getAttribute('data-author')||''));
    if(cancelBtn)cancelBtn.style.display='inline-block';
    if(submitBtn)submitBtn.textContent=submitReply;
    return true;
  }

  function moveReplyForm(link){
    if(!form||!respond)return false;
    var commentId=link.getAttribute('data-commentid')||'';
    var target=document.getElementById('div-comment-'+commentId);
    if(!target||!commentId)return false;
    var temp=document.getElementById('wp-temp-form-div');
    if(!temp){
      temp=document.createElement('div');
      temp.id='wp-temp-form-div';
      temp.style.display='none';
      respond.parentNode.insertBefore(temp,respond);
    }
    target.parentNode.insertBefore(respond,target.nextSibling);
    setReplyState(link);
    setTimeout(function(){
      respond.scrollIntoView({behavior:'smooth',block:'center'});
      ta&&ta.focus();
    },30);
    return true;
  }

  function startReply(link){
    if(isMobile()){
      resetReplyForm(true);
      if(!setReplyState(link))return false;
      var commentId=link.getAttribute('data-commentid')||'';
      var target=document.getElementById('div-comment-'+commentId);
      if(target)target.scrollIntoView({behavior:'smooth',block:'center'});
      showFixedInput();
      return true;
    }
    return moveReplyForm(link);
  }

  function resetReplyForm(skipHide){
    if(!respond)return;
    var temp=document.getElementById('wp-temp-form-div');
    respond.classList.remove('is-reply-mode');
    if(parentInput)parentInput.value='';
    if(replyText)replyText.textContent='';
    if(cancelBtn)cancelBtn.style.display='none';
    if(submitBtn)submitBtn.textContent=submitDefault;
    if(temp&&temp.parentNode){
      temp.parentNode.insertBefore(respond,temp);
      temp.parentNode.removeChild(temp);
    }
    if(isMobile()&&!skipHide)hideFixedInput();
  }

  if(respond&&!respond.dataset.fixedReady){
    respond.dataset.fixedReady='1';
    respond.querySelector('.fixed-body')?.addEventListener('click',function(){
      resetReplyForm();
    });
    document.querySelectorAll('[fixed-input="#respond"]').forEach(function(el){
      el.addEventListener('click',function(e){
        e.preventDefault();
        resetReplyForm(true);
        scrollToComments();
        showFixedInput();
      });
    });
  }

  document.addEventListener('click',function(e){
    var link=e.target.closest('.comment-reply-link');
    if(!link)return;
    e.preventDefault();
    if(!form){
      if(window.BlogAuth&&BlogAuth.showLogin)BlogAuth.showLogin();
      else alert('请登录后回复');
      return;
    }
    startReply(link);
  });

  function insertAtCursor(text){
    if(!ta)return;
    var start=ta.selectionStart||0,end=ta.selectionEnd||0;
    var val=ta.value||'';
    ta.value=val.slice(0,start)+text+val.slice(end);
    ta.focus();
    ta.selectionStart=ta.selectionEnd=start+text.length;
  }

  function closeDropups(except){
    form.querySelectorAll('.dropup.open').forEach(function(el){
      if(!except||el!==except)el.classList.remove('open');
    });
  }

  form.addEventListener('click',function(e){
    var userToggle=e.target.closest('[data-target="#comment-user-info"],[data-toggle-class][data-target="#comment-user-info"]');
    if(userToggle&&userInfo){
      e.preventDefault();
      userInfo.classList.toggle('open');
      return;
    }
    var expand=e.target.closest('.btn-input-expand');
    if(expand){
      e.preventDefault();
      var drop=expand.closest('.dropup');
      if(drop){
        var open=drop.classList.contains('open');
        closeDropups();
        if(!open)drop.classList.add('open');
      }
      return;
    }
    var emoji=e.target.closest('[data-emoji]');
    if(emoji){
      e.preventDefault();
      insertAtCursor(emoji.getAttribute('data-emoji')||'');
      closeDropups();
      return;
    }
    var quick=e.target.closest('.quick-reply-item');
    if(quick){
      e.preventDefault();
      if(ta)ta.value=quick.textContent.trim();
      closeDropups();
      ta&&ta.focus();
    }
  });

  document.addEventListener('click',function(e){
    if(!form.contains(e.target))closeDropups();
  });

  function clearReply(){
    resetReplyForm();
  }
  if(cancelBtn)cancelBtn.addEventListener('click',function(e){e.preventDefault();clearReply();});

  function submitComment(e){
    if(e){e.preventDefault();e.stopImmediatePropagation();}
    var content=(ta&&ta.value||'').trim();
    if(content.length<minLen){alert('评论至少需要 '+minLen+' 个字');ta&&ta.focus();return;}
    if(userInfo&&userInfo.getAttribute('require_name_email')==='true'){
      var authorInput=form.querySelector('[name="author"]');
      var emailInput=form.querySelector('[name="email"]');
      var author=(authorInput&&authorInput.value||'').trim();
      var email=(emailInput&&emailInput.value||'').trim();
      if(author.length<2||email.length<4){alert('请输入昵称和邮箱');userInfo.classList.add('open');authorInput&&authorInput.focus();return;}
    }
    var captchaAns=form.querySelector('[name="captcha_answer"]');
    if(captchaAns&&!(captchaAns.value||'').trim()){alert('请输入验证码');captchaAns.focus();return;}
    if(submitBtn){submitBtn.disabled=true;submitBtn.textContent='提交中...';}
    var fd=new FormData(form);
    fetch('/api/comments',{
      method:'POST',
      body:fd,
      credentials:'same-origin',
      headers:{'Accept':'application/json','X-Requested-With':'XMLHttpRequest'}
    })
      .then(function(res){
        return res.json().then(function(data){
          if(!res.ok)throw new Error(data.error||'提交失败');
          return data;
        });
      })
      .then(function(data){
        var tips=form.querySelector('.comt-tips');
        if(tips){
          tips.textContent=data.pending?'评论已提交，正在等待审核后显示':'评论发表成功';
          tips.className='comt-tips c-green';
        }
        if(ta)ta.value='';
        clearReply();
        if(data.pending){
          setTimeout(function(){window.location.reload();},1200);
        }else{
          window.location.reload();
        }
      })
      .catch(function(err){alert(err.message||'提交失败');})
      .finally(function(){
        if(submitBtn){submitBtn.disabled=false;submitBtn.textContent=parentInput&&parentInput.value?submitReply:submitDefault;}
      });
  }

  if(submitBtn)submitBtn.addEventListener('click',submitComment,true);
  form.addEventListener('submit',submitComment);

  if(/[?&]comment=pending(?:&|$)/.test(location.search)){
    var tips=form.querySelector('.comt-tips');
    if(tips){
      tips.textContent='您的评论已提交，正在等待审核后显示';
      tips.className='comt-tips c-green';
    }
    if(history.replaceState){
      var params=new URLSearchParams(location.search);
      params.delete('comment');
      var qs=params.toString();
      history.replaceState(null,'',location.pathname+(qs?'?'+qs:'')+location.hash);
    }
  }
})();
</script>`;
}

function renderZibllGuestUserInfo(requireEmail: boolean): string {
  const req = requireEmail ? "(必填)" : "";
  return `<span class="dropup relative" id="comment-user-info"${requireEmail ? ' require_name_email="true"' : ""}>
<a class="but mr6" data-toggle-class="open" data-target="#comment-user-info" href="javascript:;"><i class="fa fa-fw fa-user"></i><span class="hide-sm">昵称</span></a>
<div class="dropdown-menu box-body" style="width:250px;">
<div class="mb20"><p>请填写用户信息：</p><ul>
<li class="line-form mb10">
<input type="text" name="author" class="line-form-input" tabindex="1" value="" placeholder="">
<div class="scale-placeholder">昵称${req}</div>
<div class="abs-right muted-color"><i class="fa fa-fw fa-user"></i></div>
<i class="line-form-line"></i>
</li>
<li class="line-form">
<input type="text" name="email" class="line-form-input" tabindex="2" value="" placeholder="">
<div class="scale-placeholder">邮箱${req}</div>
<div class="abs-right muted-color"><i class="fa fa-fw fa-envelope-o"></i></div>
<i class="line-form-line"></i>
</li>
</ul></div>
</div>
</span>`;
}

function renderZibllCommentCaptchaFields(): string {
  return `<div class="comment-captcha flex ac flex-wrap" style="gap:.5rem;margin-top:.5rem">
<input type="hidden" name="captcha_token" id="comment-captcha-token" value="">
<span class="muted-2-color em09" id="comment-captcha-q">验证码加载中…</span>
<input type="text" name="captcha_answer" id="comment-captcha-answer" class="form-control" style="max-width:88px" inputmode="numeric" autocomplete="off" placeholder="结果">
<button type="button" class="but btn-sm" id="comment-captcha-refresh">换一题</button>
</div>`;
}

function renderZibllCommentCaptchaScript(): string {
  return `<script>
(function(){
  var tokenEl=document.getElementById('comment-captcha-token');
  var qEl=document.getElementById('comment-captcha-q');
  var ansEl=document.getElementById('comment-captcha-answer');
  var refreshBtn=document.getElementById('comment-captcha-refresh');
  if(!tokenEl||!qEl)return;
  function loadCaptcha(){
    fetch('/api/captcha',{credentials:'same-origin'})
      .then(function(r){return r.json();})
      .then(function(d){
        tokenEl.value=d.token||'';
        qEl.textContent='验证码：'+(d.question||'');
        if(ansEl)ansEl.value='';
      })
      .catch(function(){qEl.textContent='验证码加载失败，请刷新页面';});
  }
  loadCaptcha();
  if(refreshBtn)refreshBtn.addEventListener('click',function(e){e.preventDefault();loadCaptcha();});
})();
</script>`;
}

function renderZibllCommentForm(
  postId: number,
  currentUser: PublicUser | null,
  requireEmail: boolean,
  commentCaptcha = false,
  commentMinLength = 2
): string {
  const displayName = currentUser ? currentUser.display_name || currentUser.username : "昵称";
  const displayNameHtml = escapeHtml(displayName);
  const avatarSrc = currentUser
    ? resolveAvatarUrl({
        avatarUrl: currentUser.avatar_url,
        email: currentUser.email,
        fallback: AVATAR_DEFAULT,
        size: 120,
      })
    : AVATAR_DEFAULT;
  const hiddenUserFields = currentUser
    ? `<input type="hidden" name="author" value="${escapeAttr(displayName)}">
<input type="hidden" name="email" value="${escapeAttr(currentUser.email || `${currentUser.username}@local`)}">`
    : "";
  const avatarHtml = `<div class="comt-avatar mb10"><span class="avatar-img"><img class="fit-cover avatar lazyload" src="${escapeHtml(avatarSrc)}" alt="${displayNameHtml}"></span></div>`;
  const titleHtml = currentUser
    ? `${avatarHtml}<p class="text-ellipsis muted-2-color">${displayNameHtml}</p>`
    : `${avatarHtml}<p data-toggle-class="open" data-target="#comment-user-info" data-toggle="tooltip" title="填写用户信息">${displayNameHtml}</p>`;

  const toolbarLeft = renderZibllCommentToolbar(currentUser, requireEmail);
  const captchaHtml = commentCaptcha ? renderZibllCommentCaptchaFields() : "";

  return `<div id="respond" class="mobile-fixed">
<div class="fixed-body"></div>
<form id="commentform" method="post" action="/api/comments" data-min-length="${commentMinLength}">
<input type="hidden" name="post_id" value="${postId}">
<input type="hidden" name="parent_id" value="" id="comment_parent_id">
${hiddenUserFields}
<div class="flex ac">
<div class="comt-title text-center flex0 mr10">${titleHtml}</div>
<div class="comt-box grow1">
<div class="action-text mb10 em09 muted-2-color" id="comment-reply-text"></div>
<textarea placeholder="欢迎您留下宝贵的见解！（至少 ${commentMinLength} 字）" autoheight="true" maxheight="188" class="form-control grin" name="content" id="comment" cols="100%" rows="4" tabindex="1" required minlength="${commentMinLength}"></textarea>
${captchaHtml}
<div class="comt-ctrl relative">
<div class="comt-tips"></div>
<div class="comt-tips-left">${toolbarLeft}</div>
<div class="comt-tips-right pull-right">
<a class="but c-red mr6" id="cancel-comment-reply-link" href="javascript:;" style="display:none;">取消</a>
<button type="button" class="but c-blue pw-1em comment-send" name="submit" id="blog-comment-submit" tabindex="5" data-default-text="提交评论" data-reply-text="提交回复">提交评论</button>
</div>
</div>
</div>
</div>
</form>
</div>`;
}

function renderZibllCommentFilter(postAuthorName: string): string {
  return `<div class="comment-filter tab-nav-theme flex ac jsb" win-ajax-replace="comment-order-btn">
<ul class="list-inline comment-order-box" style="padding:0;">
<li class="mr6 active" data-order="latest"><a rel="nofollow" class="blog-comment-orderby" href="javascript:;">最新</a></li>
<li data-order="hot"><a rel="nofollow" class="blog-comment-orderby" href="javascript:;">最热</a></li>
</ul>
<a rel="nofollow" class="but btn-only-author p2-10" href="javascript:;" data-author-filter="${escapeHtml(postAuthorName)}">只看作者</a>
</div>`;
}

function renderZibllCommentNull(): string {
  return `<div class="text-center comment-null" style="padding:40px 0;"><img style="width:280px;opacity:.7;" src="/themes/zibll/img/null.svg" alt=""><p style="margin-top:40px;" class="em09 muted-3-color separator">暂无评论内容</p></div>`;
}

export function renderZibllCommentsBlock(opts: {
  postId: number;
  commentCount: number;
  tree: Array<Comment & { replies?: Comment[] }>;
  allowComment: boolean;
  currentUser: PublicUser | null;
  allowRegister: boolean;
  requireLogin: boolean;
  allowGuest: boolean;
  requireEmail: boolean;
  postAuthorName: string;
  postAuthorUserId: number | null;
  isAdmin?: boolean;
  commentCaptcha?: boolean;
  commentMinLength?: number;
}): string {
  const {
    postId,
    commentCount,
    tree,
    allowComment,
    currentUser,
    allowRegister,
    requireLogin,
    allowGuest,
    requireEmail,
    postAuthorName,
    postAuthorUserId,
    isAdmin = false,
    commentCaptcha = false,
    commentMinLength = 2,
  } = opts;

  const titleSub = commentCount > 0 ? `<small>共${commentCount}条</small>` : `<small>抢沙发</small>`;

  let respondHtml = "";
  if (!allowComment) {
    respondHtml = `<div class="comment-signarea text-center box-body"><div class="text-muted em12 separator">文章评论已关闭</div></div>`;
  } else if (!currentUser && (requireLogin || !allowGuest)) {
    respondHtml = `<div class="comment-signarea text-center box-body radius8">
<h3 class="text-muted em12 theme-box muted-3-color">请登录后发表评论</h3>
<p>
<a href="javascript:;" class="signin-loader but c-blue padding-lg"><i class="fa fa-fw fa-sign-in mr10" aria-hidden="true"></i>登录</a>
${allowRegister ? `<a href="javascript:;" class="signup-loader ml10 but c-yellow padding-lg">${zibSvg("signup")}注册</a>` : ""}
</p>
</div>`;
  } else {
    const placeholder = `欢迎您留下宝贵的见解！（至少 ${commentMinLength} 字）`;
    respondHtml =
      renderZibllRespondMobile(currentUser, placeholder) +
      renderZibllCommentForm(postId, currentUser, requireEmail, commentCaptcha, commentMinLength);
  }

  const authorById = new Map<number, string>();
  const walkAuthors = (nodes: Array<Comment & { replies?: Comment[] }>) => {
    for (const n of nodes) {
      authorById.set(n.id, n.author);
      if (n.replies?.length) walkAuthors(n.replies);
    }
  };
  walkAuthors(tree);

  const itemOpts = { postAuthorName, postAuthorUserId, allowReply: allowComment, isAdmin, authorById };
  const filterHtml = tree.length > 0 ? renderZibllCommentFilter(postAuthorName) : "";
  const listInner =
    tree.length > 0
      ? tree.map((c) => renderZibllCommentItem(c, 1, itemOpts)).join("")
      : renderZibllCommentNull();

  const canSubmit = allowComment && (currentUser || (!requireLogin && allowGuest));
  const scripts = [];
  if (tree.length > 0 || canSubmit) scripts.push(renderZibllCommentInteractionsScript(isAdmin));
  if (canSubmit) {
    scripts.push(renderZibllCommentFormScript());
    if (commentCaptcha) scripts.push(renderZibllCommentCaptchaScript());
  }
  const script = scripts.join("");

  return `<div class="theme-box" id="comments">
<div class="box-body notop"><div class="title-theme">评论 ${titleSub}</div></div>
<div class="no_webshot main-bg theme-box box-body radius8 main-shadow">
${respondHtml}
<div id="postcomments">
${filterHtml}
<ol class="commentlist list-unstyled">
${listInner}
</ol>
</div>
</div>
</div>${script}`;
}
