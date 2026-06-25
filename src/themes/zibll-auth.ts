import type { PublicUser } from "../lib/types";

export function renderZibllAuthModal(allowRegister: boolean): string {
  const registerTab = allowRegister
    ? `<li><a href="javascript:;" data-auth-tab="register">注册</a></li>`
    : "";
  const registerForm = allowRegister
    ? `<form id="blog-auth-register" class="blog-auth-pane hidden" onsubmit="return BlogAuth.register(event)">
<input type="text" name="username" class="form-control" placeholder="用户名" required autocomplete="username">
<input type="password" name="password" class="form-control" placeholder="密码（至少6位）" required minlength="6" autocomplete="new-password">
<input type="email" name="email" class="form-control" placeholder="邮箱（选填）" autocomplete="email">
<input type="text" name="display_name" class="form-control" placeholder="显示名称（选填）">
<button type="submit" class="but jb-yellow padding-lg btn-block">注册</button>
</form>`
    : "";

  return `<div id="blog-auth-modal" class="blog-auth-overlay" hidden aria-hidden="true">
<div class="blog-auth-dialog" role="dialog" aria-modal="true" aria-labelledby="blog-auth-title">
<button type="button" class="blog-auth-close" aria-label="关闭">&times;</button>
<div class="title-theme mb20" id="blog-auth-title">用户登录</div>
<ul class="list-inline tab-nav-theme text-center mb20 blog-auth-tabs">
<li class="active"><a href="javascript:;" data-auth-tab="login">登录</a></li>
${registerTab}
</ul>
<form id="blog-auth-login" class="blog-auth-pane" onsubmit="return BlogAuth.login(event)">
<input type="text" name="username" class="form-control" placeholder="用户名" required autocomplete="username">
<input type="password" name="password" class="form-control" placeholder="密码" required autocomplete="current-password">
<button type="submit" class="but jb-blue padding-lg btn-block">登录</button>
</form>
${registerForm}
<p id="blog-auth-msg" class="text-center em09 mt10"></p>
${allowRegister ? `<p class="text-center em09 muted-2-color mt10">注册后可评论互动；发布文章需管理员将角色设为「编辑」</p>` : ""}
</div>
</div>`;
}

export function buildBlogAuthBootstrap(currentUser: PublicUser | null, allowRegister: boolean): string {
  const userJson = currentUser
    ? JSON.stringify({
        id: currentUser.id,
        username: currentUser.username,
        display_name: currentUser.display_name,
        role: currentUser.role,
      })
    : "null";
  return `<script>window.__blogUser=${userJson};window.__blogAllowRegister=${allowRegister ? "true" : "false"};</script>`;
}

export function buildBlogAuthScript(): string {
  return `<script>
(function () {
  window.BlogAuth = {
    msg(text, ok) {
      var el = document.getElementById('blog-auth-msg');
      if (!el) return;
      el.textContent = text || '';
      el.className = 'text-center em09 mt10 ' + (ok ? 'ok' : 'err');
    },
    showLogin() { this.open('login'); },
    showRegister() { this.open('register'); },
    open(mode) {
      var modal = document.getElementById('blog-auth-modal');
      if (!modal) return;
      this.switchTab(mode === 'register' && window.__blogAllowRegister ? 'register' : 'login');
      modal.hidden = false;
      modal.setAttribute('aria-hidden', 'false');
      document.body.classList.add('blog-auth-open');
      var first = modal.querySelector('input[name="username"]');
      if (first) setTimeout(function () { first.focus(); }, 50);
    },
    close() {
      var modal = document.getElementById('blog-auth-modal');
      if (!modal) return;
      modal.hidden = true;
      modal.setAttribute('aria-hidden', 'true');
      document.body.classList.remove('blog-auth-open');
      this.msg('', true);
    },
    switchTab(mode) {
      document.querySelectorAll('.blog-auth-tabs li').forEach(function (li) {
        var tab = li.querySelector('[data-auth-tab]');
        li.classList.toggle('active', tab && tab.getAttribute('data-auth-tab') === mode);
      });
      var login = document.getElementById('blog-auth-login');
      var register = document.getElementById('blog-auth-register');
      if (login) login.classList.toggle('hidden', mode !== 'login');
      if (register) register.classList.toggle('hidden', mode !== 'register');
      var title = document.getElementById('blog-auth-title');
      if (title) title.textContent = mode === 'register' ? '用户注册' : '用户登录';
    },
    async login(e) {
      if (e) e.preventDefault();
      var f = document.getElementById('blog-auth-login');
      if (!f) return false;
      var res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ username: f.username.value, password: f.password.value }),
      });
      var data = await res.json().catch(function () { return {}; });
      if (!res.ok) { this.msg(data.error || '登录失败', false); return false; }
      location.reload();
      return false;
    },
    async register(e) {
      if (e) e.preventDefault();
      var f = document.getElementById('blog-auth-register');
      if (!f) return false;
      var res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          username: f.username.value,
          password: f.password.value,
          email: f.email.value || '',
          display_name: f.display_name.value || '',
        }),
      });
      var data = await res.json().catch(function () { return {}; });
      if (!res.ok) { this.msg(data.error || '注册失败', false); return false; }
      location.reload();
      return false;
    },
    async logout() {
      await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' });
      location.reload();
    },
    canPublish() {
      var u = window.__blogUser;
      return !!(u && (u.role === 'administrator' || u.role === 'editor'));
    },
    handlePublishClick(e) {
      if (!window.__blogUser) {
        e.preventDefault();
        this.open('login');
        return;
      }
      if (!this.canPublish()) {
        e.preventDefault();
        alert('您已登录，可以评论互动。如需发布文章，请联系管理员在后台「用户」中将您的角色改为「编辑」。');
      }
    },
  };

  document.addEventListener('click', function (ev) {
    var loginBtn = ev.target.closest('.signin-loader');
    if (loginBtn) {
      ev.preventDefault();
      ev.stopPropagation();
      BlogAuth.open('login');
      return;
    }
    var regBtn = ev.target.closest('.signup-loader');
    if (regBtn) {
      ev.preventDefault();
      ev.stopPropagation();
      BlogAuth.open('register');
      return;
    }
    var tab = ev.target.closest('[data-auth-tab]');
    if (tab) {
      ev.preventDefault();
      BlogAuth.switchTab(tab.getAttribute('data-auth-tab') || 'login');
      return;
    }
    if (ev.target.closest('.blog-auth-close')) {
      BlogAuth.close();
      return;
    }
    var modal = document.getElementById('blog-auth-modal');
    if (modal && !modal.hidden && ev.target === modal) {
      BlogAuth.close();
    }
  }, true);

  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape') BlogAuth.close();
  });

  document.querySelectorAll('a.newadd-btns[href="/admin/write"]').forEach(function (el) {
    el.addEventListener('click', function (ev) { BlogAuth.handlePublishClick(ev); }, true);
  });
})();
</script>`;
}

export function buildZibllAuthExtras(
  currentUser: PublicUser | null,
  allowRegister: boolean
): string {
  return `${renderZibllAuthModal(allowRegister)}
${buildBlogAuthBootstrap(currentUser, allowRegister)}
${buildBlogAuthScript()}`;
}
