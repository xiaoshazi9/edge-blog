const App = {
  API: '/api',
  state: { user: null, settings: null, categories: [], tags: [], writeId: null, writePageId: null, routePreview: null },

  SETTINGS_TABS: [
    { id: 'general', label: '基本' },
    { id: 'comments', label: '评论' },
    { id: 'captcha', label: '验证码' },
    { id: 'image', label: '图床 / 存储' },
    { id: 'storage', label: '存储' },
    { id: 'routes', label: '永久链接' },
    { id: 'widgets', label: '侧边栏' },
    { id: 'cache', label: '缓存' },
    { id: 'themes', label: '外观' },
    { id: 'users', label: '用户' },
    { id: 'backup', label: '备份' },
    { id: 'account', label: '账号' },
  ],

  SETTINGS_ALIASES: {
    routes: 'routes',
    widgets: 'widgets',
    themes: 'themes',
    users: 'users',
    backup: 'backup',
    account: 'account',
  },

  ZIBLL_IMAGE_DEFAULTS: {
    'zt-cover': '/themes/zibll/img/user_t.jpg',
    'zt-lazy-thumb': '/themes/zibll/img/thumbnail.svg',
    'zt-lazy-thumb-lg': '/themes/zibll/img/thumbnail-lg.svg',
    'zt-lazy-avatar': '/themes/zibll/img/avatar-default.png',
    's-logo': '',
    's-logo-dark': '',
    'profile-avatar': '',
  },

  PAGE_PATHS: {
    dashboard: '/admin/',
    write: '/admin/write',
    import: '/admin/import',
    posts: '/admin/posts',
    pages: '/admin/pages',
    'write-page': '/admin/pages/write',
    categories: '/admin/categories',
    tags: '/admin/tags',
    keywords: '/admin/keywords',
    comments: '/admin/comments',
    media: '/admin/media',
    attachments: '/admin/attachments',
    settings: '/admin/settings',
  },

  PAGE_TITLES: {
    dashboard: '控制台',
    write: '撰写文章',
    import: '采集文章',
    posts: '管理文章',
    pages: '独立页面',
    'write-page': '编辑页面',
    categories: '分类管理',
    tags: '标签管理',
    keywords: '关键词管理',
    comments: '评论管理',
    media: '媒体库',
    attachments: '附件管理',
    settings: '设置',
  },

  url(page, params = {}) {
    if (page === 'settings') {
      const tab = params.tab || 'general';
      return `/admin/settings/${tab}`;
    }
    const base = this.PAGE_PATHS[page] || '/admin/';
    if (params.id != null) {
      const u = new URL(base, window.location.origin);
      u.searchParams.set('id', String(params.id));
      return `${u.pathname}${u.search}`;
    }
    if (page === 'comments') {
      const u = new URL('/admin/comments', window.location.origin);
      if (params.status) u.searchParams.set('status', params.status);
      if (params.search) u.searchParams.set('search', params.search);
      if (params.post_id) u.searchParams.set('post_id', String(params.post_id));
      if (params.page && params.page > 1) u.searchParams.set('page', String(params.page));
      return `${u.pathname}${u.search}`;
    }
    if (page === 'posts') {
      const u = new URL('/admin/posts', window.location.origin);
      if (params.search) u.searchParams.set('search', params.search);
      if (params.status) u.searchParams.set('status', params.status);
      if (params.category) u.searchParams.set('category', String(params.category));
      if (params.trashed) u.searchParams.set('trashed', '1');
      if (params.page && params.page > 1) u.searchParams.set('page', String(params.page));
      return `${u.pathname}${u.search}`;
    }
    return base;
  },

  parseRoute() {
    const path = window.location.pathname.replace(/\/$/, '') || '/admin';
    const qs = new URLSearchParams(window.location.search);
    const id = qs.get('id') ? Number(qs.get('id')) : null;
    const sub = path.replace(/^\/admin/, '').replace(/^\//, '');

    if (!sub || sub === 'dashboard') return { page: 'dashboard' };
    if (sub === 'write') return { page: 'write', id: id || null };
    if (sub === 'import') return { page: 'import' };
    if (sub === 'posts') {
      return {
        page: 'posts',
        search: qs.get('search') || '',
        status: qs.get('status') || '',
        category: qs.get('category') || '',
        trashed: qs.get('trashed') === '1',
        postsPage: qs.get('page') ? Math.max(1, Number(qs.get('page')) || 1) : 1,
      };
    }
    if (sub === 'pages') return { page: 'pages' };
    if (sub === 'pages/write') return { page: 'write-page', id: id || null };
    if (sub === 'categories') return { page: 'categories' };
    if (sub === 'tags') return { page: 'tags' };
    if (sub === 'keywords') return { page: 'keywords' };
    if (sub === 'comments') {
      return {
        page: 'comments',
        status: qs.get('status') || '',
        search: qs.get('search') || '',
        post_id: qs.get('post_id') || '',
        commentsPage: qs.get('page') ? Math.max(1, Number(qs.get('page')) || 1) : 1,
      };
    }
    if (sub === 'media') {
      const source = qs.get('source');
      const validSource = source === 'r2' || source === 'github' ? source : 'all';
      return { page: 'media', mediaSource: validSource };
    }
    if (sub === 'attachments') {
      const source = qs.get('source');
      const validSource = source === 'r2' || source === 'github' ? source : 'all';
      return { page: 'attachments', attachmentSource: validSource };
    }
    if (sub === 'settings' || sub.startsWith('settings/')) {
      const tab = sub.replace(/^settings\/?/, '') || 'general';
      const valid = this.SETTINGS_TABS.some((t) => t.id === tab);
      return { page: 'settings', tab: valid ? tab : 'general' };
    }
    return { page: 'dashboard' };
  },

  setNavActive(page) {
    document.querySelectorAll('#nav a[data-page]').forEach((a) => {
      a.classList.toggle('active', a.dataset.page === page);
    });
  },

  setPageTitle(page, extra) {
    const base = this.PAGE_TITLES[page] || '控制台';
    document.title = `${extra ? `${extra} - ` : ''}${base} - Edge Blog`;
    const mobileTitle = document.querySelector('.mobile-title');
    if (mobileTitle) {
      if (page === 'settings' && extra) mobileTitle.textContent = `设置 · ${extra}`;
      else mobileTitle.textContent = extra || base;
    }
  },

  go(page, params) {
    this.navigate(this.url(page, params));
  },

  shouldSpaLink(a) {
    if (!a || a.target === '_blank' || a.hasAttribute('download')) return false;
    const href = a.getAttribute('href');
    if (!href || href.startsWith('javascript:')) return false;
    if (a.classList.contains('nav-external')) return false;
    try {
      const url = new URL(href, window.location.origin);
      return url.origin === window.location.origin && url.pathname.startsWith('/admin');
    } catch {
      return false;
    }
  },

  navigate(href, replace = false) {
    if (!href) return Promise.resolve();
    try {
      const url = new URL(href, window.location.origin);
      if (!url.pathname.startsWith('/admin')) {
        window.location.href = href;
        return Promise.resolve();
      }
      const next = url.pathname + url.search;
      const current = window.location.pathname + window.location.search;
      if (next !== current) {
        if (replace) history.replaceState(null, '', next);
        else history.pushState(null, '', next);
      }
      const route = this.parseRoute();
      return this.renderPage(route.page, route);
    } catch {
      window.location.href = href;
      return Promise.resolve();
    }
  },

  bindAdminRouter() {
    if (this._routerBound) return;
    this._routerBound = true;

    document.getElementById('nav')?.addEventListener('click', (e) => {
      const a = e.target.closest('a[href]');
      if (!this.shouldSpaLink(a)) return;
      e.preventDefault();
      this.navigate(a.getAttribute('href'));
    });

    document.getElementById('main')?.addEventListener('click', (e) => {
      const a = e.target.closest('a[href^="/admin"]');
      if (!this.shouldSpaLink(a)) return;
      e.preventDefault();
      this.navigate(a.getAttribute('href'));
    });

    window.addEventListener('popstate', () => {
      if (!this._authReady || !this.state.user) return;
      const route = this.parseRoute();
      this.renderPage(route.page, route);
    });
  },

  async renderPage(page, params = {}) {
    this.setNavActive(page === 'write-page' ? 'pages' : page);
    const main = document.getElementById('main');
    main?.classList.add('page-loading');

    const pages = {
      dashboard: () => this.pageDashboard(),
      write: () => this.pageWrite(params.id),
      import: () => this.pageImport(),
      posts: () => this.pagePosts(params),
      pages: () => this.pagePages(),
      'write-page': () => this.pageWritePage(params.id),
      categories: () => this.pageCategories(),
      tags: () => this.pageTags(),
      keywords: () => this.pageKeywords(),
      comments: () => this.pageComments(params),
      media: () => this.pageMedia(params.mediaSource || 'all'),
      attachments: () => this.pageAttachments(params.attachmentSource || 'all'),
      settings: () => this.pageSettings(params.tab || 'general'),
    };

    try {
      await pages[page]?.();
      this.refreshBadge();
    } finally {
      main?.classList.remove('page-loading');
    }
    if (this.isMobileNav()) this.closeSidebar();
  },

  async api(path, opts = {}) {
    const res = await fetch(this.API + path, {
      headers: { 'Content-Type': 'application/json', ...opts.headers },
      credentials: 'same-origin',
      ...opts,
    });
    if (res.status === 401 && !path.includes('/auth/')) {
      if (!this._authReady) throw new Error('Unauthorized');
      this.showLogin();
      throw new Error('Unauthorized');
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Request failed');
    return data;
  },

  toast(msg) {
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 2800);
  },

  esc(s) {
    const d = document.createElement('div');
    d.textContent = s ?? '';
    return d.innerHTML;
  },

  escAttr(s) {
    return String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;');
  },

  formatBytes(n) {
    const bytes = Number(n) || 0;
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  },

  postStatusLabel(status) {
    return status === 'published' ? '已发布' : '草稿';
  },

  commentStatusLabel(status) {
    const map = { waiting: '待审核', approved: '已通过', spam: '垃圾' };
    return map[status] || status;
  },

  mediaIcon(name) {
    const icons = {
      copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
      trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>',
    };
    return icons[name] || '';
  },

  mediaDisplayName(filename) {
    if (!filename) return '未命名';
    const base = String(filename).split('/').pop() || filename;
    return base.length > 28 ? `${base.slice(0, 26)}…` : base;
  },

  renderPostMobileCard(p, trashed = false) {
    const date = trashed
      ? (p.deleted_at || '').slice(0, 16).replace('T', ' ')
      : (p.published_at || p.created_at || '').slice(0, 10);
    if (trashed) {
      return `<article class="admin-mobile-card">
      <div class="admin-mobile-card-top">
        <span class="admin-mobile-card-id">#${p.id}</span>
        <span class="status status-${p.status}">${this.postStatusLabel(p.status)}</span>
      </div>
      <div class="admin-mobile-card-title">${this.esc(p.title || '(无标题)')}</div>
      <div class="admin-mobile-card-meta">删除于 ${date || '—'}</div>
      <div class="admin-mobile-card-actions">
        <button type="button" class="btn sm primary" onclick="App.restorePost(${p.id})">恢复</button>
        <button type="button" class="btn sm danger" onclick="App.permanentDeletePost(${p.id})">永久删除</button>
      </div>
    </article>`;
    }
    return `<article class="admin-mobile-card">
      <div class="admin-mobile-card-top">
        <span class="admin-mobile-card-id">#${p.id}</span>
        <div class="admin-mobile-card-badges">
          ${p.is_sticky ? '<span class="status status-published">置顶</span>' : ''}
          <span class="status status-${p.status}">${this.postStatusLabel(p.status)}</span>
        </div>
      </div>
      <a href="javascript:;" class="admin-mobile-card-title post-title-link" onclick="App.previewPost(${p.id})">${this.esc(p.title || '(无标题)')}</a>
      <div class="admin-mobile-card-meta">${date}</div>
      <div class="admin-mobile-card-actions">
        <button type="button" class="btn sm" onclick="App.toggleSticky(${p.id}, ${p.is_sticky ? 0 : 1})">${p.is_sticky ? '取消置顶' : '置顶'}</button>
        <button type="button" class="btn sm" onclick="App.previewPost(${p.id})">预览</button>
        <a class="btn sm" href="/admin/write?id=${p.id}">编辑</a>
        <button type="button" class="btn sm danger" onclick="App.delPost(${p.id})">删除</button>
      </div>
    </article>`;
  },

  renderPageMobileCard(p, pageUrl) {
    return `<article class="admin-mobile-card">
      <div class="admin-mobile-card-top">
        <span class="admin-mobile-card-id">#${p.id}</span>
        <span class="status status-${p.status}">${this.postStatusLabel(p.status)}</span>
      </div>
      <div class="admin-mobile-card-title">${this.esc(p.title)}</div>
      <div class="admin-mobile-card-meta">排序 ${p.sort_order ?? 0} · <a href="${this.esc(pageUrl)}" target="_blank" rel="noopener">查看页面</a></div>
      <div class="admin-mobile-card-actions">
        <a class="btn sm" href="/admin/pages/write?id=${p.id}">编辑</a>
        <button type="button" class="btn sm danger" onclick="App.delPost(${p.id},'pages')">删除</button>
      </div>
    </article>`;
  },

  renderCategoryMobileCard(c, parentName) {
    const indent = c.depth ? 'admin-mobile-card-indent' : '';
    return `<article class="admin-mobile-card ${indent}">
      <div class="admin-mobile-card-top">
        <span class="admin-mobile-card-id">${c.depth ? '子分类' : '分类'}</span>
        <span class="admin-mobile-card-meta">${c.post_count} 篇 · 排序 ${c.sort_order}</span>
      </div>
      <div class="admin-mobile-card-title">${this.esc(c.name)}</div>
      <div class="admin-mobile-card-meta">${this.esc(c.slug)}${parentName ? ` · 父级：${this.esc(parentName)}` : ''}</div>
      <div class="admin-mobile-card-actions">
        <span class="admin-mobile-sort-btns">
          <button type="button" class="btn sm" title="上移" onclick="App.moveCategory(${c.id},'up')">↑</button>
          <button type="button" class="btn sm" title="下移" onclick="App.moveCategory(${c.id},'down')">↓</button>
        </span>
        <button type="button" class="btn sm" onclick="App.openCategoryModal(${c.id})">编辑</button>
        <button type="button" class="btn sm danger" onclick="App.delCategory(${c.id})">删除</button>
      </div>
    </article>`;
  },

  renderCommentMobileCard(c) {
    const postLabel = c.post_title ? this.esc(c.post_title) : `#${c.post_id}`;
    return `<article class="admin-mobile-card">
      <div class="admin-mobile-card-top">
        <span class="admin-mobile-card-id">${this.esc(c.author)}</span>
        <span class="status status-${c.status}">${this.commentStatusLabel(c.status)}</span>
      </div>
      <div class="admin-mobile-card-body">${this.esc(c.content.slice(0, 120))}${c.content.length > 120 ? '…' : ''}</div>
      <div class="admin-mobile-card-meta">文章：${postLabel}</div>
      <div class="admin-mobile-card-actions">
        ${c.status === 'waiting' ? `<button type="button" class="btn sm" onclick="App.setCommentStatus(${c.id},'approved')">通过</button>` : ''}
        <button type="button" class="btn sm" onclick="App.setCommentStatus(${c.id},'spam')">垃圾</button>
        <button type="button" class="btn sm danger" onclick="App.delComment(${c.id})">删除</button>
      </div>
    </article>`;
  },

  renderCommentTableRow(c) {
    const postLabel = c.post_title ? this.esc(c.post_title) : `文章 #${c.post_id}`;
    return `<tr>
      <td>${this.esc(c.author)}</td>
      <td>${this.esc(c.content.slice(0, 80))}${c.content.length > 80 ? '…' : ''}</td>
      <td title="${this.esc(c.post_title || '')}">${postLabel}</td>
      <td><span class="status status-${c.status}">${this.commentStatusLabel(c.status)}</span></td>
      <td class="col-actions">
        ${c.status === 'waiting' ? `<button type="button" class="btn sm" onclick="App.setCommentStatus(${c.id},'approved')">通过</button>` : ''}
        <button type="button" class="btn sm" onclick="App.setCommentStatus(${c.id},'spam')">垃圾</button>
        <button type="button" class="btn sm danger" onclick="App.delComment(${c.id})">删除</button>
      </td>
    </tr>`;
  },

  renderAttachmentMobileCard(m, i) {
    const sourceLabel = m.source === 'github' ? 'GitHub' : 'R2';
    const date = (m.created_at && m.created_at !== new Date(0).toISOString())
      ? m.created_at.slice(0, 16).replace('T', ' ')
      : '—';
    return `<article class="admin-mobile-card attachment-mobile-card">
      <div class="attachment-mobile-head">
        ${this.attachmentIcon(m.filename)}
        <div class="attachment-file-meta">
          <div class="admin-mobile-card-title" title="${this.esc(m.filename)}">${this.esc(this.attachmentDisplayName(m.filename))}</div>
          <div class="attachment-file-mime">${this.esc(m.mime_type || '—')}</div>
        </div>
      </div>
      <div class="attachment-mobile-meta">
        <span>${this.formatBytes(m.size_bytes)}</span>
        <span class="source-badge ${m.source}">${sourceLabel}</span>
        <span>${date}</span>
      </div>
      <div class="admin-mobile-card-actions attachment-mobile-actions">
        <button type="button" class="btn sm" title="复制链接" data-copy-url="${this.escAttr(m.url)}" onclick="App.copyMediaUrl(this.dataset.copyUrl)">复制</button>
        <a class="btn sm" href="${this.esc(m.url)}" target="_blank" rel="noopener">打开</a>
        <button type="button" class="btn sm danger" onclick="App.deleteAttachmentByIndex(${i})">删除</button>
      </div>
    </article>`;
  },

  renderSliderPreview(url) {
    const imageUrl = String(url || '').trim();
    if (!imageUrl) {
      return `<div class="slider-preview slider-preview-empty"><span>暂无预览</span></div>`;
    }
    return `<div class="slider-preview"><img src="${this.escAttr(imageUrl)}" alt="" loading="lazy"></div>`;
  },

  renderSliderRow(sl = {}, idx = 0) {
    const image = sl.image || '';
    return `<article class="slider-row" data-idx="${idx}">
      <div class="slider-row-head">
        <span class="slider-row-index">幻灯片 ${idx + 1}</span>
        <button type="button" class="btn sm danger" onclick="App.removeSliderRowEl(this)">删除</button>
      </div>
      <div class="slider-row-body">
        <div class="slider-preview-col">${this.renderSliderPreview(image)}</div>
        <div class="slider-fields-col">
          <label class="form-label">图片 URL</label>
          <div class="img-field">
            <input class="form-control slider-img" value="${this.esc(image)}" placeholder="https://..." oninput="App.updateSliderPreview(this)">
            ${this.imageFieldActions('', 'slider-img', '')}
          </div>
          <div class="slider-meta-grid">
            <div>
              <label class="form-label">链接</label>
              <input class="form-control slider-link" value="${this.esc(sl.link || '')}" placeholder="/ 或文章地址">
            </div>
            <div>
              <label class="form-label">说明</label>
              <input class="form-control slider-alt" value="${this.esc(sl.alt || '')}" placeholder="可选">
            </div>
          </div>
        </div>
      </div>
    </article>`;
  },

  updateSliderPreview(input, url) {
    const row = input?.closest?.('.slider-row');
    if (!row) return;
    const col = row.querySelector('.slider-preview-col');
    if (!col) return;
    const imageUrl = (url ?? input.value ?? '').trim();
    col.innerHTML = this.renderSliderPreview(imageUrl);
  },

  removeSliderRowEl(btn) {
    btn.closest('.slider-row')?.remove();
  },

  renderStorageProviderBlock(opts) {
    const {
      title,
      status,
      statusOk,
      imageCount,
      imageSize,
      attachmentCount,
      attachmentSize,
      imageLink,
      attachmentLink,
    } = opts;
    const statusClass = statusOk ? 'ok' : 'off';
    const fmtCount = (n, enabled) => (enabled ? `${n} 个` : '—');
    const fmtSize = (n, enabled) => (enabled ? this.formatBytes(n) : '—');
    const enabled = statusOk;
    return `<article class="storage-block card">
      <div class="storage-block-head">
        <h3 class="storage-block-title">${this.esc(title)}</h3>
        <span class="storage-status ${statusClass}">${this.esc(status)}</span>
      </div>
      <div class="storage-block-rows">
        <div class="storage-block-row">
          <span class="storage-type">图片</span>
          <span class="storage-count">${fmtCount(imageCount, enabled)}</span>
          <span class="storage-size">${fmtSize(imageSize, enabled)}</span>
        </div>
        <div class="storage-block-row">
          <span class="storage-type">附件</span>
          <span class="storage-count">${fmtCount(attachmentCount, enabled)}</span>
          <span class="storage-size">${fmtSize(attachmentSize, enabled)}</span>
        </div>
      </div>
      ${enabled ? `<div class="storage-block-foot">
        ${imageLink ? `<a href="${imageLink}">管理图片</a>` : ''}
        ${imageLink && attachmentLink ? '<span class="storage-foot-divider">·</span>' : ''}
        ${attachmentLink ? `<a href="${attachmentLink}">管理附件</a>` : ''}
      </div>` : ''}
    </article>`;
  },

  renderSimpleMobileCard(title, meta, actionsHtml) {
    return `<article class="admin-mobile-card">
      <div class="admin-mobile-card-title">${title}</div>
      ${meta ? `<div class="admin-mobile-card-meta">${meta}</div>` : ''}
      ${actionsHtml ? `<div class="admin-mobile-card-actions">${actionsHtml}</div>` : ''}
    </article>`;
  },

  stripMarkdown(md) {
    return (md || '')
      .replace(/```[\s\S]*?```/g, ' ')
      .replace(/`[^`]+`/g, ' ')
      .replace(/!\[[^\]]*\]\([^)]+\)/g, ' ')
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/^#{1,6}\s+/gm, '')
      .replace(/^\s*[-*+]\s+/gm, '')
      .replace(/^\s*\d+\.\s+/gm, '')
      .replace(/^\s*>\s?/gm, '')
      .replace(/[*_~>|]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  },

  extractPlainBlocks(md) {
    return (md || '')
      .replace(/```[\s\S]*?```/g, '')
      .split(/\n\s*\n/)
      .map((block) => this.stripMarkdown(block))
      .filter((block) => block.length >= 8);
  },

  truncateText(text, maxLen) {
    const t = (text || '').trim();
    if (!t) return '';
    if (t.length <= maxLen) return t;
    const cut = t.slice(0, maxLen);
    const punc = Math.max(
      cut.lastIndexOf('。'), cut.lastIndexOf('！'), cut.lastIndexOf('？'),
      cut.lastIndexOf('；'), cut.lastIndexOf('.'), cut.lastIndexOf('!'),
      cut.lastIndexOf('?'), cut.lastIndexOf(' '),
    );
    const end = punc > maxLen * 0.45 ? punc + (cut[punc] === ' ' ? 0 : 1) : maxLen;
    return cut.slice(0, end).trim() + '…';
  },

  extractHeadings(md, max = 8) {
    const headings = [];
    const re = /^#{1,6}\s+(.+)$/gm;
    let match;
    while ((match = re.exec(md || '')) && headings.length < max) {
      const heading = this.stripMarkdown(match[1]).trim();
      if (heading && heading.length <= 32) headings.push(heading);
    }
    return headings;
  },

  splitMetaWords(text) {
    return (text || '')
      .split(/[\s,，、|/\\\-—·]+/)
      .map((w) => w.trim())
      .filter((w) => w.length >= 2 && w.length <= 16);
  },

  uniqueMetaList(items, max) {
    const seen = new Set();
    const out = [];
    for (const item of items) {
      const key = item.toLowerCase();
      if (!item || seen.has(key)) continue;
      seen.add(key);
      out.push(item);
      if (out.length >= max) break;
    }
    return out;
  },

  extractExcerptFromContent(content, title, maxLen = 200) {
    const blocks = this.extractPlainBlocks(content);
    const text = blocks[0] || this.stripMarkdown(content) || title.trim();
    return this.truncateText(text, maxLen);
  },

  extractTagsFromContent(content, title) {
    const inline = (content || '').match(/(?:^|\n)(?:tags?|标签)[：:]\s*(.+)$/im);
    if (inline?.[1]) return inline[1].trim();

    const headings = this.extractHeadings(content, 6);
    const h2h3 = headings.slice(0, 4);
    const titleParts = this.splitMetaWords(title).slice(0, 2);
    const bold = [...(content || '').matchAll(/\*\*([^*]{2,20})\*\*/g)].map((m) => m[1].trim());
    return this.uniqueMetaList([...titleParts, ...h2h3, ...bold], 6).join(', ');
  },

  extractKeywordsFromContent(content, title) {
    const inline = (content || '').match(/(?:^|\n)(?:keywords?|关键词)[：:]\s*(.+)$/im);
    if (inline?.[1]) return inline[1].trim();

    const headings = this.extractHeadings(content, 8);
    const titleParts = this.splitMetaWords(title);
    const enWords = [...((content || '').match(/[A-Za-z][A-Za-z0-9+.#-]{2,}/g) || [])];
    const bold = [...(content || '').matchAll(/\*\*([^*]{2,24})\*\*/g)].map((m) => m[1].trim());
    return this.uniqueMetaList([...titleParts, ...headings, ...enWords, ...bold], 10).join(', ');
  },

  fillWriteMeta(field = 'all', prefix = 'w') {
    const content = document.getElementById(`${prefix}-content`)?.value || '';
    const title = document.getElementById(`${prefix}-title`)?.value || '';
    if (!content.trim() && !title.trim()) {
      this.toast('请先填写标题或正文');
      return;
    }

    const set = (id, val) => {
      const el = document.getElementById(id);
      if (el && val) el.value = val;
    };

    if (field === 'all' || field === 'excerpt' || field === 'summary') {
      set(`${prefix}-excerpt`, this.extractExcerptFromContent(content, title, 200));
    }
    if (field === 'all' || field === 'seo' || field === 'summary') {
      set(`${prefix}-seo`, this.extractExcerptFromContent(content, title, 160));
    }
    if (prefix === 'w') {
      if (field === 'all' || field === 'tags') {
        set('w-tags', this.extractTagsFromContent(content, title));
      }
      if (field === 'all' || field === 'keywords') {
        set('w-keywords', this.extractKeywordsFromContent(content, title));
      }
    }

    const labels = {
      all: '已从正文提取',
      tags: '标签已提取',
      keywords: '关键词已提取',
      excerpt: '摘要已提取',
      summary: '摘要与 SEO 已提取',
      seo: 'SEO 描述已提取',
    };
    this.toast(labels[field] || '已提取');
  },

  showLogin() {
    document.body.classList.remove('auth-loading');
    document.getElementById('login-screen').classList.remove('hidden');
    document.getElementById('app').classList.add('hidden');
    if (this._adminLoginCaptcha) this.loadLoginCaptcha();
  },

  showApp() {
    document.body.classList.remove('auth-loading');
    document.getElementById('login-screen').classList.add('hidden');
    document.getElementById('app').classList.remove('hidden');
    const pass = document.getElementById('login-pass');
    const captchaAns = document.getElementById('login-captcha-answer');
    if (pass) pass.value = '';
    if (captchaAns) captchaAns.value = '';
    this.bindMobileNav();
  },

  isMobileNav() {
    return window.matchMedia('(max-width: 900px)').matches;
  },

  openSidebar() {
    if (!this.isMobileNav()) return;
    document.getElementById('app')?.classList.add('sidebar-open');
    document.body.classList.add('sidebar-open');
    const btn = document.getElementById('menu-toggle');
    if (btn) btn.setAttribute('aria-expanded', 'true');
  },

  closeSidebar() {
    document.getElementById('app')?.classList.remove('sidebar-open');
    document.body.classList.remove('sidebar-open');
    const btn = document.getElementById('menu-toggle');
    if (btn) btn.setAttribute('aria-expanded', 'false');
  },

  toggleSidebar() {
    const app = document.getElementById('app');
    if (app?.classList.contains('sidebar-open')) this.closeSidebar();
    else this.openSidebar();
  },

  bindMobileNav() {
    if (this._mobileNavBound) return;
    this._mobileNavBound = true;

    document.getElementById('menu-toggle')?.addEventListener('click', () => this.toggleSidebar());
    document.getElementById('sidebar-close')?.addEventListener('click', () => this.closeSidebar());
    document.getElementById('sidebar-backdrop')?.addEventListener('click', () => this.closeSidebar());

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') this.closeSidebar();
    });

    window.addEventListener('resize', () => {
      if (!this.isMobileNav()) this.closeSidebar();
    });
  },

  async login() {
    const username = document.getElementById('login-user').value;
    const password = document.getElementById('login-pass').value;
    const errEl = document.getElementById('login-error');
    try {
      const body = { username, password, admin: true };
      if (this._adminLoginCaptcha) {
        body.captcha_token = document.getElementById('login-captcha-token')?.value || '';
        body.captcha_answer = document.getElementById('login-captcha-answer')?.value || '';
      }
      const data = await this.api('/auth/login', { method: 'POST', body: JSON.stringify(body) });
      this.state.user = data.user;
      this._authReady = true;
      this.showApp();
      document.getElementById('user-name').textContent = data.user.username;
      const route = this.parseRoute();
      await this.renderPage(route.page, route);
    } catch (e) {
      errEl.textContent = e.message;
      errEl.classList.remove('hidden');
      if (this._adminLoginCaptcha) this.loadLoginCaptcha();
    }
  },

  async loadLoginCaptcha() {
    const wrap = document.getElementById('login-captcha-wrap');
    const qEl = document.getElementById('login-captcha-q');
    const tokenEl = document.getElementById('login-captcha-token');
    const ansEl = document.getElementById('login-captcha-answer');
    if (!wrap || !qEl || !tokenEl) return;
    qEl.textContent = '加载中…';
    try {
      const data = await fetch('/api/captcha').then((r) => r.json());
      tokenEl.value = data.token || '';
      qEl.textContent = data.question || '验证码';
      if (ansEl) ansEl.value = '';
    } catch {
      qEl.textContent = '验证码加载失败';
    }
    if (!this._loginCaptchaBound) {
      this._loginCaptchaBound = true;
      document.getElementById('login-captcha-refresh')?.addEventListener('click', (e) => {
        e.preventDefault();
        this.loadLoginCaptcha();
      });
    }
  },

  async register() {
    const errEl = document.getElementById('login-error');
    errEl.classList.add('hidden');
    try {
      const data = await this.api('/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          username: document.getElementById('reg-user').value,
          password: document.getElementById('reg-pass').value,
          email: document.getElementById('reg-email').value,
        }),
      });
      this.state.user = data.user;
      errEl.textContent = '注册成功！您当前是「订阅者」，可以评论。如需发文请联系管理员将角色改为「编辑」。';
      errEl.classList.remove('hidden');
      errEl.classList.remove('error');
      if (['administrator', 'editor'].includes(data.user.role)) {
        this._authReady = true;
        this.showApp();
        document.getElementById('user-name').textContent = data.user.username;
        this.renderPage('dashboard', this.parseRoute());
      }
    } catch (e) {
      errEl.textContent = e.message;
      errEl.classList.remove('hidden');
      errEl.classList.add('error');
    }
  },

  toggleLoginRegister(showRegister) {
    const regBox = document.getElementById('register-box');
    const loginFields = document.getElementById('login-fields');
    const switchWrap = document.getElementById('login-switch-wrap');
    if (!regBox || !loginFields) return;
    const showReg = showRegister === true ? true : showRegister === false ? false : regBox.classList.contains('hidden');
    regBox.classList.toggle('hidden', !showReg);
    loginFields.classList.toggle('hidden', showReg);
    if (switchWrap) switchWrap.classList.toggle('hidden', showReg);
    const errEl = document.getElementById('login-error');
    if (errEl) errEl.classList.add('hidden');
  },

  async loadAuthConfig() {
    try {
      const data = await fetch('/api/auth/config').then((r) => r.json());
      this._adminLoginCaptcha = !!data.admin_login_captcha;
      const captchaWrap = document.getElementById('login-captcha-wrap');
      if (captchaWrap) {
        captchaWrap.classList.toggle('hidden', !this._adminLoginCaptcha);
        if (this._adminLoginCaptcha) this.loadLoginCaptcha();
      }
      if (data.allow_registration) {
        document.getElementById('login-switch-wrap')?.classList.remove('hidden');
      }
      if (new URLSearchParams(location.search).get('register') === '1' && data.allow_registration) {
        this.toggleLoginRegister(true);
      }
    } catch (_) {}
  },

  async logout() {
    await this.api('/auth/logout', { method: 'POST' });
    this.state.user = null;
    this.showLogin();
  },

  renderSettingsShell(tab) {
    const tabs = this.SETTINGS_TABS.map((t) =>
      `<a href="${this.url('settings', { tab: t.id })}" class="tab-btn ${t.id === tab ? 'active' : ''}" role="tab">${t.label}</a>`
    ).join('');
    return `<div class="page-head">
        <h1>设置</h1>
        <p class="page-desc">站点配置、外观与用户管理</p>
      </div>
      <div class="tabs-bar settings-tabs-bar" role="tablist">${tabs}</div>
      <div id="settings-panel" class="tab-panel"></div>`;
  },

  setTab(html) {
    const panel = document.getElementById('settings-panel');
    if (panel) panel.innerHTML = html;
  },

  bindSettingsTabs() {},

  async pageSettings(tab = 'general') {
    tab = tab || 'general';
    this._settingsTab = tab;
    this.setNavActive('settings');
    const tabMeta = this.SETTINGS_TABS.find((t) => t.id === tab);
    this.setPageTitle('settings', tabMeta?.label);
    this.setMain(this.renderSettingsShell(tab));
    const loaders = {
      general: () => this.tabGeneral(),
      comments: () => this.tabComments(),
      captcha: () => this.tabCaptcha(),
      image: () => this.tabImage(),
      storage: () => this.tabStorage(),
      routes: () => this.tabRoutes(),
      widgets: () => this.tabWidgets(),
      cache: () => this.tabCache(),
      themes: () => this.tabThemes(),
      users: () => this.tabUsers(),
      backup: () => this.tabBackup(),
      account: () => this.tabAccount(),
    };
    await (loaders[tab] || loaders.general)();
  },

  async refreshBadge() {
    try {
      const s = await this.api('/admin/dashboard');
      const b = document.getElementById('badge-comments');
      if (s.pendingComments > 0) {
        b.textContent = s.pendingComments;
        b.classList.remove('hidden');
      } else b.classList.add('hidden');
    } catch {}
  },

  setMain(html) {
    document.getElementById('main').innerHTML = html;
  },

  async pageDashboard() {
    this.setPageTitle('dashboard');
    const s = await this.api('/admin/dashboard');
    this.setMain(`
      <div class="page-head">
        <h1>控制台</h1>
        <p class="page-desc">欢迎回来，这是站点内容概览</p>
      </div>
      <div class="stats-grid">
        <div class="stat-card"><div class="stat-value">${s.posts}</div><div class="stat-label">文章</div></div>
        <div class="stat-card"><div class="stat-value">${s.pages}</div><div class="stat-label">独立页面</div></div>
        <div class="stat-card ${s.pendingComments ? 'warn' : ''}"><div class="stat-value">${s.pendingComments}</div><div class="stat-label">待审核评论</div></div>
        <div class="stat-card"><div class="stat-value">${s.categories}</div><div class="stat-label">分类</div></div>
        <div class="stat-card"><div class="stat-value">${s.tags}</div><div class="stat-label">标签</div></div>
        <div class="stat-card highlight"><div class="stat-value">${s.users ?? 1}</div><div class="stat-label">用户</div></div>
      </div>
      <div class="card">
        <div class="card-title">快捷操作</div>
        <ul class="quick-links">
          <li><a href="/admin/write">撰写新文章</a></li>
          <li><a href="/admin/comments">管理评论${s.pendingComments ? ` (${s.pendingComments} 待审核)` : ''}</a></li>
          <li><a href="/admin/categories">管理分类</a></li>
          <li><a href="/admin/settings/general">站点设置</a></li>
          <li><a href="/" target="_blank" rel="noopener">查看站点 →</a></li>
        </ul>
      </div>`);
  },

  renderWriteEditor(textareaId, previewId, content, placeholder = '开始撰写正文…') {
    return `<div class="write-editor-wrap mode-edit" data-editor="${textareaId}" data-preview="${previewId}">
      <div class="write-editor-head">
        <div class="write-editor-tabs">
          <button type="button" class="tab-btn active" data-editor-mode="edit">编辑</button>
          <button type="button" class="tab-btn" data-editor-mode="preview">预览</button>
          <button type="button" class="tab-btn write-split-btn" data-editor-mode="split" title="左右分屏">分屏</button>
        </div>
        <div class="write-editor-meta">
          <span class="write-editor-count" id="${textareaId}-stats">0 字</span>
          <button type="button" class="btn-text write-fullscreen-btn" title="全屏编辑">全屏</button>
        </div>
      </div>
      ${this.renderMdToolbar(textareaId)}
      <div class="write-editor-pane">
        <textarea class="write-body" id="${textareaId}" placeholder="${this.esc(placeholder)}">${content}</textarea>
        <div class="write-preview" id="${previewId}" hidden></div>
      </div>
      <p class="form-hint write-editor-foot">支持 Markdown · 工具栏「上传」或拖放文件：图片插入预览，PDF/压缩包等插入下载链接 · ⌘B 粗体 · ⌘I 斜体 · ⌘K 链接</p>
    </div>`;
  },

  renderMdToolbar(textareaId) {
    const upload = `App.uploadFileToEditor('${textareaId}', this)`;
    const library = `App.pickImageForEditor('${textareaId}')`;
    return `<div class="md-toolbar" role="toolbar" aria-label="Markdown 工具栏">
      <div class="md-toolbar-group">
        <button type="button" class="md-tool md-tool-compact" data-md="bold" title="粗体 (⌘B)"><strong>B</strong></button>
        <button type="button" class="md-tool md-tool-compact" data-md="italic" title="斜体 (⌘I)"><em>I</em></button>
        <button type="button" class="md-tool md-tool-compact" data-md="strike" title="删除线"><s>S</s></button>
        <button type="button" class="md-tool md-tool-compact md-tool-mono" data-md="code" title="行内代码">&lt;/&gt;</button>
      </div>
      <span class="md-toolbar-divider" aria-hidden="true"></span>
      <div class="md-toolbar-group">
        <button type="button" class="md-tool md-tool-compact" data-md="h2" title="二级标题">H2</button>
        <button type="button" class="md-tool md-tool-compact" data-md="h3" title="三级标题">H3</button>
        <button type="button" class="md-tool md-tool-compact" data-md="h4" title="四级标题">H4</button>
      </div>
      <span class="md-toolbar-divider" aria-hidden="true"></span>
      <div class="md-toolbar-group">
        <button type="button" class="md-tool" data-md="quote" title="引用">引用</button>
        <button type="button" class="md-tool" data-md="ul" title="无序列表">无序列表</button>
        <button type="button" class="md-tool" data-md="ol" title="有序列表">有序列表</button>
        <button type="button" class="md-tool" data-md="hr" title="分隔线">分隔线</button>
      </div>
      <span class="md-toolbar-divider" aria-hidden="true"></span>
      <div class="md-toolbar-group">
        <button type="button" class="md-tool" data-md="link" title="链接 (⌘K)">链接</button>
        <label class="md-tool" title="上传图片或附件（PDF、压缩包等，自动识别）"><span>上传</span><input type="file" hidden onchange="${upload}"></label>
        <button type="button" class="md-tool" data-md="library" title="从媒体库插入" onclick="${library}">媒体库</button>
        <button type="button" class="md-tool md-tool-compact" data-md="codeblock" title="代码块">{ }</button>
      </div>
    </div>`;
  },

  bindWriteEditor(textareaId, previewId) {
    const wrap = document.querySelector(`[data-editor="${textareaId}"]`);
    if (!wrap) return;
    wrap.querySelectorAll('[data-editor-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.setWriteEditorMode(textareaId, previewId, btn.dataset.editorMode);
      });
    });
    wrap.querySelector('.write-fullscreen-btn')?.addEventListener('click', () => {
      this.toggleEditorFullscreen(textareaId);
    });
    this.bindMdToolbar(textareaId);
    this.bindEditorStats(textareaId);
    this.bindEditorShortcuts(textareaId);
    this.bindEditorPaste(textareaId);
    this.bindEditorLivePreview(textareaId, previewId);
  },

  bindEditorLivePreview(textareaId, previewId) {
    const ta = document.getElementById(textareaId);
    if (!ta || ta.dataset.previewBound) return;
    ta.dataset.previewBound = '1';
    let timer = null;
    ta.addEventListener('input', () => {
      const wrap = ta.closest('.write-editor-wrap');
      if (!wrap?.classList.contains('mode-split') && !wrap?.classList.contains('mode-preview')) return;
      clearTimeout(timer);
      timer = setTimeout(() => this.updateWritePreview(textareaId, previewId), 350);
    });
  },

  bindMdToolbar(textareaId) {
    const wrap = document.querySelector(`[data-editor="${textareaId}"]`);
    const bar = wrap?.querySelector('.md-toolbar');
    if (!bar || bar.dataset.bound) return;
    bar.dataset.bound = '1';
    bar.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-md]');
      if (!btn) return;
      e.preventDefault();
      this.runMdAction(textareaId, btn.dataset.md);
    });
  },

  bindEditorStats(textareaId) {
    const ta = document.getElementById(textareaId);
    const stats = document.getElementById(`${textareaId}-stats`);
    if (!ta || !stats) return;
    const update = () => {
      const text = ta.value || '';
      const chars = text.replace(/\s/g, '').length;
      const words = text.trim() ? text.trim().split(/\s+/).length : 0;
      const lines = text ? text.split('\n').length : 0;
      stats.textContent = `${chars} 字 · ${words} 词 · ${lines} 行`;
    };
    ta.addEventListener('input', update);
    update();
  },

  bindEditorShortcuts(textareaId) {
    const ta = document.getElementById(textareaId);
    if (!ta || ta.dataset.shortcutBound) return;
    ta.dataset.shortcutBound = '1';
    ta.addEventListener('keydown', (e) => {
      if (!(e.metaKey || e.ctrlKey)) return;
      const key = e.key.toLowerCase();
      if (key === 'b') { e.preventDefault(); this.runMdAction(textareaId, 'bold'); }
      else if (key === 'i') { e.preventDefault(); this.runMdAction(textareaId, 'italic'); }
      else if (key === 'k') { e.preventDefault(); this.runMdAction(textareaId, 'link'); }
    });
  },

  runMdAction(textareaId, action) {
    switch (action) {
      case 'bold': return this.mdWrap(textareaId, '**', '**', '粗体');
      case 'italic': return this.mdWrap(textareaId, '*', '*', '斜体');
      case 'strike': return this.mdWrap(textareaId, '~~', '~~', '删除线');
      case 'code': return this.mdWrap(textareaId, '`', '`', 'code');
      case 'h2': return this.mdLinePrefix(textareaId, '## ');
      case 'h3': return this.mdLinePrefix(textareaId, '### ');
      case 'h4': return this.mdLinePrefix(textareaId, '#### ');
      case 'quote': return this.mdLinePrefix(textareaId, '> ');
      case 'ul': return this.mdLinePrefix(textareaId, '- ');
      case 'ol': return this.mdLinePrefix(textareaId, '1. ', true);
      case 'hr': return this.mdInsert(textareaId, '\n\n---\n\n');
      case 'link': return this.mdInsertLink(textareaId);
      case 'library': return this.pickImageForEditor(textareaId);
      case 'codeblock': return this.insertCodeBlock(textareaId);
      default: return undefined;
    }
  },

  mdInsert(textareaId, text) {
    const ta = document.getElementById(textareaId);
    if (!ta) return;
    const start = ta.selectionStart ?? ta.value.length;
    const end = ta.selectionEnd ?? start;
    ta.value = ta.value.slice(0, start) + text + ta.value.slice(end);
    ta.focus();
    ta.selectionStart = ta.selectionEnd = start + text.length;
    ta.dispatchEvent(new Event('input', { bubbles: true }));
  },

  mdWrap(textareaId, before, after, placeholder = '') {
    const ta = document.getElementById(textareaId);
    if (!ta) return;
    const start = ta.selectionStart ?? 0;
    const end = ta.selectionEnd ?? start;
    const selected = ta.value.slice(start, end) || placeholder;
    const replacement = before + selected + after;
    ta.value = ta.value.slice(0, start) + replacement + ta.value.slice(end);
    ta.focus();
    ta.selectionStart = start + before.length;
    ta.selectionEnd = start + before.length + selected.length;
    ta.dispatchEvent(new Event('input', { bubbles: true }));
  },

  mdLinePrefix(textareaId, prefix, numbered = false) {
    const ta = document.getElementById(textareaId);
    if (!ta) return;
    const val = ta.value;
    let start = ta.selectionStart ?? 0;
    let end = ta.selectionEnd ?? start;
    if (start === end) {
      start = val.lastIndexOf('\n', start - 1) + 1;
      end = val.indexOf('\n', end);
      if (end === -1) end = val.length;
    }
    const block = val.slice(start, end);
    const lines = block.split('\n');
    const next = lines.map((line, i) => {
      const trimmed = line.replace(/^(\s*)(#{1,6}\s+|>\s+|[-*+]\s+|\d+\.\s+)/, '$1');
      const p = numbered ? `${i + 1}. ` : prefix;
      return p + trimmed;
    }).join('\n');
    ta.value = val.slice(0, start) + next + val.slice(end);
    ta.focus();
    ta.selectionStart = start;
    ta.selectionEnd = start + next.length;
    ta.dispatchEvent(new Event('input', { bubbles: true }));
  },

  mdInsertLink(textareaId) {
    const ta = document.getElementById(textareaId);
    if (!ta) return;
    const url = window.prompt('链接地址', 'https://');
    if (!url) return;
    const start = ta.selectionStart ?? 0;
    const end = ta.selectionEnd ?? start;
    const label = ta.value.slice(start, end) || '链接文字';
    this.mdInsert(textareaId, `[${label}](${url})`);
  },

  pickImageForEditor(textareaId) {
    this._imagePickTarget = { mode: 'editor', textareaId };
    this.openImagePickerModal('all');
  },

  uploadFileToEditor(textareaId, input) {
    const file = input?.files?.[0];
    input.value = '';
    if (!file) return;
    const ta = document.getElementById(textareaId);
    if (!ta) return;
    if (file.type.startsWith('image/')) {
      this.pasteUploadImage(ta, file);
    } else {
      this.pasteUploadAttachment(ta, file);
    }
  },

  uploadImageToEditor(textareaId, input) {
    this.uploadFileToEditor(textareaId, input);
  },

  uploadAttachmentToEditor(textareaId, input) {
    this.uploadFileToEditor(textareaId, input);
  },

  toggleEditorFullscreen(textareaId) {
    const wrap = document.querySelector(`[data-editor="${textareaId}"]`);
    if (!wrap) return;
    const on = wrap.classList.toggle('is-fullscreen');
    document.body.classList.toggle('editor-fullscreen', on);
    wrap.querySelector('.write-fullscreen-btn').textContent = on ? '退出全屏' : '全屏';
  },

  async pageWrite(id) {
    this.setPageTitle('write', id ? '编辑文章' : null);
    const [categories, settings] = await Promise.all([
      this.api('/admin/categories'),
      this.api('/admin/settings'),
    ]);
    this.state.categories = categories;
    this.state.settings = settings;

    let post = {
      title: '', slug: '', content: '', excerpt: '', status: 'draft',
      allow_comment: 1, visibility: 'public', is_sticky: 0, tagNames: '', categoryIds: [], seo_description: '',
    };
    if (id) post = await this.api('/admin/posts/' + id);
    this.state.writeId = id ? parseInt(id, 10) : null;
    this.state.writePost = post;

    const tagStr = (post.tags || []).map((t) => t.name).join(', ');
    const kwStr = (post.keywords || []).map((k) => k.name).join(', ');
    const catIds = (post.categories || []).map((c) => c.id);

    const catTree = (parentId, depth = 0) =>
      categories
        .filter((c) => (c.parent_id || null) === parentId)
        .map(
          (c) =>
            `<label class="cat-item" style="padding-left:${depth * 14}px">
            <input type="checkbox" name="cat" value="${c.id}" ${catIds.includes(c.id) ? 'checked' : ''} onchange="App.updateWritePermalink()">
            <span>${this.esc(c.name)}</span>
          </label>${catTree(c.id, depth + 1)}`
        )
        .join('');

    this.setMain(`
      <div class="toolbar">
        <h1>${id ? '编辑文章' : '撰写文章'}</h1>
        <div class="toolbar-actions">
          <a class="btn" href="/admin/posts">← 返回列表</a>
          <a class="btn" href="/admin/import">采集文章</a>
          <button class="btn" onclick="App.saveWrite('draft')">保存草稿</button>
          <button class="btn primary" onclick="App.saveWrite('published')">发布</button>
        </div>
      </div>
      <div class="grid-2">
        <div class="card">
          <input class="write-title" id="w-title" placeholder="标题" value="${this.esc(post.title)}">
          <div class="write-slug">永久链接：<code id="w-permalink">${this.esc(
            this.buildPostUrl(settings.routes, {
              slug: post.slug || String(post.id || '1'),
              id: post.id,
              published_at: post.published_at,
              categories: post.categories || [],
            })
          )}</code>
            <input id="w-slug" value="${this.esc(post.slug)}" placeholder="留空则使用文章 ID" oninput="App.updateWritePermalink()"></div>
          ${this.renderWriteEditor('w-content', 'w-preview', this.esc(post.content), '开始撰写正文…支持 Markdown，可粘贴/拖放图片')}
        </div>
        <div class="write-sidebar">
          <div class="panel panel-quick">
            <button type="button" class="btn sm primary block" onclick="App.fillWriteMeta('all')">一键从正文提取</button>
            <p class="form-hint">自动填充标签、关键词、摘要与 SEO 描述</p>
          </div>
          <div class="panel">
            <h3>发布</h3>
            <div class="panel-field">
              <label for="w-status">状态</label>
              <select id="w-status">
                <option value="draft" ${post.status === 'draft' ? 'selected' : ''}>草稿</option>
                <option value="published" ${post.status === 'published' ? 'selected' : ''}>公开</option>
              </select>
            </div>
            <div class="panel-field">
              <label for="w-visibility">可见性</label>
              <select id="w-visibility">
                <option value="public" ${post.visibility === 'public' ? 'selected' : ''}>公开</option>
                <option value="hidden" ${post.visibility === 'hidden' ? 'selected' : ''}>隐藏</option>
              </select>
            </div>
            <div class="panel-checks">
              <label class="form-check"><input type="checkbox" id="w-comment" ${post.allow_comment ? 'checked' : ''}> 允许评论</label>
              <label class="form-check"><input type="checkbox" id="w-sticky" ${post.is_sticky ? 'checked' : ''}> 置顶文章</label>
            </div>
          </div>
          <div class="panel">
            <h3>分类</h3>
            <div class="cat-tree">${catTree(null)}</div>
          </div>
          <div class="panel">
            <div class="panel-head">
              <h3>标签</h3>
              <button type="button" class="btn sm" onclick="App.fillWriteMeta('tags')">从正文提取</button>
            </div>
            <input id="w-tags" value="${this.esc(tagStr)}" placeholder="多个标签用逗号分隔，如：技术,博客">
            <p class="panel-note">标签用于内容分类，会显示在文章页</p>
          </div>
          <div class="panel">
            <div class="panel-head">
              <h3>关键词</h3>
              <button type="button" class="btn sm" onclick="App.fillWriteMeta('keywords')">从正文提取</button>
            </div>
            <input id="w-keywords" value="${this.esc(kwStr)}" placeholder="多个关键词用逗号分隔，如：Cloudflare,边缘计算">
            <p class="panel-note">SEO 关键词，可聚合为关键词专题页</p>
          </div>
          <div class="panel">
            <h3>Markdown · 代码高亮</h3>
            <p class="form-hint">正文使用围栏代码块并指定语言，前台会自动语法高亮：</p>
            <pre class="md-sample">\`\`\`javascript
console.log('Hello');
\`\`\`</pre>
            <p class="form-hint">常用：<code>javascript</code> <code>typescript</code> <code>python</code> <code>bash</code> <code>json</code> <code>html</code> <code>css</code> <code>sql</code></p>
          </div>
          <div class="panel">
            <div class="panel-head">
              <h3>摘要 / SEO</h3>
              <button type="button" class="btn sm" onclick="App.fillWriteMeta('summary')">从正文提取</button>
            </div>
            <textarea id="w-excerpt" placeholder="文章摘要，留空可由正文自动生成">${this.esc(post.excerpt)}</textarea>
            <div class="panel-head" style="margin-top:.875rem">
              <label>SEO 描述</label>
              <button type="button" class="btn sm" onclick="App.fillWriteMeta('seo')">从正文提取</button>
            </div>
            <textarea id="w-seo" placeholder="搜索引擎摘要，建议 120–160 字">${this.esc(post.seo_description || '')}</textarea>
          </div>
        </div>
      </div>`);
    this.state.writeId = id || null;
    this.bindWriteEditor('w-content', 'w-preview');
    this.applyPendingImport(!id);
  },

  applyPendingImport(enabled) {
    if (!enabled) return;
    const qs = new URLSearchParams(window.location.search);
    if (qs.get('import') !== '1') return;
    try {
      const raw = sessionStorage.getItem('edge_blog_import');
      if (!raw) return;
      const data = JSON.parse(raw);
      sessionStorage.removeItem('edge_blog_import');
      const titleEl = document.getElementById('w-title');
      const contentEl = document.getElementById('w-content');
      const excerptEl = document.getElementById('w-excerpt');
      if (data.title && titleEl) titleEl.value = data.title;
      if (data.content && contentEl) {
        contentEl.value = data.content;
        contentEl.dispatchEvent(new Event('input', { bubbles: true }));
      }
      if (data.excerpt && excerptEl) excerptEl.value = data.excerpt;
      if (data.source_url && contentEl && !contentEl.value.includes(data.source_url)) {
        contentEl.value += `\n\n---\n\n> 原文：[${data.source_url}](${data.source_url})`;
        contentEl.dispatchEvent(new Event('input', { bubbles: true }));
      }
      window.history.replaceState({}, '', '/admin/write');
      this.toast('已填入采集内容，请检查后保存');
    } catch (_) {
      /* ignore invalid import payload */
    }
  },

  async saveWrite(statusOverride) {
    const categoryIds = [...document.querySelectorAll('input[name=cat]:checked')].map((el) => +el.value);
    const status = statusOverride || document.getElementById('w-status').value;
    const title = document.getElementById('w-title').value.trim();
    const isPublish = status === 'published';
    if (isPublish && !title) {
      this.toast('发布前请填写标题');
      document.getElementById('w-title')?.focus();
      return;
    }
    const body = {
      title,
      slug: document.getElementById('w-slug').value.trim(),
      content: document.getElementById('w-content').value,
      excerpt: document.getElementById('w-excerpt').value,
      seo_description: document.getElementById('w-seo').value,
      status,
      visibility: document.getElementById('w-visibility').value,
      allow_comment: document.getElementById('w-comment').checked ? 1 : 0,
      is_sticky: document.getElementById('w-sticky').checked ? 1 : 0,
      tagNames: document.getElementById('w-tags').value,
      keywordNames: document.getElementById('w-keywords').value,
      categoryIds,
      type: 'post',
    };
    try {
      if (this.state.writeId) {
        await this.api('/admin/posts/' + this.state.writeId, { method: 'PUT', body: JSON.stringify(body) });
        this.toast(isPublish ? '已发布' : '保存成功');
        if (isPublish) {
          window.location.href = this.url('posts');
          return;
        }
      } else {
        const p = await this.api('/admin/posts', { method: 'POST', body: JSON.stringify(body) });
        this.toast(isPublish ? '已发布' : '保存成功');
        if (isPublish) {
          window.location.href = this.url('posts');
          return;
        }
        window.location.href = this.url('write', { id: p.id });
        return;
      }
    } catch (e) {
      this.toast(e.message);
    }
  },

  async pagePosts(filters = {}) {
    this.setPageTitle('posts');
    const search = filters.search ?? '';
    const status = filters.status ?? '';
    const category = filters.category ?? '';
    const trashed = Boolean(filters.trashed);
    const page = filters.postsPage ?? filters.page ?? 1;

    const qs = new URLSearchParams({ type: 'post', page: String(page) });
    if (search) qs.set('search', search);
    if (trashed) {
      qs.set('trashed', '1');
    } else {
      if (status) qs.set('status', status);
      if (category) qs.set('category', category);
    }

    const [data, categories] = await Promise.all([
      this.api('/admin/posts?' + qs.toString()),
      trashed ? Promise.resolve([]) : this.api('/admin/categories'),
    ]);

    const tabLink = (params = {}) => {
      const p = { page: 1, ...params };
      if (p.trashed) {
        p.trashed = 1;
        if (search) p.search = search;
      } else {
        if (search) p.search = search;
        if (category) p.category = category;
      }
      return this.url('posts', p);
    };

    const catOptions = categories
      .slice()
      .sort((a, b) => (a.sort_order - b.sort_order) || (a.id - b.id))
      .map((c) => `<option value="${c.id}" ${String(c.id) === String(category) ? 'selected' : ''}>${this.esc(c.name)}</option>`)
      .join('');

    const pager = data.totalPages > 1 ? `
      <div class="toolbar posts-pager" style="margin-top:1rem;justify-content:center;gap:.5rem">
        <button type="button" class="btn sm" ${page <= 1 ? 'disabled' : ''} onclick="App.goPostsPage(${page - 1})">上一页</button>
        <span class="form-hint">第 ${page} / ${data.totalPages} 页 · 共 ${data.total} 篇</span>
        <button type="button" class="btn sm" ${page >= data.totalPages ? 'disabled' : ''} onclick="App.goPostsPage(${page + 1})">下一页</button>
      </div>` : `<p class="form-hint posts-summary">共 ${data.total} 篇${trashed ? '回收站文章' : '文章'}</p>`;

    const emptyMsg = trashed ? '回收站为空' : (search || status || category ? '暂无符合条件的文章' : '暂无文章');

    const filterBar = trashed ? '' : `
      <div class="card posts-filter-bar">
        <div class="posts-filters">
          <input class="form-control" id="posts-search" type="search" placeholder="搜索标题、摘要、正文..." value="${this.esc(search)}">
          <select class="form-control" id="posts-status">
            <option value="" ${status === '' ? 'selected' : ''}>全部状态</option>
            <option value="published" ${status === 'published' ? 'selected' : ''}>已发布</option>
            <option value="draft" ${status === 'draft' ? 'selected' : ''}>草稿</option>
          </select>
          <select class="form-control" id="posts-category">
            <option value="">全部分类</option>
            ${catOptions}
          </select>
          <button type="button" class="btn primary" onclick="App.applyPostsFilter()">搜索</button>
          <button type="button" class="btn" onclick="App.resetPostsFilter()">重置</button>
        </div>
      </div>`;

    const trashSearchBar = trashed ? `
      <div class="card posts-filter-bar">
        <div class="posts-filters">
          <input class="form-control" id="posts-search" type="search" placeholder="搜索回收站中的文章..." value="${this.esc(search)}">
          <button type="button" class="btn primary" onclick="App.applyPostsFilter()">搜索</button>
          <button type="button" class="btn" onclick="App.resetPostsFilter()">重置</button>
        </div>
      </div>` : '';

    const desktopTable = trashed ? `
      <div class="admin-desktop-only card table-wrap"><table class="data-table">
        <thead><tr><th class="col-compact">ID</th><th class="col-title">标题</th><th class="col-compact">原状态</th><th class="col-compact">删除时间</th><th class="col-actions">操作</th></tr></thead>
        <tbody>${data.items.map((p) => `<tr>
          <td class="col-compact muted-color">${p.id}</td>
          <td>${this.esc(p.title || '(无标题)')}</td>
          <td><span class="status status-${p.status}">${this.postStatusLabel(p.status)}</span></td>
          <td>${(p.deleted_at || '').slice(0, 16).replace('T', ' ')}</td>
          <td class="col-actions">
            <button type="button" class="btn sm primary" onclick="App.restorePost(${p.id})">恢复</button>
            <button type="button" class="btn sm danger" onclick="App.permanentDeletePost(${p.id})">永久删除</button>
          </td></tr>`).join('') || `<tr><td colspan="5">${emptyMsg}</td></tr>`}
        </tbody>
      </table></div>` : `
      <div class="admin-desktop-only card table-wrap"><table class="data-table">
        <thead><tr><th class="col-compact">ID</th><th class="col-title">标题</th><th class="col-compact">置顶</th><th class="col-compact">状态</th><th class="col-compact">日期</th><th class="col-actions">操作</th></tr></thead>
        <tbody>${data.items.map((p) => {
          const titleHtml = `${p.is_sticky ? '<span class="status status-published">置顶</span> ' : ''}<a href="javascript:;" class="post-title-link" onclick="App.previewPost(${p.id})">${this.esc(p.title || '(无标题)')}</a>`;
          return `<tr>
          <td class="col-compact muted-color">${p.id}</td>
          <td>${titleHtml}</td>
          <td><button class="btn sm" onclick="App.toggleSticky(${p.id}, ${p.is_sticky ? 0 : 1})">${p.is_sticky ? '取消置顶' : '置顶'}</button></td>
          <td><span class="status status-${p.status}">${this.postStatusLabel(p.status)}</span></td>
          <td>${(p.published_at || p.created_at || '').slice(0, 10)}</td>
          <td class="col-actions">
            <button type="button" class="btn sm" onclick="App.previewPost(${p.id})">预览</button>
            <a class="btn sm" href="/admin/write?id=${p.id}">编辑</a>
            <button class="btn sm danger" onclick="App.delPost(${p.id})">删除</button>
          </td></tr>`;
        }).join('') || `<tr><td colspan="6">${emptyMsg}</td></tr>`}
        </tbody>
      </table></div>`;

    this.setMain(`
      <div class="toolbar toolbar-stack">
        <div class="page-head" style="margin:0"><h1>管理文章</h1></div>
        <div class="tabs-bar comments-status-tabs">
          <a class="tab-btn${!status && !trashed ? ' active' : ''}" href="${tabLink()}">全部</a>
          <a class="tab-btn${status === 'published' && !trashed ? ' active' : ''}" href="${tabLink({ status: 'published' })}">已发布</a>
          <a class="tab-btn${status === 'draft' && !trashed ? ' active' : ''}" href="${tabLink({ status: 'draft' })}">草稿</a>
          <a class="tab-btn${trashed ? ' active' : ''}" href="${tabLink({ trashed: 1 })}">回收站</a>
        </div>
        ${trashed ? '' : '<div class="toolbar-actions" style="margin-left:auto"><a class="btn primary" href="/admin/write">撰写文章</a></div>'}
      </div>
      ${filterBar}
      ${trashSearchBar}
      <div class="admin-mobile-only admin-mobile-list">
        ${data.items.map((p) => this.renderPostMobileCard(p, trashed)).join('') || `<div class="admin-mobile-empty">${emptyMsg}</div>`}
      </div>
      ${desktopTable}
      ${pager}`);

    const searchEl = document.getElementById('posts-search');
    searchEl?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        this.applyPostsFilter();
      }
    });
  },

  applyPostsFilter() {
    const search = document.getElementById('posts-search')?.value?.trim() || '';
    const qs = new URLSearchParams(window.location.search);
    const trashed = qs.get('trashed') === '1';
    if (trashed) {
      window.location.href = this.url('posts', { search, trashed: 1, page: 1 });
      return;
    }
    const status = document.getElementById('posts-status')?.value || '';
    const category = document.getElementById('posts-category')?.value || '';
    window.location.href = this.url('posts', { search, status, category, page: 1 });
  },

  resetPostsFilter() {
    window.location.href = this.url('posts');
  },

  goPostsPage(page) {
    const qs = new URLSearchParams(window.location.search);
    const trashed = qs.get('trashed') === '1';
    const params = {
      search: qs.get('search') || '',
      status: trashed ? '' : (qs.get('status') || ''),
      category: trashed ? '' : (qs.get('category') || ''),
      trashed: trashed ? 1 : undefined,
      page: Math.max(1, page),
    };
    window.location.href = this.url('posts', params);
  },

  async toggleSticky(id, isSticky) {
    await this.api('/admin/posts/' + id + '/sticky', {
      method: 'PUT',
      body: JSON.stringify({ is_sticky: isSticky }),
    });
    this.toast(isSticky ? '已置顶' : '已取消置顶');
    this.renderPage('posts', this.parseRoute());
  },

  closeModal() {
    document.getElementById('admin-modal')?.remove();
  },

  showModal(title, bodyHtml, onSave) {
    this.closeModal();
    const mask = document.createElement('div');
    mask.id = 'admin-modal';
    mask.className = 'modal-mask';
    mask.innerHTML = `<div class="modal-box"><h2>${title}</h2>${bodyHtml}
      <div class="modal-actions">
        <button class="btn" type="button" onclick="App.closeModal()">取消</button>
        <button class="btn primary" type="button" id="modal-save-btn">保存</button>
      </div></div>`;
    mask.addEventListener('click', (e) => { if (e.target === mask) this.closeModal(); });
    document.body.appendChild(mask);
    document.getElementById('modal-save-btn').onclick = onSave;
  },

  buildCatTree(items) {
    const map = new Map();
    const roots = [];
    for (const item of items) map.set(item.id, { ...item, children: [] });
    for (const item of items) {
      const node = map.get(item.id);
      if (item.parent_id && map.has(item.parent_id)) map.get(item.parent_id).children.push(node);
      else roots.push(node);
    }
    const sortNodes = (arr) => {
      arr.sort((a, b) => a.sort_order - b.sort_order || a.id - b.id);
      arr.forEach((n) => sortNodes(n.children));
      return arr;
    };
    return sortNodes(roots);
  },

  flattenCatTree(nodes, depth = 0) {
    const rows = [];
    for (const n of nodes) {
      rows.push({ ...n, depth });
      if (n.children?.length) rows.push(...this.flattenCatTree(n.children, depth + 1));
    }
    return rows;
  },

  buildPageUrl(routes, slug) {
    let url = (routes?.page || '/{slug}').replace('{slug}', slug || '');
    const suffix = routes?.pageSuffix || '';
    if (suffix && !url.endsWith(suffix)) url += suffix;
    return url;
  },

  buildPostUrl(routes, post) {
    const slug = post.slug || String(post.id ?? '');
    let url = routes?.post || '/post/{slug}';
    const params = { slug };
    if (post.published_at) {
      const d = new Date(post.published_at);
      params.year = d.getFullYear();
      params.month = String(d.getMonth() + 1).padStart(2, '0');
      params.day = String(d.getDate()).padStart(2, '0');
    }
    if (post.id != null) params.id = post.id;
    let categorySlug = post.categorySlug;
    if (!categorySlug && post.categories?.length) {
      const sorted = [...post.categories].sort(
        (a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0) || a.slug.localeCompare(b.slug)
      );
      categorySlug = sorted[0]?.slug;
    }
    if (categorySlug) {
      params.category = categorySlug;
    } else if (url.includes('{category}')) {
      params.category = 'default';
    }
    for (const [k, v] of Object.entries(params)) {
      url = url.replace(`{${k}}`, String(v));
    }
    const suffix = routes?.pageSuffix || '';
    if (suffix && !url.endsWith(suffix)) url += suffix;
    return url;
  },

  getSelectedWriteCategories() {
    const cats = this.state.categories || [];
    const ids = [...document.querySelectorAll('input[name="cat"]:checked')].map((i) =>
      parseInt(i.value, 10)
    );
    return cats.filter((c) => ids.includes(c.id));
  },

  updateWritePermalink() {
    const routes = this.state.settings?.routes;
    const el = document.getElementById('w-permalink');
    if (!routes || !el) return;
    const slugInput = document.getElementById('w-slug');
    const slug = slugInput?.value.trim() || String(this.state.writeId || '');
    const post = this.state.writePost || {};
    const url = this.buildPostUrl(routes, {
      slug,
      id: post.id,
      published_at: post.published_at,
      categories: this.getSelectedWriteCategories(),
    });
    el.textContent = url;
  },

  async previewPost(id) {
    try {
      const [post, settings] = await Promise.all([
        this.api('/admin/posts/' + id),
        this.api('/admin/settings'),
      ]);
      const preview = await this.api('/admin/preview/markdown', {
        method: 'POST',
        body: JSON.stringify({ content: post.content || '' }),
      });
      const publicUrl = post.slug ? this.buildPostUrl(settings.routes, post) : '';
      const statusLabel = post.status === 'published' ? '已发布' : '草稿';
      const date = (post.published_at || post.created_at || '').slice(0, 10) || '—';
      this.closeModal();
      const mask = document.createElement('div');
      mask.id = 'admin-modal';
      mask.className = 'modal-mask';
      mask.innerHTML = `<div class="modal-box modal-wide post-preview-modal">
        <h2>${this.esc(post.title || '(无标题)')}</h2>
        <p class="form-hint" style="margin-top:0">ID ${post.id} · ${statusLabel} · ${this.esc(date)}</p>
        ${post.excerpt ? `<p class="form-hint">${this.esc(post.excerpt)}</p>` : ''}
        <div class="write-preview post-preview-body">${preview.html || '<p class="form-hint">暂无正文</p>'}</div>
        <div class="modal-actions">
          ${publicUrl && post.status === 'published' ? `<a class="btn" href="${this.esc(publicUrl)}" target="_blank" rel="noopener">前台查看</a>` : ''}
          <a class="btn" href="/admin/write?id=${post.id}">编辑</a>
          <button class="btn" type="button" onclick="App.closeModal()">关闭</button>
        </div>
      </div>`;
      mask.addEventListener('click', (e) => { if (e.target === mask) this.closeModal(); });
      document.body.appendChild(mask);
    } catch (e) {
      this.toast(e.message || '预览失败');
    }
  },

  /** 绑定表格拖拽排序 */
  bindDragSort(tbodyId, opts) {
    const tbody = document.getElementById(tbodyId);
    if (!tbody) return;
    const groupKey = opts.groupAttr || 'data-group';
    let draggedRow = null;

    tbody.querySelectorAll('tr.drag-row').forEach((row) => {
      row.addEventListener('dragstart', (e) => {
        draggedRow = row;
        row.classList.add('dragging');
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', row.dataset.id || '');
      });
      row.addEventListener('dragend', () => {
        row.classList.remove('dragging');
        tbody.querySelectorAll('.drag-over,.drag-invalid').forEach((el) => {
          el.classList.remove('drag-over', 'drag-invalid');
        });
        draggedRow = null;
      });
      row.addEventListener('dragover', (e) => {
        e.preventDefault();
        if (!draggedRow || row === draggedRow) return;
        const sameGroup = row.getAttribute(groupKey) === draggedRow.getAttribute(groupKey);
        row.classList.toggle('drag-over', sameGroup);
        row.classList.toggle('drag-invalid', !sameGroup);
        e.dataTransfer.dropEffect = sameGroup ? 'move' : 'none';
      });
      row.addEventListener('dragleave', () => {
        row.classList.remove('drag-over', 'drag-invalid');
      });
      row.addEventListener('drop', async (e) => {
        e.preventDefault();
        row.classList.remove('drag-over', 'drag-invalid');
        if (!draggedRow || row === draggedRow) return;
        if (row.getAttribute(groupKey) !== draggedRow.getAttribute(groupKey)) {
          this.toast('只能在同一层级内排序');
          return;
        }
        const group = draggedRow.getAttribute(groupKey);
        const siblings = [...tbody.querySelectorAll(`tr.drag-row[${groupKey}="${group}"]`)];
        const fromIdx = siblings.indexOf(draggedRow);
        const toIdx = siblings.indexOf(row);
        if (fromIdx < 0 || toIdx < 0) return;
        if (fromIdx < toIdx) row.after(draggedRow);
        else row.before(draggedRow);
        const ordered = [...tbody.querySelectorAll(`tr.drag-row[${groupKey}="${group}"]`)];
        const orders = ordered.map((tr, i) => ({
          id: parseInt(tr.dataset.id, 10),
          sort_order: i,
        }));
        try {
          await opts.onReorder(orders);
          this.toast('排序已保存');
          ordered.forEach((tr, i) => {
            const sortCell = tr.querySelector('.sort-val');
            if (sortCell) sortCell.textContent = String(i);
          });
        } catch (err) {
          this.toast(err.message || '排序失败');
          opts.onError?.();
        }
      });
    });
  },

  bindCategoryDragSort() {
    this.bindDragSort('cat-sort-body', {
      groupAttr: 'data-parent',
      onReorder: (orders) => this.api('/admin/categories/reorder', { method: 'POST', body: JSON.stringify({ orders }) }),
      onError: () => this.pageCategories(),
    });
  },

  bindPageDragSort() {
    this.bindDragSort('page-sort-body', {
      groupAttr: 'data-group',
      onReorder: (orders) => this.api('/admin/posts/reorder', { method: 'POST', body: JSON.stringify({ orders, type: 'page' }) }),
      onError: () => this.pagePages(),
    });
  },

  async pagePages() {
    this.setPageTitle('pages');
    const [data, settings] = await Promise.all([
      this.api('/admin/posts?type=page&pageSize=100'),
      this.api('/admin/settings'),
    ]);
    this.state.settings = settings;
    this.setMain(`
      <div class="toolbar">
        <h1>独立页面</h1>
        <div class="toolbar-actions"><a class="btn primary" href="/admin/pages/write">创建页面</a></div>
      </div>
      <p class="form-hint admin-desktop-only" style="margin-bottom:1rem">拖拽左侧 ⋮⋮ 可调整页面排序（数字越小越靠前）。</p>
      <p class="form-hint admin-mobile-only" style="margin-bottom:1rem">可在编辑页面中修改排序数字；拖拽排序请在桌面端操作。</p>
      <div class="admin-mobile-only admin-mobile-list">
        ${data.items.map((p) => this.renderPageMobileCard(p, this.buildPageUrl(settings.routes, p.slug))).join('') || '<div class="admin-mobile-empty">暂无独立页面，点击「创建页面」添加</div>'}
      </div>
      <div class="admin-desktop-only card table-wrap"><table class="data-table">
        <thead><tr><th style="width:32px"></th><th class="col-title">标题</th><th>地址</th><th class="col-compact">排序</th><th class="col-compact">状态</th><th class="col-actions">操作</th></tr></thead>
        <tbody id="page-sort-body" class="drag-sortable">${data.items.map((p) => {
          const url = this.buildPageUrl(settings.routes, p.slug);
          return `<tr class="drag-row" draggable="true" data-id="${p.id}" data-group="page">
            <td class="drag-handle" title="拖拽排序">⋮⋮</td>
            <td>${this.esc(p.title)}</td>
            <td class="page-url"><a href="${this.esc(url)}" target="_blank">${this.esc(url)}</a></td>
            <td class="sort-val">${p.sort_order ?? 0}</td>
            <td><span class="status status-${p.status}">${this.postStatusLabel(p.status)}</span></td>
            <td>
              <a class="btn sm" href="/admin/pages/write?id=${p.id}">编辑</a>
              <button class="btn sm danger" onclick="App.delPost(${p.id},'pages')">删除</button>
            </td></tr>`;
        }).join('') || '<tr><td colspan="6">暂无独立页面，点击「创建页面」添加</td></tr>'}
        </tbody></table></div>`);
    if (data.items.length > 1) this.bindPageDragSort();
  },

  async pageWritePage(id) {
    this.setPageTitle('write-page', id ? '编辑页面' : '创建页面');
    const settings = await this.api('/admin/settings');
    this.state.settings = settings;
    let page = {
      title: '', slug: '', content: '', excerpt: '', status: 'draft',
      sort_order: 0, template: '', allow_comment: 0, visibility: 'public', seo_description: '',
    };
    if (id) page = await this.api('/admin/posts/' + id);
    const preview = page.slug ? this.buildPageUrl(settings.routes, page.slug) : settings.routes.page.replace('{slug}', '');

    this.setMain(`
      <div class="toolbar">
        <h1>${id ? '编辑页面' : '创建页面'}</h1>
        <div class="toolbar-actions">
          <a class="btn" href="/admin/pages">← 返回列表</a>
          ${page.slug ? `<a class="btn" href="${this.esc(this.buildPageUrl(settings.routes, page.slug))}" target="_blank">预览</a>` : ''}
          <button class="btn" onclick="App.saveWritePage('draft')">保存草稿</button>
          <button class="btn primary" onclick="App.saveWritePage('published')">发布</button>
        </div>
      </div>
      <div class="grid-2">
        <div class="card">
          <input class="write-title" id="pg-title" placeholder="页面标题" value="${this.esc(page.title)}">
          <div class="write-slug">页面地址：${this.esc(settings.routes.page.replace('{slug}', ''))}
            <input id="pg-slug" value="${this.esc(page.slug)}" placeholder="留空则使用页面 ID" oninput="App.updatePageUrlPreview()">
          </div>
          <div class="page-url" style="margin-bottom:1rem">预览：<a id="pg-url-preview" href="${this.esc(preview)}" target="_blank">${this.esc(preview)}</a></div>
          ${this.renderWriteEditor('pg-content', 'pg-preview', this.esc(page.content), '页面正文…支持 Markdown，可粘贴/拖放图片')}
        </div>
        <div class="write-sidebar">
          <div class="panel">
            <h3>发布</h3>
            <div class="panel-field">
              <label for="pg-status">状态</label>
              <select id="pg-status">
                <option value="draft" ${page.status === 'draft' ? 'selected' : ''}>草稿</option>
                <option value="published" ${page.status === 'published' ? 'selected' : ''}>已发布</option>
              </select>
            </div>
            <div class="panel-field">
              <label for="pg-visibility">可见性</label>
              <select id="pg-visibility">
                <option value="public" ${page.visibility === 'public' ? 'selected' : ''}>公开</option>
                <option value="hidden" ${page.visibility === 'hidden' ? 'selected' : ''}>隐藏</option>
              </select>
            </div>
            <div class="panel-field">
              <label for="pg-order">排序（越小越靠前）</label>
              <input id="pg-order" type="number" value="${page.sort_order ?? 0}">
            </div>
            <div class="panel-checks">
              <label class="form-check"><input type="checkbox" id="pg-comment" ${page.allow_comment ? 'checked' : ''}> 允许评论</label>
            </div>
          </div>
          <div class="panel">
            <div class="panel-head">
              <h3>高级</h3>
              <button type="button" class="btn sm" onclick="App.fillWriteMeta('all','pg')">从正文提取</button>
            </div>
            <div class="panel-field">
              <label for="pg-template">自定义模板</label>
              <input id="pg-template" value="${this.esc(page.template || '')}" placeholder="留空使用默认">
            </div>
            <div class="panel-head" style="margin-top:.875rem">
              <label>摘要</label>
              <button type="button" class="btn sm" onclick="App.fillWriteMeta('excerpt','pg')">从正文提取</button>
            </div>
            <textarea id="pg-excerpt" placeholder="页面摘要">${this.esc(page.excerpt || '')}</textarea>
            <div class="panel-head" style="margin-top:.875rem">
              <label>SEO 描述</label>
              <button type="button" class="btn sm" onclick="App.fillWriteMeta('seo','pg')">从正文提取</button>
            </div>
            <textarea id="pg-seo" placeholder="搜索引擎摘要，建议 120–160 字">${this.esc(page.seo_description || '')}</textarea>
          </div>
        </div>
      </div>`);
    this.state.writePageId = id || null;
    this.bindWriteEditor('pg-content', 'pg-preview');
  },

  updatePageUrlPreview() {
    const slug = document.getElementById('pg-slug')?.value || 'slug';
    const routes = this.state.settings?.routes;
    if (!routes) return;
    const url = this.buildPageUrl(routes, slug);
    const a = document.getElementById('pg-url-preview');
    if (a) { a.textContent = url; a.href = url; }
  },

  async saveWritePage(statusOverride) {
    const status = statusOverride || document.getElementById('pg-status').value;
    const title = document.getElementById('pg-title').value.trim();
    const isPublish = status === 'published';
    if (isPublish && !title) {
      this.toast('发布前请填写页面标题');
      document.getElementById('pg-title')?.focus();
      return;
    }
    const body = {
      title,
      slug: document.getElementById('pg-slug').value.trim(),
      content: document.getElementById('pg-content').value,
      excerpt: document.getElementById('pg-excerpt').value,
      seo_description: document.getElementById('pg-seo').value,
      status,
      visibility: document.getElementById('pg-visibility').value,
      sort_order: parseInt(document.getElementById('pg-order').value || '0', 10),
      template: document.getElementById('pg-template').value,
      allow_comment: document.getElementById('pg-comment').checked ? 1 : 0,
      type: 'page',
    };
    try {
      if (this.state.writePageId) {
        await this.api('/admin/posts/' + this.state.writePageId, { method: 'PUT', body: JSON.stringify(body) });
        this.toast(isPublish ? '页面已发布' : '页面已保存');
        if (isPublish) {
          window.location.href = this.url('pages');
          return;
        }
      } else {
        const p = await this.api('/admin/posts', { method: 'POST', body: JSON.stringify(body) });
        this.toast(isPublish ? '页面已发布' : '页面已保存');
        if (isPublish) {
          window.location.href = this.url('pages');
          return;
        }
        window.location.href = this.url('write-page', { id: p.id });
        return;
      }
    } catch (e) {
      this.toast(e.message);
    }
  },

  async delPost(id, backTo = 'posts') {
    const isPage = backTo === 'pages';
    const msg = isPage ? '确定删除？此操作不可恢复。' : '确定删除？文章将移至回收站，可在回收站中恢复。';
    if (!confirm(msg)) return;
    await this.api('/admin/posts/' + id, { method: 'DELETE' });
    this.toast(isPage ? '已删除' : '已移至回收站');
    window.location.href = this.url(backTo);
  },

  async restorePost(id) {
    await this.api('/admin/posts/' + id + '/restore', { method: 'POST' });
    this.toast('已恢复');
    await this.renderPage('posts', this.parseRoute());
  },

  async permanentDeletePost(id) {
    if (!confirm('永久删除后无法恢复，确定继续？')) return;
    await this.api('/admin/posts/' + id + '/permanent', { method: 'DELETE' });
    this.toast('已永久删除');
    await this.renderPage('posts', this.parseRoute());
  },

  async pageCategories() {
    this.setPageTitle('categories');
    const items = await this.api('/admin/categories');
    this.state.categories = items;
    const tree = this.buildCatTree(items);
    const rows = this.flattenCatTree(tree);
    this.setMain(`
      <div class="toolbar">
        <h1>分类管理</h1>
        <div class="toolbar-actions"><button class="btn primary" type="button" onclick="App.openCategoryModal()">新增分类</button></div>
      </div>
      <p class="form-hint admin-desktop-only" style="margin-bottom:1rem">拖拽 ⋮⋮ 在同层级内排序；子分类会显示缩进。也可使用 ↑↓ 按钮微调。</p>
      <div class="admin-mobile-only admin-mobile-list">
        ${rows.map((c) => {
          const parent = items.find((x) => x.id === c.parent_id);
          return this.renderCategoryMobileCard(c, parent ? parent.name : '');
        }).join('') || '<div class="admin-mobile-empty">暂无分类</div>'}
      </div>
      <div class="admin-desktop-only card table-wrap"><table class="data-table">
        <thead><tr><th style="width:32px"></th><th class="col-title">名称</th><th>Slug</th><th>父分类</th><th class="col-compact">文章数</th><th class="col-compact">排序</th><th class="col-actions">操作</th></tr></thead>
        <tbody id="cat-sort-body" class="drag-sortable">${rows.map((c) => {
          const parent = items.find((x) => x.id === c.parent_id);
          const indent = '&nbsp;'.repeat(c.depth * 4) + (c.depth ? '└ ' : '');
          const parentKey = c.parent_id ?? '';
          return `<tr class="drag-row" draggable="true" data-id="${c.id}" data-parent="${parentKey}">
            <td class="drag-handle" title="拖拽排序">⋮⋮</td>
            <td>${indent}${this.esc(c.name)}</td>
            <td>${this.esc(c.slug)}</td>
            <td>${parent ? this.esc(parent.name) : '—'}</td>
            <td>${c.post_count}</td>
            <td class="sort-val">${c.sort_order}</td>
            <td>
              <span class="sort-btns">
                <button class="btn sm" title="上移" onclick="App.moveCategory(${c.id},'up')">↑</button>
                <button class="btn sm" title="下移" onclick="App.moveCategory(${c.id},'down')">↓</button>
              </span>
              <button class="btn sm" onclick="App.openCategoryModal(${c.id})">编辑</button>
              <button class="btn sm danger" onclick="App.delCategory(${c.id})">删除</button>
            </td></tr>`;
        }).join('') || '<tr><td colspan="7">暂无分类</td></tr>'}
        </tbody></table></div>`);
    if (rows.length > 1) this.bindCategoryDragSort();
  },

  openCategoryModal(id) {
    const items = this.state.categories || [];
    const cat = id ? items.find((c) => c.id === id) : { name: '', slug: '', description: '', parent_id: null, sort_order: 0 };
    const parentOptions = items
      .filter((c) => !id || c.id !== id)
      .map((c) => `<option value="${c.id}" ${cat.parent_id === c.id ? 'selected' : ''}>${this.esc(c.name)}</option>`)
      .join('');
    this.showModal(id ? '编辑分类' : '新增分类', `
      <label>名称 *</label>
      <input id="cat-name" value="${this.esc(cat.name)}" placeholder="分类名称">
      <label>Slug</label>
      <input id="cat-slug" value="${this.esc(cat.slug)}" placeholder="留空自动生成">
      <label>描述</label>
      <textarea id="cat-desc" placeholder="分类描述">${this.esc(cat.description || '')}</textarea>
      <label>父分类</label>
      <select id="cat-parent">
        <option value="">无（顶级分类）</option>
        ${parentOptions}
      </select>
      <label>排序（数字越小越靠前）</label>
      <input id="cat-order" type="number" value="${cat.sort_order ?? 0}">
    `, () => this.saveCategory(id));
  },

  async saveCategory(id) {
    const name = document.getElementById('cat-name').value.trim();
    if (!name) return this.toast('请填写分类名称');
    const parentVal = document.getElementById('cat-parent').value;
    const body = {
      name,
      slug: document.getElementById('cat-slug').value.trim() || undefined,
      description: document.getElementById('cat-desc').value,
      parent_id: parentVal ? parseInt(parentVal, 10) : null,
      sort_order: parseInt(document.getElementById('cat-order').value || '0', 10),
    };
    try {
      if (id) await this.api('/admin/categories/' + id, { method: 'PUT', body: JSON.stringify(body) });
      else await this.api('/admin/categories', { method: 'POST', body: JSON.stringify(body) });
      this.closeModal();
      this.toast('分类已保存');
      this.pageCategories();
    } catch (e) {
      this.toast(e.message);
    }
  },

  async moveCategory(id, direction) {
    const items = await this.api('/admin/categories');
    const cat = items.find((c) => c.id === id);
    if (!cat) return;
    const siblings = items
      .filter((c) => (c.parent_id || null) === (cat.parent_id || null))
      .sort((a, b) => a.sort_order - b.sort_order || a.id - b.id);
    const idx = siblings.findIndex((c) => c.id === id);
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= siblings.length) return;
    [siblings[idx], siblings[swapIdx]] = [siblings[swapIdx], siblings[idx]];
    const orders = siblings.map((c, i) => ({ id: c.id, sort_order: i }));
    await this.api('/admin/categories/reorder', { method: 'POST', body: JSON.stringify({ orders }) });
    this.pageCategories();
  },

  async delCategory(id) {
    if (!confirm('确定删除此分类？已关联的文章不会删除。')) return;
    await this.api('/admin/categories/' + id, { method: 'DELETE' });
    this.toast('已删除');
    this.pageCategories();
  },

  async pageTags() {
    this.setPageTitle('tags');
    const items = await this.api('/admin/tags');
    this.setMain(`
      <div class="toolbar"><h1>标签管理</h1></div>
      <p class="form-hint" style="margin-bottom:1rem">标签在撰写文章时输入，自动创建。此处可管理已有标签。</p>
      <div class="admin-mobile-only admin-mobile-list">
        ${items.map((t) => this.renderSimpleMobileCard(
          this.esc(t.name),
          this.esc(t.slug),
          `<button type="button" class="btn sm danger" onclick="App.delTag(${t.id})">删除</button>`
        )).join('') || '<div class="admin-mobile-empty">暂无标签</div>'}
      </div>
      <div class="admin-desktop-only card table-wrap"><table class="data-table">
        <thead><tr><th class="col-title">名称</th><th>Slug</th><th class="col-actions">操作</th></tr></thead>
        <tbody>${items.map((t) => `<tr>
          <td>${this.esc(t.name)}</td><td>${this.esc(t.slug)}</td>
          <td><button class="btn sm danger" onclick="App.delTag(${t.id})">删除</button></td>
        </tr>`).join('')}</tbody>
      </table></div>`);
  },

  async pageKeywords() {
    this.setPageTitle('keywords');
    const items = await this.api('/admin/keywords');
    this.setMain(`
      <div class="toolbar">
        <h1>关键词管理</h1>
        <div class="toolbar-actions"><button class="btn primary" type="button" onclick="App.addKeyword()">新增关键词</button></div>
      </div>
      <p class="form-hint" style="margin-bottom:1rem">关键词用于 SEO 和专题聚合，与标签独立。可在撰写文章时逗号输入，或在此预先创建。</p>
      <div class="admin-mobile-only admin-mobile-list">
        ${items.map((k) => this.renderSimpleMobileCard(
          this.esc(k.name),
          `${this.esc(k.slug)}${k.description ? ` · ${this.esc(k.description)}` : ''}`,
          `<button type="button" class="btn sm danger" onclick="App.delKeyword(${k.id})">删除</button>`
        )).join('') || '<div class="admin-mobile-empty">暂无关键词</div>'}
      </div>
      <div class="admin-desktop-only card table-wrap"><table class="data-table">
        <thead><tr><th class="col-title">名称</th><th>Slug</th><th>描述</th><th class="col-actions">操作</th></tr></thead>
        <tbody>${items.map((k) => `<tr>
          <td>${this.esc(k.name)}</td><td>${this.esc(k.slug)}</td><td>${this.esc(k.description)}</td>
          <td><button class="btn sm danger" onclick="App.delKeyword(${k.id})">删除</button></td>
        </tr>`).join('') || '<tr><td colspan="4">暂无关键词</td></tr>'}
        </tbody>
      </table></div>`);
  },

  async addKeyword() {
    const name = prompt('关键词名称');
    if (!name) return;
    await this.api('/admin/keywords', { method: 'POST', body: JSON.stringify({ name }) });
    this.toast('已添加');
    this.pageKeywords();
  },

  async delKeyword(id) {
    if (!confirm('确定删除？')) return;
    await this.api('/admin/keywords/' + id, { method: 'DELETE' });
    this.pageKeywords();
  },

  async delTag(id) {
    if (!confirm('确定删除？')) return;
    await this.api('/admin/tags/' + id, { method: 'DELETE' });
    this.pageTags();
  },

  async pageComments(filters = {}) {
    const status = filters.status ?? '';
    const search = filters.search ?? '';
    const postId = filters.post_id ?? '';
    const page = filters.commentsPage ?? filters.page ?? 1;

    const qs = new URLSearchParams();
    if (status) qs.set('status', status);
    if (search) qs.set('search', search);
    if (postId) qs.set('post_id', String(postId));
    if (page > 1) qs.set('page', String(page));

    this.setPageTitle('comments');
    const [data, postsData] = await Promise.all([
      this.api('/admin/comments' + (qs.toString() ? `?${qs.toString()}` : '')),
      this.api('/admin/posts?type=post&pageSize=100'),
    ]);

    const postOptions = (postsData.items || [])
      .map((p) => `<option value="${p.id}" ${String(p.id) === String(postId) ? 'selected' : ''}>${this.esc(p.title || `(#${p.id})`)}</option>`)
      .join('');

    const tabLink = (st) => this.url('comments', { status: st, search, post_id: postId, page: 1 });

    const pager = data.totalPages > 1 ? `
      <div class="toolbar posts-pager" style="margin-top:1rem;justify-content:center;gap:.5rem">
        <button type="button" class="btn sm" ${page <= 1 ? 'disabled' : ''} onclick="App.goCommentsPage(${page - 1})">上一页</button>
        <span class="form-hint">第 ${page} / ${data.totalPages} 页 · 共 ${data.total} 条</span>
        <button type="button" class="btn sm" ${page >= data.totalPages ? 'disabled' : ''} onclick="App.goCommentsPage(${page + 1})">下一页</button>
      </div>` : `<p class="form-hint posts-summary">共 ${data.total} 条评论</p>`;

    const emptyMsg = search || postId || status ? '暂无符合条件的评论' : '暂无评论';

    this.setMain(`
      <div class="toolbar toolbar-stack">
        <h1>评论管理</h1>
        <div class="tabs-bar comments-status-tabs">
          <a class="tab-btn${!status ? ' active' : ''}" href="${tabLink('')}">全部</a>
          <a class="tab-btn${status === 'waiting' ? ' active' : ''}" href="${tabLink('waiting')}">待审核</a>
          <a class="tab-btn${status === 'approved' ? ' active' : ''}" href="${tabLink('approved')}">已通过</a>
          <a class="tab-btn${status === 'spam' ? ' active' : ''}" href="${tabLink('spam')}">垃圾</a>
        </div>
      </div>
      <div class="card posts-filter-bar">
        <div class="posts-filters comments-filters">
          <input class="form-control" id="comments-search" type="search" placeholder="搜索作者、内容、邮箱、文章标题..." value="${this.esc(search)}">
          <select class="form-control" id="comments-post">
            <option value="">全部文章</option>
            ${postOptions}
          </select>
          <button type="button" class="btn primary" onclick="App.applyCommentsFilter()">搜索</button>
          <button type="button" class="btn" onclick="App.resetCommentsFilter()">重置</button>
        </div>
      </div>
      <div class="admin-mobile-only admin-mobile-list">
        ${data.items.map((c) => this.renderCommentMobileCard(c)).join('') || `<div class="admin-mobile-empty">${emptyMsg}</div>`}
      </div>
      <div class="admin-desktop-only card table-wrap"><table class="data-table">
        <thead><tr><th class="col-compact">作者</th><th class="col-title">内容</th><th>文章</th><th class="col-compact">状态</th><th class="col-actions">操作</th></tr></thead>
        <tbody>${data.items.map((c) => this.renderCommentTableRow(c)).join('') || `<tr><td colspan="5">${emptyMsg}</td></tr>`}
        </tbody></table>${pager}</div>
      <div class="admin-mobile-only">${pager}</div>`);

    document.getElementById('comments-search')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        this.applyCommentsFilter();
      }
    });
  },

  applyCommentsFilter() {
    const search = document.getElementById('comments-search')?.value?.trim() || '';
    const post_id = document.getElementById('comments-post')?.value || '';
    const status = new URLSearchParams(window.location.search).get('status') || '';
    window.location.href = this.url('comments', { status, search, post_id, page: 1 });
  },

  resetCommentsFilter() {
    const status = new URLSearchParams(window.location.search).get('status') || '';
    window.location.href = this.url('comments', { status, page: 1 });
  },

  goCommentsPage(page) {
    const qs = new URLSearchParams(window.location.search);
    window.location.href = this.url('comments', {
      status: qs.get('status') || '',
      search: qs.get('search') || '',
      post_id: qs.get('post_id') || '',
      page: Math.max(1, page),
    });
  },

  async setCommentStatus(id, status) {
    await this.api('/admin/comments/' + id + '/status', { method: 'PUT', body: JSON.stringify({ status }) });
    this.toast('已更新');
    await this.renderPage('comments', this.parseRoute());
  },

  async delComment(id) {
    if (!confirm('确定删除？')) return;
    await this.api('/admin/comments/' + id, { method: 'DELETE' });
    this.toast('已删除');
    await this.renderPage('comments', this.parseRoute());
  },

  attachmentDisplayName(filename) {
    if (!filename) return '未命名';
    const base = String(filename).split('/').pop() || filename;
    const stripped = base.replace(/^\d{13}-[a-f0-9]{8}-/i, '');
    const name = stripped || base;
    return name.length > 32 ? `${name.slice(0, 30)}…` : name;
  },

  attachmentExtLabel(filename) {
    const ext = String(filename || '').split('.').pop()?.toUpperCase() || 'FILE';
    return ext.length <= 5 ? ext : 'FILE';
  },

  attachmentIcon(filename) {
    const ext = this.attachmentExtLabel(filename);
    return `<span class="attachment-ext-badge" title="${this.esc(ext)}">${this.esc(ext)}</span>`;
  },

  async pageImport() {
    this.setPageTitle('import');
    this.state.importPreview = null;
    let hostHint = '可在设置 → 图床 / 存储 中切换 GitHub 或 R2';
    try {
      const host = await this.api('/admin/settings/image-host');
      this.state.imageHost = host;
      const modeLabel = host.mode === 'github' ? 'GitHub 图床' : 'R2 存储';
      hostHint = `当前图床模式：${modeLabel}${!host.r2_available && host.mode === 'github' ? '（未绑定 R2）' : ''}`;
    } catch {
      this.state.imageHost = null;
    }
    this.setMain(`
      <div class="toolbar">
        <div class="page-head" style="margin:0">
          <h1>采集文章</h1>
          <p class="page-desc">输入文章链接，自动识别 WordPress、Typecho 等博客正文并转为 Markdown</p>
        </div>
      </div>
      <div class="card import-fetch-card">
        <label class="import-url-label" for="import-url">文章链接</label>
        <div class="import-url-row">
          <input id="import-url" class="import-url-input" type="url" placeholder="https://example.com/post/..." autocomplete="off">
          <button type="button" class="btn primary" id="import-fetch-btn" onclick="App.fetchImportArticle()">开始采集</button>
        </div>
        <div class="import-fetch-options">
          <label class="form-check"><input type="checkbox" id="import-rehost-images" checked> 转存正文图片到图床</label>
          <p class="form-hint">${this.esc(hostHint)}</p>
        </div>
        <p class="form-hint">兼容 WordPress、Typecho、Ghost、Hexo、Halo、Z-Blog、Emlog、PbootCMS、DedeCMS、Joomla、Drupal、Discuz 等；仅允许公网 http/https 链接，单次页面不超过 2MB。</p>
      </div>
      <div id="import-preview-root"></div>`);
  },

  getImportFormData() {
    const preview = this.state.importPreview || {};
    return {
      title: document.getElementById('import-title')?.value?.trim() || preview.title || '',
      content: document.getElementById('import-content')?.value || preview.content || '',
      excerpt: document.getElementById('import-excerpt')?.value?.trim() || preview.excerpt || '',
      cover_image: preview.cover_image || '',
      source_url: preview.source_url || document.getElementById('import-url')?.value?.trim() || '',
      append_source: document.getElementById('import-append-source')?.checked !== false,
      rehost_images: document.getElementById('import-rehost-images')?.checked === true,
    };
  },

  importMetaHint(data) {
    const parts = [];
    if (data.platform_name) parts.push(`识别为 ${data.platform_name}`);
    if (data.extraction_hint) parts.push(`正文：${data.extraction_hint}`);
    if (data.images_total != null && data.images_total > 0) {
      const ok = data.images_rehosted ?? 0;
      const fail = data.images_failed ?? 0;
      const provider = data.storage_provider === 'github' ? 'GitHub' : 'R2';
      parts.push(`图片转存 ${ok}/${data.images_total} → ${provider}${fail ? `（${fail} 张失败，保留原链）` : ''}`);
    }
    return parts.join(' · ');
  },

  renderImportPreview(data) {
    const root = document.getElementById('import-preview-root');
    if (!root || !data) return;
    const cover = data.cover_image
      ? `<div class="import-cover"><img src="${this.escAttr(data.cover_image)}" alt="封面预览"></div>`
      : '';
    root.innerHTML = `
      <div class="grid-2 import-preview-grid">
        <div class="card import-preview-main">
          <h2 class="import-section-title">预览与编辑</h2>
          <label for="import-title">标题</label>
          <input id="import-title" class="write-title" value="${this.escAttr(data.title)}">
          <label for="import-excerpt">摘要</label>
          <textarea id="import-excerpt" rows="3" placeholder="文章摘要">${this.esc(data.excerpt)}</textarea>
          <label for="import-content">正文（Markdown）</label>
          <textarea id="import-content" class="import-content-editor" rows="18">${this.esc(data.content)}</textarea>
          <p class="form-hint">约 ${data.word_count || 0} 字 · 来源 <a href="${this.escAttr(data.source_url)}" target="_blank" rel="noopener">${this.esc(data.source_url)}</a></p>
          ${this.importMetaHint(data) ? `<p class="form-hint import-meta-hint">${this.esc(this.importMetaHint(data))}</p>` : ''}
        </div>
        <div class="import-preview-side">
          ${cover}
          <div class="panel">
            <h3>导入选项</h3>
            <label class="form-check"><input type="checkbox" id="import-append-source" checked> 文末附加原文链接</label>
            <p class="panel-note">保存或打开编辑器时会在正文末尾注明来源。</p>
          </div>
          <div class="panel import-actions-panel">
            <button type="button" class="btn primary block" onclick="App.openImportInEditor()">在撰写页编辑</button>
            <button type="button" class="btn block" onclick="App.saveImportDraft()">保存为草稿</button>
            <button type="button" class="btn sm block" onclick="App.fetchImportArticle()">重新采集</button>
          </div>
        </div>
      </div>`;
  },

  async fetchImportArticle() {
    const urlInput = document.getElementById('import-url');
    const url = urlInput?.value?.trim();
    if (!url) {
      this.toast('请输入文章链接');
      urlInput?.focus();
      return;
    }
    const btn = document.getElementById('import-fetch-btn');
    const rehostImages = document.getElementById('import-rehost-images')?.checked === true;
    if (btn) {
      btn.disabled = true;
      btn.textContent = rehostImages ? '采集中（含图片转存）…' : '采集中…';
    }
    try {
      const data = await this.api('/admin/import/fetch', {
        method: 'POST',
        body: JSON.stringify({ url, rehost_images: rehostImages }),
      });
      this.state.importPreview = data;
      this.renderImportPreview(data);
      this.toast('采集成功，请预览后导入');
    } catch (e) {
      this.toast(e.message);
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = '开始采集';
      }
    }
  },

  openImportInEditor() {
    if (!this.state.importPreview) {
      this.toast('请先采集文章');
      return;
    }
    const form = this.getImportFormData();
    if (!form.content.trim()) {
      this.toast('正文为空，无法导入');
      return;
    }
    let content = form.content;
    if (form.append_source && form.source_url && !content.includes(form.source_url)) {
      content += `\n\n---\n\n> 原文：[${form.source_url}](${form.source_url})`;
    }
    sessionStorage.setItem('edge_blog_import', JSON.stringify({
      title: form.title,
      content,
      excerpt: form.excerpt,
      source_url: form.source_url,
    }));
    window.location.href = '/admin/write?import=1';
  },

  async saveImportDraft() {
    if (!this.state.importPreview) {
      this.toast('请先采集文章');
      return;
    }
    const form = this.getImportFormData();
    if (!form.title.trim()) {
      this.toast('请填写标题');
      return;
    }
    const alreadyRehosted = (this.state.importPreview.images_rehosted ?? 0) > 0;
    const payload = {
      ...form,
      status: 'draft',
      rehost_images: form.rehost_images && !alreadyRehosted,
    };
    try {
      const post = await this.api('/admin/import/create', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      this.toast('已保存为草稿');
      window.location.href = this.url('write', { id: post.id });
    } catch (e) {
      this.toast(e.message);
    }
  },

  async pageAttachments(source = 'all', page = 1) {
    this.setPageTitle('attachments');
    this.attachmentSource = source;
    this.attachmentPage = page;
    const data = await this.api(`/admin/attachments?source=${encodeURIComponent(source)}&page=${page}`);
    const tabs = [{ id: 'all', label: '全部' }];
    if (data.r2_available) tabs.push({ id: 'r2', label: 'R2' });
    if (data.github_configured) tabs.push({ id: 'github', label: 'GitHub' });
    const uploadHint = !data.r2_available
      ? (data.github_configured
        ? '当前未绑定 R2，上传将保存到 GitHub 附件目录'
        : '未绑定 R2，请先在设置 → 图床 / 存储配置 GitHub')
      : data.image_host_mode === 'github'
        ? '上传将保存到 GitHub 附件目录（按图床外链规则生成 URL）'
        : '上传将保存到 R2 的 attachments 目录';
    const pager = data.totalPages > 1 ? `
      <div class="toolbar" style="margin-top:1rem;justify-content:center;gap:.5rem">
        <button type="button" class="btn sm" ${page <= 1 ? 'disabled' : ''} onclick="App.pageAttachments('${source}', ${page - 1})">上一页</button>
        <span class="form-hint">${page} / ${data.totalPages}</span>
        <button type="button" class="btn sm" ${page >= data.totalPages ? 'disabled' : ''} onclick="App.pageAttachments('${source}', ${page + 1})">下一页</button>
      </div>` : '';
    const rows = data.items.map((m, i) => {
      const sourceLabel = m.source === 'github' ? 'GitHub' : 'R2';
      const date = (m.created_at && m.created_at !== new Date(0).toISOString())
        ? m.created_at.slice(0, 16).replace('T', ' ')
        : '—';
      return `<tr>
        <td data-label="文件">
          <div class="attachment-file-cell">
            ${this.attachmentIcon(m.filename)}
            <div class="attachment-file-meta">
              <span class="attachment-file-name" title="${this.esc(m.filename)}">${this.esc(this.attachmentDisplayName(m.filename))}</span>
              <span class="attachment-file-mime">${this.esc(m.mime_type || '—')}</span>
            </div>
          </div>
        </td>
        <td data-label="大小">${this.formatBytes(m.size_bytes)}</td>
        <td data-label="来源"><span class="source-badge ${m.source}">${sourceLabel}</span></td>
        <td data-label="时间">${date}</td>
        <td data-label="操作" class="attachment-actions">
          <button type="button" class="btn sm" title="复制链接" data-copy-url="${this.escAttr(m.url)}" onclick="App.copyMediaUrl(this.dataset.copyUrl)">复制</button>
          <a class="btn sm" href="${this.esc(m.url)}" target="_blank" rel="noopener">打开</a>
          <button type="button" class="btn sm danger" onclick="App.deleteAttachmentByIndex(${i})">删除</button>
        </td>
      </tr>`;
    }).join('');
    const mobileCards = data.items.map((m, i) => this.renderAttachmentMobileCard(m, i)).join('');
    this.setMain(`
      <div class="toolbar attachment-toolbar">
        <div class="page-head" style="margin:0">
          <h1>附件管理</h1>
          <p class="page-desc">共 ${data.total} 个附件 · ${uploadHint}</p>
        </div>
        <div class="toolbar-actions">
          <label class="btn primary attachment-upload-btn">上传附件<input type="file" hidden onchange="App.uploadAttachmentAdmin(this)"></label>
        </div>
      </div>
      <div class="tabs-bar attachment-tabs" style="margin-bottom:1rem">
        ${tabs.map((t) => `<button type="button" class="tab-btn${source === t.id ? ' active' : ''}" onclick="App.pageAttachments('${t.id}', 1)">${t.label}</button>`).join('')}
      </div>
      <div class="admin-desktop-only card" style="padding:0;overflow:hidden">
        <table class="data-table attachment-table">
          <thead><tr><th>文件</th><th>大小</th><th>来源</th><th>时间</th><th>操作</th></tr></thead>
          <tbody>
            ${rows || '<tr><td colspan="5" class="form-hint" style="padding:1.25rem">暂无附件，点击上方「上传附件」或于撰写文章时使用工具栏上传</td></tr>'}
          </tbody>
        </table>
      </div>
      <div class="admin-mobile-only admin-mobile-list attachment-mobile-list">
        ${mobileCards || '<p class="form-hint">暂无附件，点击上方「上传附件」或于撰写文章时使用工具栏上传</p>'}
      </div>${pager}
      <p class="form-hint attachment-foot-note" style="margin-top:1rem">附件目录可在 <a href="${this.url('settings', { tab: 'image' })}">设置 → 图床 / 存储</a> 中单独配置（GitHub 模式下默认为 <code>attachments/</code>）。</p>`);
    this._attachmentItems = data.items;
  },

  async uploadAttachmentAdmin(input) {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (file.type.startsWith('image/')) {
      this.toast('图片请使用媒体库上传');
      return;
    }
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch(this.API + '/admin/upload/file', { method: 'POST', body: fd, credentials: 'same-origin' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || '上传失败');
      this.toast(`上传成功（${data.provider === 'github' ? 'GitHub' : 'R2'}）`);
      this.pageAttachments(this.attachmentSource || 'all', 1);
    } catch (e) {
      this.toast(e.message || '上传失败');
    }
  },

  deleteAttachmentByIndex(index) {
    const item = this._attachmentItems?.[index];
    if (item) this.deleteAttachmentItem(item);
  },

  async deleteAttachmentItem(item) {
    if (!confirm('确定删除该附件？此操作不可恢复。')) return;
    try {
      if (item.source === 'github') {
        const qs = new URLSearchParams({ path: item.github_path || '' });
        if (item.github_sha) qs.set('sha', item.github_sha);
        await this.api('/admin/media/github?' + qs.toString(), { method: 'DELETE' });
      } else {
        await this.api('/admin/media/' + item.id, { method: 'DELETE' });
      }
      this.toast('已删除');
      this.pageAttachments(this.attachmentSource || 'all', this.attachmentPage || 1);
    } catch (e) {
      this.toast(e.message || '删除失败');
    }
  },

  async pageMedia(source = 'all', page = 1) {
    this.setPageTitle('media');
    this.mediaSource = source;
    this.mediaPage = page;
    const data = await this.api(`/admin/media?source=${encodeURIComponent(source)}&page=${page}`);
    const tabs = [{ id: 'all', label: '全部' }];
    if (data.r2_available) tabs.push({ id: 'r2', label: 'R2' });
    if (data.github_configured) tabs.push({ id: 'github', label: 'GitHub' });
    const uploadHint = !data.r2_available
      ? (data.github_configured
        ? '当前未绑定 R2，上传将保存到 GitHub 仓库'
        : '未绑定 R2，请先在设置 → 图床配置 GitHub')
      : data.image_host_mode === 'github'
        ? '上传将保存到 GitHub 仓库（按图床外链规则生成 URL）'
        : '上传将保存到 R2';
    const pager = data.totalPages > 1 ? `
      <div class="toolbar" style="margin-top:1rem;justify-content:center;gap:.5rem">
        <button type="button" class="btn sm" ${page <= 1 ? 'disabled' : ''} onclick="App.pageMedia('${source}', ${page - 1})">上一页</button>
        <span class="form-hint">${page} / ${data.totalPages}</span>
        <button type="button" class="btn sm" ${page >= data.totalPages ? 'disabled' : ''} onclick="App.pageMedia('${source}', ${page + 1})">下一页</button>
      </div>` : '';
    this.setMain(`
      <div class="toolbar">
        <div class="page-head" style="margin:0">
          <h1>媒体库</h1>
          <p class="page-desc">共 ${data.total} 个文件 · ${uploadHint}</p>
        </div>
        <div class="toolbar-actions">
          <label class="btn primary">上传图片<input type="file" accept="image/*" hidden onchange="App.uploadMedia(this)"></label>
        </div>
      </div>
      <div class="tabs-bar" style="margin-bottom:1rem">
        ${tabs.map((t) => `<button type="button" class="tab-btn${source === t.id ? ' active' : ''}" onclick="App.pageMedia('${t.id}', 1)">${t.label}</button>`).join('')}
      </div>
      <div class="media-grid">
        ${data.items.map((m, i) => {
          const badge = m.source === 'github'
            ? '<span class="media-badge github">GitHub</span>'
            : '<span class="media-badge r2">R2</span>';
          const displayName = this.mediaDisplayName(m.filename);
          return `<article class="media-item">
          <div class="media-thumb" onclick="App.previewMediaByIndex(${i})" title="点击预览">
            <img src="${this.esc(m.url)}" alt="${this.esc(m.filename)}" loading="lazy">
            <span class="media-thumb-overlay">预览</span>
            ${badge}
          </div>
          <div class="media-foot">
            <span class="media-meta" title="${this.esc(m.filename)}">${this.esc(displayName)}</span>
            <div class="media-icon-actions">
              <button type="button" class="media-act" title="复制链接" aria-label="复制链接" data-copy-url="${this.escAttr(m.url)}" onclick="event.stopPropagation();App.copyMediaUrl(this.dataset.copyUrl)">${this.mediaIcon('copy')}</button>
              <button type="button" class="media-act media-act-danger" title="删除" aria-label="删除" onclick="event.stopPropagation();App.deleteMediaByIndex(${i})">${this.mediaIcon('trash')}</button>
            </div>
          </div>
        </article>`;
        }).join('') || `<p class="form-hint">${data.github_configured ? '暂无媒体文件，点击上方按钮上传' : '暂无 R2 文件。配置 GitHub 图床后可在 GitHub 标签查看仓库图片。'}</p>`}
      </div>${pager}`);
    this._mediaItems = data.items;
  },

  copyMediaUrl(url) {
    navigator.clipboard.writeText(url).then(() => this.toast('已复制 URL')).catch(() => this.toast(url));
  },

  previewMedia(item) {
    if (!item?.url) return;
    this.closeModal();
    const mask = document.createElement('div');
    mask.id = 'admin-modal';
    mask.className = 'modal-mask';
    const sourceLabel = item.source === 'github' ? 'GitHub' : 'R2';
    const sizeHint = item.size_bytes ? ` · ${this.formatBytes(item.size_bytes)}` : '';
    mask.innerHTML = `<div class="modal-box media-preview-modal">
      <h2>${this.esc(item.filename || '图片预览')}</h2>
      <p class="form-hint" style="margin-top:0">${this.esc(sourceLabel)}${sizeHint}</p>
      <div class="media-preview-body">
        <img src="${this.esc(item.url)}" alt="${this.esc(item.filename || '')}">
      </div>
      <p class="form-hint media-preview-url">${this.esc(item.url)}</p>
      <div class="modal-actions">
        <button class="btn" type="button" data-copy-url="${this.escAttr(item.url)}" onclick="App.copyMediaUrl(this.dataset.copyUrl)">复制链接</button>
        <a class="btn" href="${this.esc(item.url)}" target="_blank" rel="noopener">新窗口打开</a>
        <button class="btn" type="button" onclick="App.closeModal()">关闭</button>
      </div>
    </div>`;
    mask.addEventListener('click', (e) => { if (e.target === mask) this.closeModal(); });
    document.body.appendChild(mask);
  },

  previewMediaByIndex(index) {
    const item = this._mediaItems?.[index];
    if (item) this.previewMedia(item);
  },

  async deleteMediaItem(item) {
    if (!confirm('确定删除该图片？此操作不可恢复。')) return;
    try {
      if (item.source === 'github') {
        const qs = new URLSearchParams({ path: item.github_path || '' });
        if (item.github_sha) qs.set('sha', item.github_sha);
        await this.api('/admin/media/github?' + qs.toString(), { method: 'DELETE' });
      } else {
        await this.api('/admin/media/' + item.id, { method: 'DELETE' });
      }
      this.toast('已删除');
      this.pageMedia(this.mediaSource || 'all', this.mediaPage || 1);
    } catch (e) {
      this.toast(e.message || '删除失败');
    }
  },

  deleteMediaByIndex(index) {
    const item = this._mediaItems?.[index];
    if (item) this.deleteMediaItem(item);
  },

  async deleteMedia(id) {
    await this.deleteMediaItem({ source: 'r2', id });
  },

  async uploadAdminImage(file) {
    const fd = new FormData();
    fd.append('file', file);
    const res = await fetch(this.API + '/admin/upload', { method: 'POST', body: fd, credentials: 'same-origin' });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || '上传失败');
    return data;
  },

  /** 图片 URL 字段旁：上传 / GitHub / 媒体库 / 恢复默认 */
  imageFieldActions(targetId, inputClass = '', defaultValue = null) {
    const uploadOnchange = inputClass
      ? `App.pickImageLocal(null,'${inputClass}',this)`
      : `App.pickImageLocal('${targetId}',this)`;
    const libGithub = inputClass
      ? `App.pickImageFromLibrary(null,'${inputClass}','github',this)`
      : `App.pickImageFromLibrary('${targetId}',null,'github')`;
    const libAll = inputClass
      ? `App.pickImageFromLibrary(null,'${inputClass}','all',this)`
      : `App.pickImageFromLibrary('${targetId}',null,'all')`;
    const restoreBtn = defaultValue !== null && defaultValue !== undefined
      ? (inputClass
        ? `<button type="button" class="btn sm" onclick="App.restoreImageField(null,'${inputClass}',${JSON.stringify(defaultValue)},this)">恢复默认</button>`
        : `<button type="button" class="btn sm" onclick="App.restoreImageField('${targetId}',null,${JSON.stringify(defaultValue)})">恢复默认</button>`)
      : '';
    return `<div class="img-field-actions">
      <label class="btn sm" title="从电脑选择文件上传，存储位置由「设置 → 图床」决定">上传<input type="file" accept="image/*" hidden onchange="${uploadOnchange}"></label>
      <button type="button" class="btn sm" title="从 GitHub 仓库已有图片中选择链接" onclick="${libGithub}">GitHub</button>
      <button type="button" class="btn sm" title="从媒体库已有图片中选择链接" onclick="${libAll}">媒体库</button>
      ${restoreBtn ? restoreBtn.replace('恢复默认', '默认') : ''}
    </div>`;
  },

  restoreImageField(id, className, defaultValue, contextEl) {
    this.setImageFieldValue(id, className, defaultValue, contextEl);
    this.toast('已恢复默认值');
  },

  resolveImageInput(id, className, contextEl) {
    if (id) return document.getElementById(id);
    if (className && contextEl) {
      const row = contextEl.closest('.img-field, .form-row-inline, .slider-row, .flex');
      return row?.querySelector('.' + className.split(/\s+/)[0]);
    }
    return null;
  },

  updateImageFieldPreview(el, url) {
    if (!el || !url) return;
    if (el.classList.contains('slider-img') || el.closest('.slider-row')) {
      this.updateSliderPreview(el, url);
    }
    const row = el.closest('.img-field, .form-row-inline, .flex');
    const next = row?.nextElementSibling;
    if (next?.classList?.contains('logo-preview')) {
      const img = next.querySelector('img');
      if (img) img.src = url;
      return;
    }
    const card = el.closest('.card');
    const preview = card?.querySelector('.logo-preview img');
    if (preview) preview.src = url;
  },

  setImageFieldValue(id, className, url, contextEl) {
    const el = this.resolveImageInput(id, className, contextEl);
    if (!el) return;
    el.value = url;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    this.updateImageFieldPreview(el, url);
  },

  async pickImageLocal(idOrClass, maybeClassOrInput, maybeInput) {
    let id = null;
    let className = '';
    let input;
    if (maybeInput) {
      id = idOrClass;
      className = maybeClassOrInput;
      input = maybeInput;
    } else {
      id = idOrClass;
      input = maybeClassOrInput;
    }
    const file = input?.files?.[0];
    if (!file) return;
    input.value = '';
    try {
      const data = await this.uploadAdminImage(file);
      this.setImageFieldValue(id, className, data.url, input);
      this.toast(`已上传（${data.provider === 'github' ? 'GitHub' : 'R2'}，按图床设置）`);
    } catch (e) {
      this.toast(e.message || '上传失败');
    }
  },

  pickImageFromLibrary(id, className, source, contextEl) {
    this._imagePickTarget = { id: id || null, className: className || '', contextEl: contextEl || null };
    this.openImagePickerModal(source || 'all');
  },

  closeImagePickerModal(clearTarget = true) {
    document.getElementById('image-picker-modal')?.remove();
    if (clearTarget) this._imagePickTarget = null;
  },

  async openImagePickerModal(source = 'all') {
    this.closeImagePickerModal(false);
    const mask = document.createElement('div');
    mask.id = 'image-picker-modal';
    mask.className = 'modal-mask';
    mask.innerHTML = `<div class="modal-box modal-wide">
      <h2>选择图片</h2>
      <p class="form-hint" style="margin:0">${this._imagePickTarget?.mode === 'editor' ? '点击图片插入到正文光标处' : '点击图片即可填入 URL 字段'}</p>
      <div class="image-picker-tabs" id="image-picker-tabs"></div>
      <div id="image-picker-grid" class="image-picker-grid"><p class="form-hint">加载中…</p></div>
      <div class="modal-actions">
        <button class="btn" type="button" onclick="App.closeImagePickerModal()">取消</button>
      </div>
    </div>`;
    mask.addEventListener('click', (e) => {
      if (e.target === mask) {
        this.closeImagePickerModal();
        return;
      }
      const pick = e.target.closest('.image-picker-item');
      if (pick?.dataset?.url) {
        e.preventDefault();
        this.selectPickedImage(pick.dataset.url);
      }
    });
    document.body.appendChild(mask);
    this._imagePickerSource = source;
    await this.renderImagePickerTabs();
    await this.loadImagePickerGrid(source, 1);
  },

  async renderImagePickerTabs() {
    const tabsEl = document.getElementById('image-picker-tabs');
    if (!tabsEl) return;
    let meta;
    try {
      meta = await this.api('/admin/media?source=all&page=1');
    } catch {
      tabsEl.innerHTML = '';
      return;
    }
    const tabs = [{ id: 'all', label: '全部' }];
    if (meta.r2_available) tabs.push({ id: 'r2', label: 'R2' });
    if (meta.github_configured) tabs.push({ id: 'github', label: 'GitHub' });
    const source = this._imagePickerSource || 'all';
    tabsEl.innerHTML = tabs.map((t) =>
      `<button type="button" class="btn sm${source === t.id ? ' primary' : ''}" onclick="App.loadImagePickerGrid('${t.id}', 1)">${t.label}</button>`
    ).join('');
  },

  async loadImagePickerGrid(source, page) {
    this._imagePickerSource = source;
    const grid = document.getElementById('image-picker-grid');
    if (!grid) return;
    grid.innerHTML = '<p class="form-hint">加载中…</p>';
    await this.renderImagePickerTabs();
    try {
      const data = await this.api(`/admin/media?source=${encodeURIComponent(source)}&page=${page}`);
      if (!data.items.length) {
        grid.innerHTML = `<p class="form-hint">${source === 'github' ? 'GitHub 仓库中暂无图片' : '媒体库暂无图片，可先点「上传」按图床设置上传'}</p>`;
        return;
      }
      grid.innerHTML = data.items.map((m) =>
        `<button type="button" class="image-picker-item" data-url="${this.escAttr(m.url)}" title="${this.esc(m.filename)}">
          <img src="${this.esc(m.url)}" alt="" loading="lazy">
        </button>`
      ).join('');
      if (data.totalPages > 1) {
        grid.innerHTML += `<div style="grid-column:1/-1;display:flex;justify-content:center;gap:.5rem;margin-top:.5rem">
          <button type="button" class="btn sm" ${page <= 1 ? 'disabled' : ''} onclick="App.loadImagePickerGrid('${source}', ${page - 1})">上一页</button>
          <span class="form-hint">${page} / ${data.totalPages}</span>
          <button type="button" class="btn sm" ${page >= data.totalPages ? 'disabled' : ''} onclick="App.loadImagePickerGrid('${source}', ${page + 1})">下一页</button>
        </div>`;
      }
    } catch (e) {
      grid.innerHTML = `<p class="form-hint">${this.esc(e.message || '加载失败')}</p>`;
    }
  },

  selectPickedImage(url) {
    const t = this._imagePickTarget;
    if (!t || !url) return;
    if (t.mode === 'editor' && t.textareaId) {
      const ta = document.getElementById(t.textareaId);
      if (ta) {
        const alt = (url.split('/').pop() || 'image').replace(/\.[^.]+$/, '') || 'image';
        this.insertAtCursor(ta, `\n![${alt}](${url})\n`);
      }
      this.closeImagePickerModal();
      this.toast('已插入图片');
      return;
    }
    this.setImageFieldValue(t.id, t.className, url, t.contextEl);
    this.closeImagePickerModal();
    this.toast('已选择图片');
  },

  async uploadMedia(input) {
    const file = input.files[0];
    if (!file) return;
    input.value = '';
    try {
      const data = await this.uploadAdminImage(file);
      this.toast(`上传成功（${data.provider === 'github' ? 'GitHub' : 'R2'}）`);
      this.pageMedia(this.mediaSource || 'all', 1);
    } catch (e) {
      this.toast(e.message || '上传失败');
    }
  },

  async tabThemes() {
    const data = await this.api('/admin/themes');
    const s = await this.api('/admin/settings');
    const slider = s.zibll_home_slider || {
      enabled: true,
      autoplay: true,
      interval: 4000,
      source: 'posts',
      slides: [],
    };
    const zt = s.zibll_theme || {
      user_card_cover: '/themes/zibll/img/user_t.jpg',
      user_card_cover_link: '',
      lazy_thumb: '/themes/zibll/img/thumbnail.svg',
      lazy_thumb_lg: '/themes/zibll/img/thumbnail-lg.svg',
      lazy_avatar: '/themes/zibll/img/avatar-default.png',
    };
    const isZibll = data.active === 'zibll';
    const slideRows = (slider.slides || []).map((sl, i) => this.renderSliderRow(sl, i)).join('');
    this.setTab(`
      <div class="card">
        <div class="card-title">外观 · 模板</div>
        <p class="form-hint" style="margin-bottom:1rem">选择前台使用的主题模板</p>
        ${data.themes.map((t) => `
        <div class="theme-card ${t.slug === data.active ? 'active' : ''}" onclick="App.setTheme('${t.slug}')">
          <strong>${this.esc(t.name)}</strong>
          ${t.slug === data.active ? '<p style="color:var(--primary);font-size:11px;margin-top:.5rem;font-weight:500">当前使用</p>' : ''}
        </div>`).join('')}
      </div>
      ${isZibll ? `
      <div class="card" style="margin-top:1rem">
        <div class="card-title">子比主题 · 首页幻灯片</div>
        <p class="form-hint" style="margin-bottom:1rem">对应 xiaoil.cn 顶部大图轮播。可手动配置图片；若未添加图片，将自动使用<strong>带封面图的文章</strong>作为幻灯片（需在撰写页设置封面）。</p>
        <label class="form-check"><input type="checkbox" id="zs-enabled" ${slider.enabled ? 'checked' : ''}> 启用首页幻灯片</label>
        <label class="form-check"><input type="checkbox" id="zs-autoplay" ${slider.autoplay ? 'checked' : ''}> 自动轮播</label>
        <label class="form-label">轮播间隔（毫秒）</label>
        <input class="form-control" id="zs-interval" type="number" value="${slider.interval || 4000}" style="max-width:160px">
        <label class="form-label">图片来源</label>
        <select class="form-control" id="zs-source" style="max-width:280px">
          <option value="posts" ${slider.source === 'posts' ? 'selected' : ''}>无手动图时用文章封面</option>
          <option value="manual" ${slider.source === 'manual' ? 'selected' : ''}>仅使用下方手动图片</option>
        </select>
        <div class="card-title" style="margin-top:1.25rem;font-size:14px">手动幻灯片图片</div>
        <div id="slider-rows" class="slider-rows">${slideRows || '<p class="form-hint slider-rows-empty">暂无手动图片，点击下方按钮添加</p>'}</div>
        <button type="button" class="btn slider-add-btn" onclick="App.addSliderRow()">+ 添加一张</button>
        <div class="form-save-row">
          <button class="btn primary" type="button" onclick="App.saveZibllSlider()">保存幻灯片设置</button>
        </div>
      </div>
      <div class="card" style="margin-top:1rem">
        <div class="card-title">子比主题 · 侧栏与懒加载</div>
        <p class="form-hint" style="margin-bottom:1rem">配置首页侧栏用户卡片封面，以及全站懒加载占位图（列表缩略图、幻灯片、热门文章等）。<strong>上传</strong>按「设置 → 图床」存储；<strong>选择 GitHub / 选择图片</strong>仅从已有媒体填入链接。</p>
        <label class="form-label">侧栏用户卡封面图</label>
        <div class="img-field">
          <input class="form-control" id="zt-cover" value="${this.esc(zt.user_card_cover || '')}" placeholder="https://... 或 /uploads/...">
          ${this.imageFieldActions('zt-cover', '', this.ZIBLL_IMAGE_DEFAULTS['zt-cover'])}
        </div>
        ${zt.user_card_cover ? `<div class="logo-preview"><img src="${this.esc(zt.user_card_cover)}" alt="封面预览"></div>` : ''}
        <label class="form-label">封面点击链接（可选）</label>
        <input class="form-control" id="zt-cover-link" value="${this.esc(zt.user_card_cover_link || '')}" placeholder="https://... 留空则不跳转">
        <label class="form-label">懒加载占位 · 列表缩略图</label>
        <div class="img-field">
          <input class="form-control" id="zt-lazy-thumb" value="${this.esc(zt.lazy_thumb || '')}" placeholder="/themes/zibll/img/thumbnail.svg">
          ${this.imageFieldActions('zt-lazy-thumb', '', this.ZIBLL_IMAGE_DEFAULTS['zt-lazy-thumb'])}
        </div>
        <label class="form-label">懒加载占位 · 大图（幻灯片/封面）</label>
        <div class="img-field">
          <input class="form-control" id="zt-lazy-thumb-lg" value="${this.esc(zt.lazy_thumb_lg || '')}" placeholder="/themes/zibll/img/thumbnail-lg.svg">
          ${this.imageFieldActions('zt-lazy-thumb-lg', '', this.ZIBLL_IMAGE_DEFAULTS['zt-lazy-thumb-lg'])}
        </div>
        <label class="form-label">默认头像占位</label>
        <div class="img-field">
          <input class="form-control" id="zt-lazy-avatar" value="${this.esc(zt.lazy_avatar || '')}" placeholder="/themes/zibll/img/avatar-default.png">
          ${this.imageFieldActions('zt-lazy-avatar', '', this.ZIBLL_IMAGE_DEFAULTS['zt-lazy-avatar'])}
        </div>
        <div class="form-save-row">
          <button class="btn primary" type="button" onclick="App.saveZibllTheme()">保存外观素材</button>
        </div>
      </div>` : ''}`);
  },

  addSliderRow() {
    const box = document.getElementById('slider-rows');
    if (!box) return;
    box.querySelector('.slider-rows-empty')?.remove();
    const i = box.querySelectorAll('.slider-row').length;
    box.insertAdjacentHTML('beforeend', this.renderSliderRow({}, i));
  },

  removeSliderRow(idx) {
    document.querySelector(`.slider-row[data-idx="${idx}"]`)?.remove();
  },

  collectSliderRows() {
    return [...document.querySelectorAll('#slider-rows .slider-row')].map((row) => ({
      image: row.querySelector('.slider-img')?.value?.trim() || '',
      link: row.querySelector('.slider-link')?.value?.trim() || '',
      alt: row.querySelector('.slider-alt')?.value?.trim() || '',
    })).filter((s) => s.image);
  },

  async saveZibllSlider() {
    const body = {
      enabled: document.getElementById('zs-enabled')?.checked ?? true,
      autoplay: document.getElementById('zs-autoplay')?.checked ?? true,
      interval: parseInt(document.getElementById('zs-interval')?.value || '4000', 10) || 4000,
      source: document.getElementById('zs-source')?.value || 'posts',
      slides: this.collectSliderRows(),
    };
    await this.api('/admin/settings/zibll-slider', { method: 'PUT', body: JSON.stringify(body) });
    this.toast('幻灯片设置已保存');
  },

  async saveZibllTheme() {
    const body = {
      user_card_cover: document.getElementById('zt-cover')?.value?.trim() || '',
      user_card_cover_link: document.getElementById('zt-cover-link')?.value?.trim() || '',
      lazy_thumb: document.getElementById('zt-lazy-thumb')?.value?.trim() || '',
      lazy_thumb_lg: document.getElementById('zt-lazy-thumb-lg')?.value?.trim() || '',
      lazy_avatar: document.getElementById('zt-lazy-avatar')?.value?.trim() || '',
    };
    await this.api('/admin/settings/zibll-theme', { method: 'PUT', body: JSON.stringify(body) });
    this.toast('外观素材已保存');
  },

  async setTheme(slug) {
    await this.api('/admin/themes/active', { method: 'PUT', body: JSON.stringify({ slug }) });
    this.toast('模板已切换');
    this.pageSettings('themes');
  },

  async pageThemes() {
    await this.pageSettings('themes');
  },

  async tabGeneral() {
    const s = await this.api('/admin/settings');
    this.setTab(`
      <div class="card">
        <div class="card-title">基本设置</div>
        <label class="form-label">站点标题</label>
        <input class="form-control" id="s-title" value="${this.esc(s.site_title)}">
        <label class="form-label">站点描述</label>
        <textarea class="form-control" id="s-desc" rows="3">${this.esc(s.site_description)}</textarea>
        <label class="form-label">站点 Logo（亮色）</label>
        <div class="img-field">
          <input class="form-control" id="s-logo" value="${this.esc(s.site_logo || '')}" placeholder="https://... 或 /uploads/...">
          ${this.imageFieldActions('s-logo', '', this.ZIBLL_IMAGE_DEFAULTS['s-logo'])}
        </div>
        <p class="form-hint">子比主题顶栏 Logo，建议高度 36px 左右，可从媒体库复制链接。</p>
        ${s.site_logo ? `<div class="logo-preview"><img src="${this.esc(s.site_logo)}" alt="Logo 预览"></div>` : ''}
        <label class="form-label">站点 Logo（暗色，可选）</label>
        <div class="img-field">
          <input class="form-control" id="s-logo-dark" value="${this.esc(s.site_logo_dark || '')}" placeholder="留空则与亮色 Logo 相同">
          ${this.imageFieldActions('s-logo-dark', '', this.ZIBLL_IMAGE_DEFAULTS['s-logo-dark'])}
        </div>
        <label class="form-label">每页文章数</label>
        <input class="form-control" id="s-ppp" type="number" value="${s.posts_per_page}" style="max-width:120px">
        <div class="form-save-row">
          <button class="btn primary" type="button" onclick="App.saveGeneralSettings()">保存</button>
        </div>
      </div>`);
  },

  async tabComments() {
    const s = await this.api('/admin/settings');
    this.setTab(`
      <div class="card">
        <div class="card-title">评论设置</div>
        <label class="form-check"><input type="checkbox" id="s-mod" ${s.comment_moderation ? 'checked' : ''}> 评论需要审核</label>
        <label class="form-check"><input type="checkbox" id="s-email" ${s.comment_require_email ? 'checked' : ''}> 必须填写邮箱</label>
        <label class="form-check"><input type="checkbox" id="s-guest" ${s.comment_allow_guest ? 'checked' : ''}> 允许游客评论（填写昵称）</label>
        <label class="form-check"><input type="checkbox" id="s-reqlogin" ${s.comment_require_login ? 'checked' : ''}> 必须登录才能评论</label>
        <label class="form-check"><input type="checkbox" id="s-reg" ${s.allow_registration ? 'checked' : ''}> 开放用户注册</label>
        <label class="form-label" style="margin-top:1rem">评论最少字数</label>
        <input class="form-control" id="s-comment-min" type="number" min="1" max="500" value="${s.comment_min_length ?? 2}" style="max-width:120px">
        <p class="form-hint">提交评论时正文至少包含的字数，默认 2，最大 500</p>
        <div style="margin-top:1.25rem">
          <button class="btn primary" type="button" onclick="App.saveCommentsSettings()">保存</button>
        </div>
      </div>`);
  },

  async tabCaptcha() {
    const s = await this.api('/admin/settings');
    this.setTab(`
      <div class="card">
        <div class="card-title">验证码</div>
        <p class="form-hint" style="margin-bottom:1rem">算术验证码（如 3 + 7 = ?），用于减少垃圾评论与暴力登录。可在下方分别开关。</p>
        <label class="form-check"><input type="checkbox" id="s-comment-captcha" ${s.comment_captcha ? 'checked' : ''}> 评论提交需要验证码（仅站点管理员账号除外，游客/订阅者/编辑均需填写）</label>
        <label class="form-check"><input type="checkbox" id="s-admin-login-captcha" ${s.admin_login_captcha ? 'checked' : ''}> 后台登录需要验证码</label>
        <div style="margin-top:1.25rem">
          <button class="btn primary" type="button" onclick="App.saveCaptchaSettings()">保存</button>
        </div>
      </div>`);
  },

  async tabCache() {
    const s = await this.api('/admin/settings');
    const ttlMin = Math.max(1, Math.round((s.page_cache_ttl || 300) / 60));
    this.setTab(`
      <div class="card">
        <div class="card-title">页面缓存</div>
        <p class="form-hint">开启后，访客浏览的 HTML 页面会缓存在 Cloudflare 边缘，减轻数据库压力。已登录用户始终看到最新内容。</p>
        <label class="form-check"><input type="checkbox" id="s-cache-enabled" ${s.page_cache_enabled ? 'checked' : ''}> 启用页面缓存</label>
        <label class="form-label" style="margin-top:1rem">缓存时间（分钟）</label>
        <input class="form-control" id="s-cache-ttl" type="number" min="1" max="1440" value="${ttlMin}" style="max-width:120px">
        <p class="form-hint">范围 1–1440 分钟（最长 24 小时）。缓存期间评论数、阅读量等可能略有延迟，发布或修改内容后会自动刷新。</p>
        <div class="form-save-row">
          <button class="btn primary" type="button" onclick="App.saveCacheSettings()">保存</button>
          <button class="btn" type="button" onclick="App.purgePageCache()">立即清空缓存</button>
        </div>
      </div>`);
  },

  async tabImage() {
    const ih = await this.api('/admin/settings/image-host');
    this.setTab(`
      <div class="card">
        <div class="card-title">图床 / 存储</div>
        ${!ih.r2_available ? `<div class="help-box" style="margin-bottom:1rem;border-color:#f59e0b;background:#fffbeb">
          <div class="help-box-title">未绑定 R2 存储</div>
          <p class="form-hint" style="margin:0">当前 Workers 未配置 R2（账号无法开通时常见）。<strong>所有图片上传将走 GitHub 图床</strong>，请完成下方 GitHub 配置并保存。</p>
        </div>` : ''}
        <p class="form-hint" style="margin-bottom:1rem">撰写文章时可直接粘贴或拖放图片，自动上传并插入 Markdown；非图片文件会作为附件上传并插入下载链接。</p>
        <label class="form-check"><input type="checkbox" id="ih-paste" ${ih.paste_enabled ? 'checked' : ''}> 启用编辑器粘贴/拖放上传</label>
        <label class="form-label">存储方式</label>
        <select class="form-control" id="ih-mode" onchange="App.onImageModeChange()" ${!ih.r2_available ? 'disabled' : ''}>
          <option value="r2" ${ih.mode === 'r2' ? 'selected' : ''} ${!ih.r2_available ? 'disabled' : ''}>本站 R2（默认）</option>
          <option value="github" ${ih.mode === 'github' || !ih.r2_available ? 'selected' : ''}>GitHub 仓库</option>
        </select>
        <p class="form-hint" style="margin-top:.5rem">媒体库、Logo、幻灯片、头像等后台上传均按此存储方式；图片与附件可使用不同目录（GitHub 模式下）。</p>

        <div id="ih-r2-hint" class="help-box" style="display:${ih.mode === 'github' ? 'none' : 'block'}">
          <div class="help-box-title">R2 存储说明</div>
          <p class="form-hint" style="margin:0">图片保存在 Cloudflare R2 桶中，与「媒体库」共用存储。适合部署在 Workers 且已绑定 R2 的场景，无需额外第三方账号。</p>
        </div>

        <div id="ih-github-help" class="help-box" style="display:${ih.mode === 'github' ? 'block' : 'none'}">
          <div class="help-box-title">GitHub 仓库图床说明</div>
          <ol>
            <li><strong>准备仓库</strong>：建议新建一个<strong>公开</strong>仓库专门存放图片（也可复用现有仓库）。图片会提交到指定分支的目录下，文件名自动生成。</li>
            <li><strong>获取 Token</strong>：需要对该仓库有<strong>写入（Contents）</strong>权限。Fine-grained Token 更安全，Classic Token 需勾选 <code>repo</code>（私有库）或 <code>public_repo</code>（仅公开库）。</li>
            <li><strong>填写配置</strong>：下方填入 Token、用户名/组织、仓库名、分支，以及<strong>图片目录</strong>与<strong>附件目录</strong>前缀，保存后点「测试 GitHub 连接」验证。</li>
            <li><strong>外链规则</strong>：默认通过 jsDelivr CDN 加速访问；也可改用 raw 或自定义模板。方案参考 <a href="https://github.com/XPoet/picx" target="_blank" rel="noopener">PicX</a>。</li>
          </ol>
          <div class="quick-links">
            <a class="btn" href="https://github.com/new" target="_blank" rel="noopener">新建 GitHub 仓库</a>
            <a class="btn primary" href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">获取 Fine-grained Token</a>
            <a class="btn" href="https://github.com/settings/tokens/new?scopes=repo&amp;description=Edge+Blog+Image+Host" target="_blank" rel="noopener">获取 Classic Token</a>
            <a class="btn" href="https://docs.github.com/zh/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens" target="_blank" rel="noopener">Token 官方文档</a>
          </div>
          <p class="form-hint" style="margin-top:.75rem;margin-bottom:0">Fine-grained Token：Repository access 选目标仓库 → Permissions → Contents 设为 <strong>Read and write</strong>。</p>
        </div>

        <div id="ih-github-fields" class="github-fields" style="display:${ih.mode === 'github' ? 'block' : 'none'}">
          <label class="form-label">GitHub Token</label>
          <div class="form-row-inline">
            <input class="form-control mono" id="ih-token" type="password" value="${ih.github.token_set ? this.esc(ih.github.token) : ''}" placeholder="ghp_... 或 github_pat_..." autocomplete="off">
            <button class="btn" type="button" id="ih-token-toggle" onclick="App.toggleGithubTokenVisibility()">查看</button>
          </div>
          <p class="form-hint" style="margin-top:.35rem">已保存的 Token 可点「查看」显示全文；留空保存则不会修改现有 Token。</p>
          <div class="form-grid-2" style="margin-top:.75rem">
            <div><label class="form-label">用户名 / 组织</label><input class="form-control" id="ih-owner" value="${this.esc(ih.github.owner)}" placeholder="例如 xiaoil"></div>
            <div><label class="form-label">仓库名</label><input class="form-control" id="ih-repo" value="${this.esc(ih.github.repo)}" placeholder="例如 blog-images"></div>
            <div><label class="form-label">分支</label><input class="form-control" id="ih-branch" value="${this.esc(ih.github.branch)}" placeholder="main"></div>
            <div><label class="form-label">图片目录前缀</label><input class="form-control" id="ih-path" value="${this.esc(ih.github.path)}" placeholder="images/"></div>
            <div><label class="form-label">附件目录前缀</label><input class="form-control" id="ih-attachment-path" value="${this.esc(ih.github.attachment_path)}" placeholder="attachments/"></div>
          </div>
          <label class="form-label">图片链接规则</label>
          <select class="form-control" id="ih-rule" onchange="App.onImageUrlRuleChange()">
            <option value="jsdelivr" ${ih.github.url_rule === 'jsdelivr' ? 'selected' : ''}>jsDelivr CDN (cdn.jsdelivr.net)</option>
            <option value="gcore" ${ih.github.url_rule === 'gcore' ? 'selected' : ''}>jsDelivr Gcore (gcore.jsdelivr.net)</option>
            <option value="raw" ${ih.github.url_rule === 'raw' ? 'selected' : ''}>raw.githubusercontent.com</option>
            <option value="statically" ${ih.github.url_rule === 'statically' ? 'selected' : ''}>Statically CDN</option>
            <option value="custom" ${ih.github.url_rule === 'custom' ? 'selected' : ''}>自定义</option>
          </select>
          <label class="form-label">链接模板 <span class="form-hint">变量 {owner} {repo} {branch} {path}</span></label>
          <input class="form-control mono" id="ih-template" value="${this.esc(ih.github.url_template)}" oninput="App.updateImageUrlPreview()">
          <div class="url-preview-box" style="margin-top:.75rem">
            <div class="form-hint">预览示例</div>
            <code id="ih-url-preview" style="word-break:break-all;display:block;margin-top:.25rem">${this.esc(ih.github.url_preview)}</code>
          </div>
          <div style="margin-top:1rem;display:flex;gap:.5rem;flex-wrap:wrap">
            <button class="btn" type="button" onclick="App.testImageHost()">测试 GitHub 连接</button>
          </div>
        </div>

        <div style="margin-top:1rem">
          <button class="btn primary" type="button" onclick="App.saveImageSettings()">保存</button>
        </div>
      </div>`);
    this.initImageHostForm(ih);
    this.imageHostR2Available = ih.r2_available !== false;
    this.onImageModeChange();
  },

  async tabStorage() {
    const s = await this.api('/admin/storage/stats');
    const modeLabel = s.image_host_mode === 'github' ? 'GitHub' : 'R2';
    const modeHint = s.image_host_mode === 'github' ? 'GitHub 图床' : '本站 R2';
    const r2Block = this.renderStorageProviderBlock({
      title: 'Cloudflare R2',
      status: s.r2_available ? '已绑定' : '未绑定',
      statusOk: s.r2_available,
      imageCount: s.r2.images.count,
      imageSize: s.r2.images.size_bytes,
      attachmentCount: s.r2.attachments.count,
      attachmentSize: s.r2.attachments.size_bytes,
      imageLink: s.r2_available ? `${this.url('media')}?source=r2` : '',
      attachmentLink: s.r2_available ? `${this.url('attachments')}?source=r2` : '',
    });
    const ghBlock = this.renderStorageProviderBlock({
      title: 'GitHub 仓库',
      status: s.github_configured ? '已配置' : '未配置',
      statusOk: s.github_configured,
      imageCount: s.github.images.count,
      imageSize: s.github.images.size_bytes,
      attachmentCount: s.github.attachments.count,
      attachmentSize: s.github.attachments.size_bytes,
      imageLink: s.github_configured ? `${this.url('media')}?source=github` : '',
      attachmentLink: s.github_configured ? `${this.url('attachments')}?source=github` : '',
    });
    this.setTab(`
      <div class="stats-grid storage-stats-grid">
        <div class="stat-card highlight storage-stat-card">
          <div class="stat-value">${s.total.count}</div>
          <div class="stat-label">文件总数</div>
        </div>
        <div class="stat-card storage-stat-card">
          <div class="stat-value">${this.formatBytes(s.total.size_bytes)}</div>
          <div class="stat-label">占用空间</div>
        </div>
        <div class="stat-card storage-stat-card">
          <div class="stat-value stat-value-sm">${this.esc(modeLabel)}</div>
          <div class="stat-label">当前方式 · ${this.esc(modeHint)}</div>
        </div>
      </div>
      <div class="storage-blocks">
        ${r2Block}
        ${ghBlock}
      </div>
      <div class="card storage-actions-card">
        <p class="form-hint" style="margin:0">
          在 <a href="${this.url('settings', { tab: 'image' })}">图床 / 存储</a> 切换上传方式与目录；
          <a href="${this.url('media')}">媒体库</a> 管理图片，
          <a href="${this.url('attachments')}">附件管理</a> 管理附件。
        </p>
        <div style="margin-top:.875rem">
          <button class="btn" type="button" onclick="App.pageSettings('storage')">刷新统计</button>
        </div>
      </div>`);
  },

  onImageModeChange() {
    const mode = document.getElementById('ih-mode')?.value || 'r2';
    const isGithub = mode === 'github';
    ['ih-github-help', 'ih-github-fields'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.style.display = isGithub ? 'block' : 'none';
    });
    const r2Hint = document.getElementById('ih-r2-hint');
    if (r2Hint) r2Hint.style.display = isGithub ? 'none' : 'block';
  },

  async saveGeneralSettings() {
    await this.api('/admin/settings', {
      method: 'PUT',
      body: JSON.stringify({
        site_title: document.getElementById('s-title').value,
        site_description: document.getElementById('s-desc').value,
        site_logo: document.getElementById('s-logo').value.trim(),
        site_logo_dark: document.getElementById('s-logo-dark').value.trim(),
        posts_per_page: document.getElementById('s-ppp').value,
      }),
    });
    this.toast('基本设置已保存');
  },

  async saveCommentsSettings() {
    const minRaw = parseInt(document.getElementById('s-comment-min')?.value || '2', 10);
    const comment_min_length = String(Math.min(500, Math.max(1, Number.isFinite(minRaw) ? minRaw : 2)));
    await this.api('/admin/settings', {
      method: 'PUT',
      body: JSON.stringify({
        comment_moderation: document.getElementById('s-mod').checked ? '1' : '0',
        comment_require_email: document.getElementById('s-email').checked ? '1' : '0',
        comment_allow_guest: document.getElementById('s-guest').checked ? '1' : '0',
        comment_require_login: document.getElementById('s-reqlogin').checked ? '1' : '0',
        allow_registration: document.getElementById('s-reg').checked ? '1' : '0',
        comment_min_length,
      }),
    });
    this.toast('评论设置已保存');
  },

  async saveCaptchaSettings() {
    await this.api('/admin/settings', {
      method: 'PUT',
      body: JSON.stringify({
        comment_captcha: document.getElementById('s-comment-captcha').checked ? '1' : '0',
        admin_login_captcha: document.getElementById('s-admin-login-captcha').checked ? '1' : '0',
      }),
    });
    await this.loadAuthConfig();
    this.toast('验证码设置已保存');
  },

  async saveCacheSettings() {
    const minRaw = parseInt(document.getElementById('s-cache-ttl')?.value || '5', 10);
    const minutes = Math.min(1440, Math.max(1, Number.isFinite(minRaw) ? minRaw : 5));
    await this.api('/admin/settings', {
      method: 'PUT',
      body: JSON.stringify({
        page_cache_enabled: document.getElementById('s-cache-enabled').checked ? '1' : '0',
        page_cache_ttl: String(minutes * 60),
      }),
    });
    this.toast('缓存设置已保存');
  },

  async purgePageCache() {
    await this.api('/admin/settings/cache/purge', { method: 'POST' });
    this.toast('页面缓存已清空');
  },

  async saveImageSettings() {
    const token = document.getElementById('ih-token').value;
    const ihBody = {
      paste_enabled: document.getElementById('ih-paste').checked,
      mode: this.imageHostR2Available === false ? 'github' : document.getElementById('ih-mode').value,
      github_owner: document.getElementById('ih-owner').value,
      github_repo: document.getElementById('ih-repo').value,
      github_branch: document.getElementById('ih-branch').value,
      github_path: document.getElementById('ih-path').value,
      github_attachment_path: document.getElementById('ih-attachment-path').value,
      github_url_rule: document.getElementById('ih-rule').value,
      github_url_template: document.getElementById('ih-template').value,
    };
    if (token && !token.includes('****')) ihBody.github_token = token;
    await this.api('/admin/settings/image-host', { method: 'PUT', body: JSON.stringify(ihBody) });
    this.toast('图床设置已保存');
  },

  IMAGE_URL_PRESETS: {
    jsdelivr: 'https://cdn.jsdelivr.net/gh/{owner}/{repo}@{branch}/{path}',
    gcore: 'https://gcore.jsdelivr.net/gh/{owner}/{repo}@{branch}/{path}',
    raw: 'https://raw.githubusercontent.com/{owner}/{repo}/{branch}/{path}',
    statically: 'https://cdn.statically.io/gh/{owner}/{repo}@{branch}/{path}',
  },

  toggleGithubTokenVisibility() {
    const el = document.getElementById('ih-token');
    const btn = document.getElementById('ih-token-toggle');
    if (!el || !btn) return;
    const show = el.type === 'password';
    el.type = show ? 'text' : 'password';
    btn.textContent = show ? '隐藏' : '查看';
  },

  initImageHostForm(ih) {
    const ruleEl = document.getElementById('ih-rule');
    const tplEl = document.getElementById('ih-template');
    if (!ruleEl || !tplEl) return;
    const rule = ih.github.url_rule === 'custom' ? 'custom' : (this.IMAGE_URL_PRESETS[ih.github.url_rule] ? ih.github.url_rule : 'jsdelivr');
    ruleEl.value = rule;
    tplEl.value = ih.github.url_template || this.IMAGE_URL_PRESETS[rule] || this.IMAGE_URL_PRESETS.jsdelivr;
    tplEl.readOnly = rule !== 'custom';
    ['ih-owner', 'ih-repo', 'ih-branch', 'ih-path'].forEach((id) => {
      document.getElementById(id)?.addEventListener('input', () => this.updateImageUrlPreview());
    });
    this.updateImageUrlPreview();
  },

  onImageUrlRuleChange() {
    const rule = document.getElementById('ih-rule').value;
    const tplEl = document.getElementById('ih-template');
    if (!tplEl) return;
    if (rule === 'custom') {
      tplEl.readOnly = false;
      if (Object.values(this.IMAGE_URL_PRESETS).includes(tplEl.value)) {
        tplEl.focus();
      }
    } else {
      tplEl.value = this.IMAGE_URL_PRESETS[rule] || this.IMAGE_URL_PRESETS.jsdelivr;
      tplEl.readOnly = true;
    }
    this.updateImageUrlPreview();
  },

  updateImageUrlPreview() {
    const owner = document.getElementById('ih-owner')?.value || 'username';
    const repo = document.getElementById('ih-repo')?.value || 'repo';
    const branch = document.getElementById('ih-branch')?.value || 'main';
    const pathPrefix = (document.getElementById('ih-path')?.value || 'images/').replace(/^\/+|\/+$/g, '');
    const filePath = (pathPrefix ? pathPrefix + '/' : '') + 'example.png';
    const template = document.getElementById('ih-template')?.value || this.IMAGE_URL_PRESETS.jsdelivr;
    const url = template
      .replace(/\{owner\}/g, owner)
      .replace(/\{repo\}/g, repo)
      .replace(/\{branch\}/g, branch)
      .replace(/\{path\}/g, filePath);
    const el = document.getElementById('ih-url-preview');
    if (el) el.textContent = url;
  },

  async saveSettings() {
    await this.saveGeneralSettings();
    await this.saveCommentsSettings();
    await this.saveImageSettings();
  },

  async testImageHost() {
    try {
      const token = document.getElementById('ih-token').value;
      if (token && !token.includes('****')) {
        await this.api('/admin/settings/image-host', {
          method: 'PUT',
          body: JSON.stringify({
            github_owner: document.getElementById('ih-owner').value,
            github_repo: document.getElementById('ih-repo').value,
            github_branch: document.getElementById('ih-branch').value,
            github_token: token,
          }),
        });
      }
      const r = await this.api('/admin/settings/image-host/test', { method: 'POST' });
      this.toast(r.message || '连接成功');
    } catch (e) {
      this.toast(e.message);
    }
  },

  insertAtCursor(ta, text) {
    const start = ta.selectionStart;
    const end = ta.selectionEnd;
    ta.value = ta.value.slice(0, start) + text + ta.value.slice(end);
    ta.selectionStart = ta.selectionEnd = start + text.length;
    ta.focus();
    ta.dispatchEvent(new Event('input', { bubbles: true }));
  },

  async pasteUploadImage(ta, file) {
    ta.classList.add('uploading');
    this.toast('正在上传图片...');
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch(this.API + '/admin/upload/image', {
        method: 'POST',
        body: fd,
        credentials: 'same-origin',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || '上传失败');
      const alt = (file.name || 'image').replace(/\.[^.]+$/, '') || 'image';
      this.insertAtCursor(ta, `\n![${alt}](${data.url})\n`);
      this.toast(`图片已上传（${data.provider === 'github' ? 'GitHub' : 'R2'}）`);
      const previewId = ta.id === 'w-content' ? 'w-preview' : ta.id === 'pg-content' ? 'pg-preview' : null;
      const preview = previewId ? document.getElementById(previewId) : null;
      const wrap = ta.closest('.write-editor-wrap');
      if (preview && wrap && (wrap.classList.contains('mode-preview') || wrap.classList.contains('mode-split'))) {
        await this.updateWritePreview(ta.id, previewId);
      }
    } catch (e) {
      this.toast(e.message);
    } finally {
      ta.classList.remove('uploading');
    }
  },

  async pasteUploadAttachment(ta, file) {
    ta.classList.add('uploading');
    this.toast('正在上传附件...');
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch(this.API + '/admin/upload/file', {
        method: 'POST',
        body: fd,
        credentials: 'same-origin',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || '上传失败');
      const label = data.filename || file.name || '附件';
      this.insertAtCursor(ta, `\n[${label}](${data.url})\n`);
      this.toast(`附件已上传（${data.provider === 'github' ? 'GitHub' : 'R2'}）`);
      const previewId = ta.id === 'w-content' ? 'w-preview' : ta.id === 'pg-content' ? 'pg-preview' : null;
      const preview = previewId ? document.getElementById(previewId) : null;
      const wrap = ta.closest('.write-editor-wrap');
      if (preview && wrap && (wrap.classList.contains('mode-preview') || wrap.classList.contains('mode-split'))) {
        await this.updateWritePreview(ta.id, previewId);
      }
    } catch (e) {
      this.toast(e.message);
    } finally {
      ta.classList.remove('uploading');
    }
  },

  setWriteEditorMode(textareaId, previewId, mode) {
    const ta = document.getElementById(textareaId);
    const preview = document.getElementById(previewId);
    const wrap = ta?.closest('.write-editor-wrap');
    if (!ta || !preview || !wrap) return;
    wrap.classList.remove('mode-edit', 'mode-preview', 'mode-split');
    wrap.classList.add(`mode-${mode}`);
    wrap.querySelectorAll('[data-editor-mode]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.editorMode === mode);
    });
    if (mode === 'preview') {
      ta.hidden = true;
      preview.hidden = false;
      this.updateWritePreview(textareaId, previewId);
      return;
    }
    if (mode === 'split') {
      ta.hidden = false;
      preview.hidden = false;
      this.updateWritePreview(textareaId, previewId);
      return;
    }
    ta.hidden = false;
    preview.hidden = true;
  },

  async updateWritePreview(textareaId, previewId) {
    const ta = document.getElementById(textareaId);
    const preview = document.getElementById(previewId);
    if (!ta || !preview) return;
    const key = `${textareaId}:${previewId}`;
    const seq = ((this._editorPreviewSeq ||= {})[key] = ((this._editorPreviewSeq[key] || 0) + 1));
    preview.innerHTML = '<p class="form-hint">渲染中...</p>';
    try {
      const data = await this.api('/admin/preview/markdown', {
        method: 'POST',
        body: JSON.stringify({ content: ta.value }),
      });
      if (seq !== this._editorPreviewSeq[key]) return;
      preview.innerHTML = data.html || '<p class="form-hint">暂无内容</p>';
    } catch (e) {
      if (seq !== this._editorPreviewSeq[key]) return;
      preview.innerHTML = `<p class="form-hint">${this.esc(e.message || '预览失败')}</p>`;
    }
  },

  insertCodeBlock(textareaId, lang = 'javascript') {
    const ta = document.getElementById(textareaId);
    if (!ta) return;
    const snippet = `\n\`\`\`${lang}\n// 在此输入代码\n\`\`\`\n`;
    const start = ta.selectionStart ?? ta.value.length;
    const end = ta.selectionEnd ?? start;
    ta.value = ta.value.slice(0, start) + snippet + ta.value.slice(end);
    const cursor = start + snippet.indexOf('// 在此输入代码');
    ta.focus();
    ta.setSelectionRange(cursor, cursor + '// 在此输入代码'.length);
  },

  bindEditorPaste(textareaId) {
    const ta = document.getElementById(textareaId);
    if (!ta || ta.dataset.pasteBound) return;
    ta.dataset.pasteBound = '1';

    ta.addEventListener('paste', (e) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          e.preventDefault();
          const file = item.getAsFile();
          if (file) this.pasteUploadImage(ta, file);
          return;
        }
      }
    });

    ta.addEventListener('dragover', (e) => {
      if ([...e.dataTransfer?.types || []].includes('Files')) {
        e.preventDefault();
        ta.classList.add('drag-over');
      }
    });
    ta.addEventListener('dragleave', () => ta.classList.remove('drag-over'));
    ta.addEventListener('drop', (e) => {
      e.preventDefault();
      ta.classList.remove('drag-over');
      const files = [...(e.dataTransfer?.files || [])];
      const imageFile = files.find((f) => f.type.startsWith('image/'));
      if (imageFile) {
        this.pasteUploadImage(ta, imageFile);
        return;
      }
      const otherFile = files.find((f) => !f.type.startsWith('image/'));
      if (otherFile) this.pasteUploadAttachment(ta, otherFile);
    });
  },

  async tabRoutes() {
    const [s, preview] = await Promise.all([
      this.api('/admin/settings'),
      this.api('/admin/routes/preview'),
    ]);
    this.state.routePreview = preview;
    const r = s.routes;
    const realRow2 = (key, typeLabel) => {
      const ex = preview.examples[key];
      const t = preview.templates[key];
      const link = `<a href="${this.esc(ex.url)}" target="_blank" rel="noopener">${this.esc(ex.url)}</a>`;
      const note = ex.exists
        ? `<span class="real-title">《${this.esc(ex.title)}》</span>`
        : `<span class="real-fallback">（暂无${typeLabel}，占位示例）</span>`;
      return `<tr>
        <td>${typeLabel}</td>
        <td><code class="tpl">${this.esc(t)}</code></td>
        <td class="real-url">${link} ${note}</td>
      </tr>`;
    };
    const live = (tplStr, useSuffix) => this.esc(this.buildRouteUrl(tplStr, useSuffix ? r.pageSuffix : ''));
    this.setTab(`
      <div class="route-preview-box" id="route-current-box">
        <h3>当前路由 · 真实地址示例</h3>
        <p style="font-size:12px;color:#666;margin-bottom:.75rem">根据站点现有内容自动生成，无需修改即可查看当前配置下的真实 URL，点击可打开验证。</p>
        <table class="route-preview-table route-preview-real">
          <thead><tr><th>类型</th><th>路由模板</th><th>真实示例</th></tr></thead>
          <tbody>
            ${realRow2('post', '文章')}
            ${realRow2('category', '分类')}
            ${realRow2('page', '独立页面')}
            ${realRow2('archive', '归档')}
            ${realRow2('tag', '标签')}
            ${realRow2('keyword', '关键词')}
            ${realRow2('search', '搜索')}
          </tbody>
        </table>
      </div>
      <div class="card preset-list">
        <p style="margin-bottom:.75rem;color:#888;font-size:13px">快速预设（Typecho 风格）</p>
        <label><input type="radio" name="preset" value="default" ${s.permalink_style === 'default' ? 'checked' : ''}> 默认 <code>/post/{slug}</code></label>
        <label><input type="radio" name="preset" value="typecho_id" ${s.permalink_style === 'typecho_id' ? 'checked' : ''}> 按 ID <code>/archives/{id}</code></label>
        <label><input type="radio" name="preset" value="typecho_slug" ${s.permalink_style === 'typecho_slug' ? 'checked' : ''}> 按 Slug <code>/archives/{slug}.html</code></label>
        <label><input type="radio" name="preset" value="date" ${s.permalink_style === 'date' ? 'checked' : ''}> 按日期 <code>/archives/{year}/{month}/{day}/{slug}.html</code></label>
        <label><input type="radio" name="preset" value="category" ${s.permalink_style === 'category' ? 'checked' : ''}> 按分类 <code>/{category}/{slug}.html</code></label>
        <button class="btn primary" style="margin-top:.75rem" onclick="App.applyPreset()">应用预设</button>
      </div>
      <div class="card">
        <p style="margin-bottom:1rem;color:#888;font-size:13px">修改下方模板时，实时预览会基于站点真实数据更新（与上方示例同步）。</p>
        <div class="route-field">
          <label>文章路径</label>
          <input id="r-post" value="${this.esc(r.post)}" oninput="App.updateRoutePreviews()">
          <div class="preview">实时预览：<code id="live-post">${live(r.post, true)}</code> <span id="live-post-title" class="real-title"></span></div>
        </div>
        <div class="route-field">
          <label>分类路径</label>
          <input id="r-cat" value="${this.esc(r.category)}" oninput="App.updateRoutePreviews()">
          <div class="preview">实时预览：<code id="live-category">${live(r.category)}</code> <span id="live-category-title" class="real-title"></span></div>
        </div>
        <div class="route-field">
          <label>独立页面</label>
          <input id="r-page" value="${this.esc(r.page)}" oninput="App.updateRoutePreviews()">
          <div class="preview">实时预览：<code id="live-page">${live(r.page, true)}</code> <span id="live-page-title" class="real-title"></span></div>
        </div>
        <div class="route-field">
          <label>归档路径</label>
          <input id="r-archive" value="${this.esc(r.archive)}" oninput="App.updateRoutePreviews()">
          <div class="preview">实时预览：<code id="live-archive">${live(r.archive)}</code> <span id="live-archive-title" class="real-title"></span></div>
        </div>
        <div class="route-field">
          <label>标签路径</label>
          <input id="r-tag" value="${this.esc(r.tag)}" oninput="App.updateRoutePreviews()">
          <div class="preview">实时预览：<code id="live-tag">${live(r.tag)}</code> <span id="live-tag-title" class="real-title"></span></div>
        </div>
        <div class="route-field">
          <label>关键词路径</label>
          <input id="r-kw" value="${this.esc(r.keyword)}" oninput="App.updateRoutePreviews()">
          <div class="preview">实时预览：<code id="live-keyword">${live(r.keyword)}</code> <span id="live-keyword-title" class="real-title"></span></div>
        </div>
        <div class="route-field">
          <label>搜索路径</label>
          <input id="r-search" value="${this.esc(r.search)}" oninput="App.updateRoutePreviews()">
          <div class="preview">实时预览：<code id="live-search">${this.esc(preview.examples.search.url)}</code></div>
        </div>
        <div class="route-field">
          <label>页面后缀</label>
          <input id="r-suffix" value="${this.esc(r.pageSuffix)}" placeholder=".html" oninput="App.updateRoutePreviews()">
        </div>
        <div class="route-field">
          <label>搜索参数名</label>
          <input id="r-param" value="${this.esc(r.searchParam)}" placeholder="q" oninput="App.updateRoutePreviews()">
        </div>
        <button class="btn primary" onclick="App.saveRoutes()">保存</button>
      </div>`);
    this.updateRoutePreviews();
  },

  async pageRoutes() {
    await this.pageSettings('routes');
  },

  routeSamples() {
    const s = this.state.routePreview?.samples;
    if (s) {
      return {
        slug: s.slug,
        id: String(s.id),
        year: s.year,
        month: s.month,
        day: s.day,
        category: s.category,
      };
    }
    return { slug: 'hello-world', id: '1', year: '2026', month: '06', day: '22', category: 'default' };
  },

  buildRouteUrl(template, suffix = '') {
    if (!template) return '/';
    const s = this.routeSamples();
    let url = template
      .replace(/\{slug\}/g, s.slug)
      .replace(/\{id\}/g, s.id)
      .replace(/\{year\}/g, s.year)
      .replace(/\{month\}/g, s.month)
      .replace(/\{day\}/g, s.day)
      .replace(/\{category\}/g, s.category);
    if (suffix && !url.endsWith(suffix)) url += suffix;
    return url;
  },

  updateRoutePreviews() {
    const suffix = document.getElementById('r-suffix')?.value || '';
    const param = document.getElementById('r-param')?.value || 'q';
    const search = document.getElementById('r-search')?.value || '/search';
    const p = this.state.routePreview?.examples;
    const fields = [
      ['post', 'r-post', true, 'live-post-title'],
      ['category', 'r-cat', false, 'live-category-title'],
      ['page', 'r-page', true, 'live-page-title'],
      ['archive', 'r-archive', false, 'live-archive-title'],
      ['tag', 'r-tag', false, 'live-tag-title'],
      ['keyword', 'r-kw', false, 'live-keyword-title'],
    ];
    for (const [name, inputId, useSuffix, titleId] of fields) {
      const tpl = document.getElementById(inputId)?.value || '';
      const url = this.buildRouteUrl(tpl, useSuffix ? suffix : '');
      const live = document.getElementById('live-' + name);
      if (live) live.textContent = url;
      const titleEl = document.getElementById(titleId);
      if (titleEl && p?.[name]) {
        titleEl.textContent = p[name].exists ? `《${p[name].title}》` : '（占位示例）';
      }
    }
    const searchUrl = `${search}?${param}=示例`;
    const liveSearch = document.getElementById('live-search');
    if (liveSearch) liveSearch.textContent = searchUrl;
  },

  async applyPreset() {
    const preset = document.querySelector('input[name=preset]:checked')?.value;
    if (!preset) return this.toast('请选择一个预设');
    await this.api('/admin/settings/permalink', { method: 'PUT', body: JSON.stringify({ preset }) });
    this.toast('预设已应用');
    this.pageSettings('routes');
  },

  async saveRoutes() {
    await this.api('/admin/settings/routes', {
      method: 'PUT',
      body: JSON.stringify({
        post: document.getElementById('r-post').value,
        category: document.getElementById('r-cat').value,
        page: document.getElementById('r-page').value,
        archive: document.getElementById('r-archive').value,
        tag: document.getElementById('r-tag').value,
        keyword: document.getElementById('r-kw').value,
        search: document.getElementById('r-search').value,
        searchParam: document.getElementById('r-param')?.value || 'q',
        pageSuffix: document.getElementById('r-suffix').value,
      }),
    });
    this.toast('永久链接已保存');
    this.pageSettings('routes');
  },

  async tabWidgets() {
    const s = await this.api('/admin/settings');
    const w = s.widgets;
    this.setTab(`
      <div class="card widget-check">
        <div class="card-title">侧边栏组件</div>
        <p class="form-hint" style="margin-bottom:.75rem">勾选要在前台侧边栏显示的组件（Typecho Widget 风格）</p>
        ${[
          ['recent_posts', '最新文章'],
          ['recent_comments', '最新回复'],
          ['categories', '分类列表'],
          ['archives', '按月归档'],
          ['tag_cloud', '标签云'],
          ['keyword_cloud', '关键词云'],
          ['search', '搜索框'],
        ]
          .map(([key, label]) => `<label><input type="checkbox" id="w-${key}" ${w[key] ? 'checked' : ''}> ${label}</label>`)
          .join('')}
        <button class="btn primary" style="margin-top:1rem" onclick="App.saveWidgets()">保存</button>
      </div>`);
  },

  async saveWidgets() {
    const keys = ['recent_posts', 'recent_comments', 'categories', 'archives', 'tag_cloud', 'keyword_cloud', 'search'];
    const widgets = {};
    keys.forEach((k) => (widgets[k] = document.getElementById('w-' + k).checked));
    await this.api('/admin/settings/widgets', { method: 'PUT', body: JSON.stringify(widgets) });
    this.toast('侧边栏已保存');
    this.pageSettings('widgets');
  },

  async pageWidgets() {
    await this.pageSettings('widgets');
  },

  async tabAccount() {
    const me = await this.api('/auth/me');
    this.setTab(`
      <div class="card">
        <div class="card-title">个人账号</div>
        <p style="margin-bottom:1rem">用户名：<strong>${this.esc(me.user.username)}</strong> · 角色：${this.esc(me.user.role)}</p>
        <label class="form-label">显示名称（昵称）</label>
        <input class="form-control" id="profile-name" value="${this.esc(me.user.display_name || me.user.username)}">
        <p class="form-hint">前台评论、页头等处显示的名称</p>
        <label class="form-label">邮箱</label>
        <input class="form-control" id="profile-email" type="email" value="${this.esc(me.user.email || '')}">
        <p class="form-hint">填写真实邮箱可使用 Gravatar 头像</p>
        <label class="form-label">头像</label>
        <div class="img-field">
          <input class="form-control" id="profile-avatar" value="${this.esc(me.user.avatar_url || '')}" placeholder="https://... 或 /uploads/...">
          ${this.imageFieldActions('profile-avatar', '', this.ZIBLL_IMAGE_DEFAULTS['profile-avatar'])}
        </div>
        <p class="form-hint">上传图片或填写图片地址；留空则使用邮箱 Gravatar 或主题默认头像</p>
        <div style="margin-top:1rem" class="form-save-row">
          <button class="btn primary" type="button" onclick="App.saveProfile()">保存资料</button>
        </div>
      </div>
      <div class="card">
        <div class="card-title">修改密码</div>
        <label class="form-label">当前密码</label>
        <input class="form-control" id="pw-old" type="password">
        <label class="form-label">新密码</label>
        <input class="form-control" id="pw-new" type="password">
        <label class="form-label">确认新密码</label>
        <input class="form-control" id="pw-confirm" type="password">
        <div style="margin-top:1rem">
          <button class="btn primary" type="button" onclick="App.changePassword()">更新密码</button>
        </div>
      </div>`);
  },

  async saveProfile() {
    const display_name = document.getElementById('profile-name').value.trim();
    const email = document.getElementById('profile-email').value.trim();
    const avatar_url = document.getElementById('profile-avatar')?.value?.trim() || '';
    if (display_name.length < 2) {
      this.toast('显示名称至少 2 个字符');
      return;
    }
    await this.api('/auth/profile', {
      method: 'PUT',
      body: JSON.stringify({ display_name, email, avatar_url }),
    });
    this.toast('资料已保存');
    this.pageSettings('account');
  },

  async pageAccount() {
    await this.pageSettings('account');
  },

  async changePassword() {
    const old_password = document.getElementById('pw-old').value;
    const new_password = document.getElementById('pw-new').value;
    const confirm = document.getElementById('pw-confirm').value;
    if (new_password !== confirm) {
      this.toast('两次输入的新密码不一致');
      return;
    }
    await this.api('/admin/account/password', {
      method: 'PUT',
      body: JSON.stringify({ old_password, new_password }),
    });
    this.toast('密码已更新');
    this.pageSettings('account');
  },

  async tabUsers() {
    const users = await this.api('/admin/users');
    const roleLabel = { administrator: '管理员', editor: '编辑', subscriber: '订阅者' };
    this.setTab(`
      <div class="card">
        <div class="card-title">添加用户</div>
        <div class="users-add-form">
          <div><label class="form-label">用户名</label><input class="form-control" id="nu-user"></div>
          <div><label class="form-label">密码</label><input class="form-control" id="nu-pass" type="password"></div>
          <div><label class="form-label">角色</label>
            <select class="form-control" id="nu-role">
              <option value="subscriber">订阅者</option>
              <option value="editor">编辑</option>
              <option value="administrator">管理员</option>
            </select>
          </div>
          <button class="btn primary" type="button" onclick="App.createUser()">添加</button>
        </div>
      </div>
      <div class="admin-mobile-only admin-mobile-list">
        ${users.map((u) => this.renderSimpleMobileCard(
          `<strong>${this.esc(u.display_name || u.username)}</strong> <span class="muted-color">@${this.esc(u.username)}</span>`,
          `${roleLabel[u.role] || u.role} · ${u.status === 'active' ? '正常' : '禁用'}${u.email ? ` · ${this.esc(u.email)}` : ''}`,
          `<button type="button" class="btn sm" onclick="App.editUser(${u.id})">编辑</button>
           <button type="button" class="btn sm danger" onclick="App.deleteUser(${u.id})">删除</button>`
        )).join('') || '<div class="admin-mobile-empty">暂无用户</div>'}
      </div>
      <div class="admin-desktop-only card table-wrap">
        <table class="data-table">
        <thead><tr><th class="col-compact">ID</th><th>用户名</th><th>显示名</th><th>邮箱</th><th class="col-compact">角色</th><th class="col-compact">状态</th><th class="col-actions">操作</th></tr></thead>
        <tbody>${users.map((u) => `<tr>
          <td>${u.id}</td>
          <td>${this.esc(u.username)}</td>
          <td>${this.esc(u.display_name)}</td>
          <td>${this.esc(u.email)}</td>
          <td>${roleLabel[u.role] || u.role}</td>
          <td>${u.status === 'active' ? '正常' : '禁用'}</td>
          <td>
            <button class="btn sm" onclick="App.editUser(${u.id})">编辑</button>
            <button class="btn sm danger" onclick="App.deleteUser(${u.id})">删除</button>
          </td>
        </tr>`).join('')}</tbody>
        </table>
      </div>`);
    this._users = users;
  },

  async pageUsers() {
    await this.pageSettings('users');
  },

  async createUser() {
    await this.api('/admin/users', {
      method: 'POST',
      body: JSON.stringify({
        username: document.getElementById('nu-user').value,
        password: document.getElementById('nu-pass').value,
        role: document.getElementById('nu-role').value,
      }),
    });
    this.toast('用户已创建');
    this.pageSettings('users');
  },

  async editUser(id) {
    const u = this._users.find((x) => x.id === id);
    if (!u) return;
    this.showModal(
      `编辑用户：${this.esc(u.username)}`,
      `<p class="form-hint" style="margin-bottom:1rem">用户名 <strong>${this.esc(u.username)}</strong> 创建后不可修改</p>
      <label class="form-label">显示名称</label>
      <input class="form-control" id="eu-name" value="${this.esc(u.display_name || u.username)}">
      <label class="form-label">邮箱</label>
      <input class="form-control" id="eu-email" type="email" value="${this.esc(u.email || '')}">
      <label class="form-label">角色</label>
      <select class="form-control" id="eu-role">
        <option value="subscriber"${u.role === 'subscriber' ? ' selected' : ''}>订阅者</option>
        <option value="editor"${u.role === 'editor' ? ' selected' : ''}>编辑</option>
        <option value="administrator"${u.role === 'administrator' ? ' selected' : ''}>管理员</option>
      </select>
      <label class="form-label">状态</label>
      <select class="form-control" id="eu-status">
        <option value="active"${u.status === 'active' ? ' selected' : ''}>正常</option>
        <option value="disabled"${u.status === 'disabled' ? ' selected' : ''}>禁用</option>
      </select>
      <label class="form-label">新密码</label>
      <input class="form-control" id="eu-pass" type="password" placeholder="留空则不修改" autocomplete="new-password">`,
      async () => {
        const display_name = document.getElementById('eu-name').value.trim();
        const email = document.getElementById('eu-email').value.trim();
        const role = document.getElementById('eu-role').value;
        const status = document.getElementById('eu-status').value;
        const password = document.getElementById('eu-pass').value;
        if (!display_name) {
          this.toast('显示名称不能为空');
          return;
        }
        const body = { display_name, email, role, status };
        if (password) body.password = password;
        await this.api('/admin/users/' + id, { method: 'PUT', body: JSON.stringify(body) });
        this.closeModal();
        this.toast('已保存');
        this.pageSettings('users');
      }
    );
  },

  async deleteUser(id) {
    if (!confirm('确定删除该用户？')) return;
    await this.api('/admin/users/' + id, { method: 'DELETE' });
    this.toast('已删除');
    this.pageSettings('users');
  },

  async tabBackup() {
    this.setTab(`
      <div class="card">
        <div class="card-title">导出备份</div>
        <p class="form-hint">导出全部数据库内容为 JSON 文件（含用户密码哈希、文章、评论、设置等）。媒体文件本身在 R2 中，需单独备份。</p>
        <button class="btn primary" type="button" onclick="App.exportBackup()">下载备份</button>
      </div>
      <div class="card">
        <div class="card-title">导入备份</div>
        <p class="form-hint" style="color:var(--danger)"><strong>警告：</strong>导入将清空现有全部数据并替换为备份内容，此操作不可撤销。</p>
        <input type="file" id="backup-file" accept=".json,application/json" class="form-control" style="margin-top:.75rem">
        <button class="btn danger" type="button" style="margin-top:.75rem" onclick="App.importBackup()">导入备份</button>
      </div>`);
  },

  async pageBackup() {
    await this.pageSettings('backup');
  },

  async exportBackup() {
    const res = await fetch(this.API + '/admin/backup/export', { credentials: 'same-origin' });
    if (!res.ok) throw new Error('Export failed');
    const data = await res.json();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'edge-blog-backup-' + new Date().toISOString().slice(0, 10) + '.json';
    a.click();
    URL.revokeObjectURL(a.href);
    this.toast('备份已下载');
  },

  async importBackup() {
    const file = document.getElementById('backup-file').files[0];
    if (!file) { this.toast('请选择备份文件'); return; }
    if (!confirm('确定导入？现有数据将被完全覆盖！')) return;
    const text = await file.text();
    const data = JSON.parse(text);
    await this.api('/admin/backup/import', { method: 'POST', body: JSON.stringify(data) });
    this.toast('导入成功，请重新登录');
    setTimeout(() => this.logout(), 1500);
  },

  init() {
    this._authReady = false;
    this.bindMobileNav();
    this.bindAdminRouter();
    this.loadAuthConfig();
    this.api('/auth/me')
      .then(async (data) => {
        if (!['administrator', 'editor'].includes(data.user.role)) throw new Error('No admin access');
        this.state.user = data.user;
        this._authReady = true;
        this.showApp();
        document.getElementById('user-name').textContent = data.user.username;
        const route = this.parseRoute();
        await this.renderPage(route.page, route);
      })
      .catch(() => {
        this._authReady = true;
        this.showLogin();
      });
  },
};

App.init();
