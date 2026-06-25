import type { ThemeTemplates } from "../lib/types";
import { ZIBLL_STYLESHEETS } from "./zibll-assets";

export { ZIBLL_STYLESHEETS, buildZibllInlineCss, buildZibllWinConfig, buildZibllFooterScripts, buildZibllBodyBootScript, parseZibllThemeMode, ZIBLL_FOOTER_SCRIPTS, ZIBLL_THEME_COLOR } from "./zibll-assets";
export type { ZibllThemeMode } from "./zibll-assets";

/** Zibll 子比主题 — 原版 CSS + 与 xiaoil.cn 一致的 HTML 结构 */
export const ZIBLL_TEMPLATES: ThemeTemplates = {
  layout: `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta http-equiv="X-UA-Compatible" content="IE=edge,chrome=1">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, user-scalable=0, minimum-scale=1.0, maximum-scale=0.0, viewport-fit=cover">
  <title>{{document_title}}</title>
  <meta name="description" content="{{meta_description}}">
  <link rel="alternate" type="application/rss+xml" title="{{site_title}} RSS" href="/feed">
  {{stylesheets}}
  <style>{{theme_inline_css}}</style>
</head>
<body class="{{body_class}}">
{{body_boot_scripts}}
{{header}}
{{fluid_widget}}
<main role="main" class="container">
  <div class="content-wrap">
    <div class="content-layout">
      {{content}}
    </div>
  </div>
  {{sidebar}}
</main>
<footer class="footer">
  <div class="container-fluid container-footer">
    <div class="footer-muted em09">&copy; {{year}} {{site_title}} · Powered by Edge Blog</div>
  </div>
</footer>
{{search_overlay}}
{{auth_modal}}
{{footer_scripts}}
</body>
</html>`,
  home: `<div class="home-tab-content">
  {{home_tab}}
  <div class="tab-content">
    <div class="posts-row ajaxpager tab-pane fade in active" id="index-tab-main">
      {{sort_bar}}
      {{posts_list}}
      {{pagination}}
    </div>
  </div>
</div>`,
  post: `{{post_article}}`,
  page: `<article class="article">
  <div class="theme-box">
    <h1 class="article-title">{{post_title}}</h1>
    <div class="wp-posts-content">{{post_content}}</div>
  </div>
</article>`,
  tag: `{{tag_header}}
{{sort_bar}}
<div class="posts-row ajaxpager">
{{posts_list}}
{{pagination}}
</div>`,
  keyword: `<div class="theme-box mb20">
  <div class="box-body notop"><div class="title-theme">关键词：{{keyword_name}}</div></div>
  <div class="box-body"><p class="muted-color em09">{{keyword_description}}</p></div>
</div>
{{posts_list}}
{{pagination}}`,
  category: `{{category_header}}
{{sort_bar}}
<div class="posts-row ajaxpager">
{{posts_list}}
{{pagination}}
</div>`,
  archive: `<div class="theme-box mb20">
  <div class="box-body notop"><div class="title-theme">归档：{{archive_title}}</div></div>
</div>
{{posts_list}}
{{pagination}}`,
  search: `<div class="zib-widget mb20" win-ajax-replace="search">
{{search_box}}
</div>
<div class="posts-row ajaxpager">
{{posts_list}}
{{pagination}}
</div>`,
  css: "",
};
