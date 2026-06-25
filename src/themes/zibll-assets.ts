/** xiaoil.cn 使用的子比主题色（可在后台扩展为可配置项） */
export const ZIBLL_THEME_COLOR = "#ae53f3";

export const ZIBLL_STYLESHEETS = `<link rel="stylesheet" href="/themes/zibll/css/bootstrap.min.css">
<link rel="stylesheet" href="/themes/zibll/css/font-awesome.min.css">
<link rel="stylesheet" href="/themes/zibll/css/swiper.min.css">
<link rel="stylesheet" href="/themes/zibll/css/main.min.css">
<link rel="stylesheet" href="/themes/zibll/css/bbs-main.min.css">
<link rel="stylesheet" href="/themes/zibll/js/enlighter/enlighterjs.min.css" id="enlighterjs">`;

export type ZibllThemeMode = "white-theme" | "dark-theme";

export function parseZibllThemeMode(cookieHeader: string | undefined): ZibllThemeMode {
  if (!cookieHeader) return "white-theme";
  const match = cookieHeader.match(/(?:^|;\s*)theme_mode=([^;]+)/);
  const mode = match ? decodeURIComponent(match[1].trim()) : "";
  return mode === "dark-theme" ? "dark-theme" : "white-theme";
}

export function buildZibllBodyBootScript(): string {
  return `<script>(function(){try{document.body.classList.remove("mobile-navbar-show");}catch(e){}})();</script>`;
}

export function buildZibllInlineCss(themeColor = ZIBLL_THEME_COLOR, maxWidth = 1200): string {
  const hex = themeColor.replace("#", "");
  const r = parseInt(hex.slice(0, 2), 16);
  const g = parseInt(hex.slice(2, 4), 16);
  const b = parseInt(hex.slice(4, 6), 16);
  return `body{--theme-color:${themeColor};--focus-shadow-color:rgba(${r},${g},${b},0.4);--focus-color-opacity1:rgba(${r},${g},${b},0.1);--mian-max-width:${maxWidth}px;}
@media (min-width:768px){
.header.header-layout-1 .navbar-top .navbar-collapse{overflow:visible}
.header.header-layout-1 .navbar-top .navbar-form.navbar-right{display:inline-flex;align-items:center;float:right;margin:0!important;padding:0!important;border:0;box-shadow:none;height:50px;line-height:1}
.header.header-layout-1 .navbar-top .navbar-form.navbar-tools{display:inline-flex;align-items:center;gap:10px;height:50px}
.header.header-layout-1 .navbar-top .navbar-form.navbar-tools .list-inline{display:inline-flex;align-items:center;margin:0;padding:0;height:auto;line-height:1}
.header.header-layout-1 .navbar-top .navbar-form.navbar-tools .list-inline>li{position:relative;display:inline-flex;align-items:center;float:none;padding:0 11px;line-height:1}
.header.header-layout-1 .navbar-top .navbar-form.navbar-tools .list-inline>li:first-child{padding-left:0}
.header.header-layout-1 .navbar-top .navbar-form.navbar-tools .list-inline>li:last-child{padding-right:0}
.header.header-layout-1 .navbar-top .navbar-form.navbar-tools .list-inline>li>.sub-menu{right:0;top:100%;margin-top:8px;min-width:220px}
.header.header-layout-1 .navbar-top .navbar-form.navbar-tools .list-inline>li>a.btn,
.header.header-layout-1 .navbar-top .navbar-form.navbar-tools .nav-search-btn{display:inline-flex!important;align-items:center;justify-content:center;width:29px;height:29px;padding:0!important;margin:0;border:0!important;background:transparent!important;box-shadow:none!important;line-height:1!important;text-decoration:none!important;color:var(--header-color)}
.header.header-layout-1 .navbar-top .navbar-form.navbar-tools .list-inline>li>a.btn svg.icon,
.header.header-layout-1 .navbar-top .navbar-form.navbar-tools .nav-search-btn svg.icon{display:block;width:18px;height:18px;position:static!important;transform:none!important;margin:0!important;color:var(--header-color);fill:currentColor}
.header.header-layout-1 .navbar-top .navbar-form.navbar-tools .toggle-theme.toggle-radius{flex-shrink:0;display:inline-flex!important;align-items:center;justify-content:center;width:29px;height:29px;padding:0!important;margin:0!important;border:0!important;--this-bg:var(--main-border-color);background:var(--this-bg)!important;border-radius:100%;overflow:visible!important;box-shadow:none!important;line-height:1!important;text-decoration:none!important;vertical-align:middle!important;position:relative}
.header.header-layout-1 .navbar-top .navbar-form.navbar-tools .toggle-theme.toggle-radius svg.icon{display:block;width:17px;height:17px;position:static!important;transform:none!important;margin:0!important;color:var(--header-color);fill:currentColor;pointer-events:none}
.mobile-navbar .toggle-theme.toggle-radius{display:inline-flex;align-items:center;justify-content:center;width:29px;height:29px;--this-bg:var(--main-border-color);background:var(--this-bg);border-radius:100%;overflow:visible}
.mobile-navbar .toggle-theme.toggle-radius svg.icon{display:block;width:17px;height:17px;position:static!important;transform:none!important;margin:0!important;color:var(--header-color);fill:currentColor;pointer-events:none}
.header.header-layout-1 .navbar-top .navbar-form.navbar-tools .navbar-but{display:inline-flex;align-items:center;margin:0}
.header.header-layout-1 .navbar-top .navbar-form.navbar-tools .navbar-but .but{margin:0;line-height:1.2;vertical-align:middle}
.wp-posts-content pre:not(.wp-block-code){border:none;background:0 0;padding:0;margin:0}
.wp-posts-content .enlighter-default{margin:0 0 20px;border-radius:8px;overflow:hidden}
.wp-posts-content .enlighter-default .enlighter{font-size:13px;line-height:1.5}
.wp-posts-content .enlighter-default .enlighter-toolbar{opacity:1;top:8px;right:8px}
.wp-posts-content .enlighter-default .enlighter-btn{width:23px;height:23px;padding:0!important;margin:0 0 0 6px!important;line-height:23px;text-align:center;background:rgba(255,255,255,.92)!important;border:1px solid var(--main-border-color)!important;border-radius:4px;color:var(--muted-color)!important;font-size:12px!important}
.wp-posts-content .enlighter-default .enlighter-btn:hover{color:var(--focus-color)!important;border-color:var(--focus-shadow-color)!important}
.wp-posts-content .enlighter-default .enlighter-btn-raw,
.wp-posts-content .enlighter-default .enlighter-btn-window{display:none!important}
.dark-theme .wp-posts-content .enlighter-default .enlighter-btn{background:rgba(50,51,53,.92)!important;border-color:var(--main-border-color)!important;color:var(--muted-2-color)!important}
.header.header-layout-1 .navbar-top .navbar-brand{padding:7px 10px;display:flex;align-items:center}
.header.header-layout-1 .navbar-top .navbar-logo{display:inline-flex;align-items:center;line-height:1}
.header.header-layout-1 .navbar-top .navbar-logo>img{height:36px;width:auto;display:block;padding:0 30px}
.header.header-layout-1 .navbar-top .navbar-logo-text{font-size:1.15em;font-weight:600;color:var(--key-color);white-space:nowrap}
}
#comments #respond .comt-box{padding:8px 10px 6px;background:var(--main-bg-color);border:1px solid var(--focus-shadow-color);border-radius:8px}
#comments #respond #comment{min-height:88px;resize:vertical;border-radius:6px;margin-bottom:0}
#comments #respond .action-text{display:none;margin-bottom:8px}
#comments #postcomments #respond .action-text,#comments #respond.is-reply-mode .action-text{display:block}
#comments #respond #cancel-comment-reply-link{display:none}
#comments #postcomments #respond #cancel-comment-reply-link,#comments #respond.is-reply-mode #cancel-comment-reply-link{display:inline-block}
#comments #postcomments #respond .comt-title,#comments #respond.is-reply-mode .comt-title{display:none}
#comments #postcomments #respond .comt-box,#comments #respond.is-reply-mode .comt-box{margin-top:12px;border-color:var(--focus-shadow-color)}
#comments #respond .comt-ctrl{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-top:8px;min-height:34px}
#comments #respond .comt-ctrl .comt-tips-left{order:1;display:flex;align-items:center;flex-wrap:wrap;gap:2px;flex:1;min-width:0;float:none!important}
#comments #respond .comt-ctrl .comt-tips-right{order:2;display:flex;align-items:center;gap:8px;flex-shrink:0;margin:0;float:none!important}
#comments #respond .comt-ctrl .but.comment-send{--this-color:#fff;--this-bg:var(--focus-color);border-color:transparent}
#comments #postcomments .commentlist>.comment{padding:15px 0}
#comments #postcomments .comment-filter{margin-bottom:6px}
#comments #postcomments .comment-content{line-height:1.7;color:var(--main-color);word-break:break-word}
#comments #postcomments .comt-meta{font-size:13px;margin-top:6px}
#comments #postcomments .comt-meta .reply-link{margin-left:10px}
#comments #postcomments .comment-header .author-box{align-items:center}
#comments #postcomments .comment-header name{align-items:center;min-width:0;flex-wrap:nowrap}
#comments #postcomments .comment-header .user-auth-icon{display:inline-flex;align-items:center;flex-shrink:0;line-height:1}
#comments #postcomments .comment-header .user-auth-icon .icon{width:1.05em;height:1.05em;font-size:1.05em;display:block}
#comments #postcomments .comment-header name .badg,#comments #postcomments .comment-header name .img-icon{flex-shrink:0;vertical-align:middle}
#comments #postcomments .action-comment-like{display:inline-flex!important;align-items:center;width:auto!important;padding:0!important;vertical-align:middle;opacity:1}
#comments #postcomments .action-comment-like .icon{width:1em;font-size:1.1em;margin:0 3px 0 0}
#comments #postcomments .action-comment-like count{margin-left:0;font-size:inherit;opacity:1}
#comments #postcomments .action-comment-like text{display:none}
#comments #postcomments .action-comment-like.actived{color:var(--focus-color)}
#comments #postcomments .comment-header .comment-hot{right:0;top:0}
#comments #postcomments .comt-meta .comment-admin-menu{margin-left:8px}
#comments #respond .dropdown-emoji{display:grid;grid-template-columns:repeat(8,1fr);gap:2px;width:260px;padding:8px}
#comments #respond .dropdown-emoji .emoji-item{display:flex;align-items:center;justify-content:center;width:100%;aspect-ratio:1;border-radius:6px;font-size:20px;line-height:1;cursor:pointer}
#comments #respond .dropdown-emoji .emoji-item:hover{background:var(--muted-border-color)}
#comments #respond .flex.ac{align-items:flex-start}
@media(max-width:767px){
#comments #respond .comt-ctrl .comt-tips-right{width:100%;justify-content:flex-end}
#comments #respond .dropup.open .dropdown-menu{z-index:1090}
#comments #respond.mobile-fixed .comt-title{display:none}
#comments #respond.mobile-fixed .comt-box{width:100%}
#comments #respond.mobile-fixed .flex.ac{align-items:stretch}
}
#blog-auth-modal .form-control{margin-bottom:12px}
#blog-auth-modal .btn-block{width:100%}
#blog-auth-modal .blog-auth-pane.hidden{display:none}
#blog-auth-modal .comment-auth-msg.ok,#blog-auth-modal .text-center.ok{color:var(--focus-color)}
#blog-auth-modal .comment-auth-msg.err,#blog-auth-modal .text-center.err{color:#e74c3c}
.blog-auth-overlay{position:fixed;inset:0;z-index:10050;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(0,0,0,.45);backdrop-filter:blur(2px)}
.blog-auth-overlay[hidden]{display:none!important}
.blog-auth-dialog{position:relative;background:var(--main-bg-color);border-radius:var(--main-radius);max-width:400px;width:100%;padding:24px 22px 20px;box-shadow:0 12px 40px var(--main-shadow);color:var(--main-color)}
.blog-auth-close{position:absolute;top:10px;right:12px;border:0;background:transparent;font-size:22px;line-height:1;color:var(--muted-2-color);cursor:pointer;padding:4px 8px}
.blog-auth-close:hover{color:var(--focus-color)}
body.blog-auth-open{overflow:hidden}
.blog-auth-dialog .form-control{width:100%;margin-bottom:12px;padding:10px 12px;border:1px solid var(--main-border-color);border-radius:6px;background:var(--main-bg-color);color:var(--main-color)}
.blog-auth-dialog .btn-block{width:100%;display:block;text-align:center}
.blog-auth-dialog .blog-auth-pane.hidden{display:none}
.blog-auth-tabs li{cursor:pointer}
.wp-posts-content img:not(.avatar):not(.no-imgbox):not(.img-icon){cursor:zoom-in}
.mobile-user-auth{margin-top:10px;border-top:1px solid var(--main-border-color)}
.mobile-user-auth .header-user-href a{flex:1;min-width:0;padding:0 6px}
.mobile-user-auth .header-user-href a>div:last-child{white-space:nowrap;font-size:12px;line-height:1.3}
body:not(.page-ready) .mobile-navbar{transition:none!important}
body:not(.page-ready) .mobile-navbar-show .mobile-navbar{transform:translate3d(-100%,0,0)!important}
body:not(.page-ready) .mobile-navbar-show .mobile-navbar+.fixed-body{visibility:hidden!important;opacity:0!important}
@media(max-width:767px){
.header.header-layout-1{padding:0!important;margin-bottom:20px}
.header.header-layout-1 .container-fluid.container-header{padding-left:0!important;padding-right:0!important;width:100%!important;max-width:100%!important}
.header.header-layout-1 .navbar.navbar-top{position:relative;width:100%;margin:0;padding:0;box-sizing:border-box}
.header.header-layout-1 .navbar-top.center .navbar-header{position:static;width:100%;min-height:48px}
.header.header-layout-1 .navbar-top.center .navbar-brand{position:absolute;left:0;right:0;top:0;width:auto;margin:0;padding:7px 44px;text-align:center;pointer-events:none;float:none!important}
.header.header-layout-1 .navbar-top.center .navbar-brand .navbar-logo{pointer-events:auto;display:inline-block}
.header.header-layout-1 .navbar-top.center .navbar-brand .navbar-logo>img{max-height:36px;width:auto;padding:0;display:block;object-fit:contain}
.header.header-layout-1 .navbar-top.center .navbar-brand .navbar-logo-text{font-size:1.05em;font-weight:600;color:var(--key-color);white-space:nowrap}
.header.header-layout-1 .navbar-top.center .navbar-toggle{position:absolute;top:0;float:none!important;z-index:2;display:inline-flex!important;align-items:center;justify-content:center;width:36px;height:36px;margin:6px 0 0;padding:0!important;border:0;background:transparent;opacity:.7;line-height:1;box-sizing:border-box}
.header.header-layout-1 .navbar-top.center .navbar-brand+.navbar-toggle{left:8px}
.header.header-layout-1 .navbar-top.center .main-search-btn.navbar-toggle{right:8px}
.header.header-layout-1 .navbar-top.center .main-search-btn.navbar-toggle svg.icon{display:block;width:1.2em;height:1.2em;margin:0!important;position:static!important;transform:none!important;fill:currentColor;color:var(--header-color)}
.posts-item.list{align-items:stretch}
.posts-item.list .post-graphic{flex-shrink:0;align-self:stretch;display:flex}
.posts-item.list .item-thumbnail{position:relative}
.posts-item.list .item-thumbnail>a{display:block;height:100%}
.posts-item.list .item-thumbnail img,.posts-item.list .item-thumbnail .lazyload,.posts-item.list .item-thumbnail .lazyloading,.posts-item.list .item-thumbnail .lazyloaded{width:100%;height:100%;object-fit:cover;border-radius:var(--main-radius)}
.wp-posts-content img.lazyload,.wp-posts-content img.lazyloading,.wp-posts-content img.lazyloaded{animation:none!important;opacity:1}
.posts-item .lazyload,.posts-item .lazyloading,.posts-item .lazyloaded{animation:none!important}
.article .post-actions .dropup.open .hover-show-con{display:block}
@media (max-width:768px){
.article .post-actions .dropup .hover-show-con{display:none}
.article .post-actions .dropup.open .hover-show-con{display:block}
}
}`;
}

/** 子比原版脚本加载顺序：jQuery → _win → loader（tbquire 加载 main.min + svg-icon） */
export function buildZibllWinConfig(siteUrl = ""): string {
  const origin = siteUrl || "";
  const uri = "/themes/zibll";
  return `window._win = {
  views: '',
  www: '${origin}',
  uri: '${uri}',
  ver: '8.1',
  imgbox: '1',
  imgbox_type: 'group',
  imgbox_thumbs: true,
  imgbox_zoom: true,
  imgbox_full: true,
  imgbox_play: true,
  imgbox_down: true,
  sign_type: 'page',
  signin_url: 'javascript:;',
  signup_url: 'javascript:;',
  ajax_url: '/api/',
  ajaxpager: '',
  ajax_trigger: '<i class="fa fa-angle-right"></i>加载更多',
  ajax_nomore: '没有更多内容了',
  highlight_kg: '1',
  highlight_hh: '1',
  highlight_btn: '1',
  highlight_zt: 'enlighter',
  highlight_white_zt: 'enlighter',
  highlight_dark_zt: 'dracula',
};`;
}

export function buildZibllFooterScripts(siteUrl = ""): string {
  return `<script src="/themes/zibll/js/libs/jquery.min.js"></script>
<script src="/themes/zibll/js/svg-icon.js"></script>
<script>${buildZibllWinConfig(siteUrl)}</script>
<script src="/themes/zibll/js/loader.js"></script>
<script>
(function () {
  function applyEnlighterTheme() {
    if (!window.jQuery) return;
    var white = 'enlighter-t-' + ((window._win && _win.highlight_white_zt) || 'enlighter');
    var dark = 'enlighter-t-' + ((window._win && _win.highlight_dark_zt) || 'dracula');
    window.jQuery('.enlighter-default').each(function () {
      var el = window.jQuery(this);
      if (window.jQuery('body').hasClass('dark-theme')) {
        el.addClass(dark).removeClass(white);
      } else {
        el.addClass(white).removeClass(dark);
      }
    });
  }

  function initCodeHighlight() {
    if (!window.jQuery || typeof window.tbquire !== 'function') {
      return setTimeout(initCodeHighlight, 120);
    }
    var $ = window.jQuery;
    var blocks = $('pre code.special:not(.enlighter-origin), pre code:not(.enlighter-origin)');
    if (!blocks.length) return;
    window.tbquire(['enlighterjs'], function () {
      if (typeof $.fn.enlight !== 'function') return;
      blocks = $('pre code.special:not(.enlighter-origin), pre code:not(.enlighter-origin)');
      if (!blocks.length) return;
      blocks.enlight({
        linenumbers: !!(window._win && _win.highlight_hh === '1'),
        indent: 2,
        textOverflow: 'scroll',
        rawcodeDbclick: true,
        rawButton: false,
        infoButton: false,
        windowButton: false,
        theme: (window._win && _win.highlight_zt) || 'enlighter',
      });
      applyEnlighterTheme();
    });
  }

  function refreshImgboxCache() {
    if (!window.jQuery) return;
    window.jQuery('.wp-posts-content, .wp-posts-content img, .imgbox-container, a[data-imgbox]').each(function () {
      window.jQuery(this).removeData('imgbox_data');
    });
  }

  function initImgboxPreview() {
    if (!window._win || !_win.imgbox || typeof window.tbquire !== 'function') {
      return setTimeout(initImgboxPreview, 120);
    }
    if (!window.jQuery) return;
    var $ = window.jQuery;
    if (!$('.wp-posts-content img,.imgbox-container img,a[data-imgbox],.comment-content .box-img').length) return;
    window.tbquire(['imgbox'], function () {
      refreshImgboxCache();
    });
  }

  function initZibllSite() {
    if (!window.jQuery) return;
    var $ = window.jQuery;
    document.body.classList.remove('mobile-navbar-show');
    $('body').on('click', '.main-search-btn', function () {
      $('.main-search.navbar-search').addClass('show');
      setTimeout(function () { $('.navbar-search .line-form-input').focus(); }, 120);
    });
    var mode = $.cookie && $.cookie('theme_mode');
    var wantDark = mode === 'dark-theme';
    var hasDark = document.body.classList.contains('dark-theme');
    if (wantDark !== hasDark) {
      document.body.classList.toggle('dark-theme', wantDark);
    }
    initCodeHighlight();
    initImgboxPreview();
    if (window.lazySizes && window.lazySizes.loader) {
      try { window.lazySizes.loader.checkElems(); } catch (_) {}
    }
    requestAnimationFrame(function () {
      document.body.classList.add('page-ready');
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initZibllSite);
  else initZibllSite();
  window.addEventListener('load', function () {
    setTimeout(initCodeHighlight, 300);
    setTimeout(initImgboxPreview, 400);
  });
  document.addEventListener('lazyloaded', function () {
    refreshImgboxCache();
  }, true);
  window.addEventListener('pageshow', function (ev) {
    document.body.classList.remove('mobile-navbar-show');
    if (ev.persisted) {
      document.body.classList.add('page-ready');
      if (window.lazySizes && typeof window.lazySizes.loader !== 'undefined') {
        try { window.lazySizes.loader.checkElems(); } catch (_) {}
      }
    }
  });

  document.addEventListener('click', function (ev) {
    if (ev.target.closest('.toggle-theme')) {
      setTimeout(applyEnlighterTheme, 120);
    }
  }, true);
})();
</script>`;
}

export const ZIBLL_FOOTER_SCRIPTS = buildZibllFooterScripts();
