# Edge Blog

参考 **Typecho** 设计的 Cloudflare 边缘博客 CMS。

## 功能（Typecho 风格）

| 模块 | 说明 |
|------|------|
| **文章 / 独立页面** | 两种内容类型，页面使用独立 slug |
| **分类 / 标签** | 分类支持层级；标签在写作页逗号输入自动创建 |
| **评论系统** | 待审核 / 已通过 / 垃圾，可关闭单篇评论 |
| **侧边栏组件** | 最新文章、最新回复、分类、归档、标签云、搜索 |
| **永久链接** | Typecho 风格预设 + 自定义路由模板 |
| **写作界面** | 全屏双栏：Markdown 正文 + 发布/分类/标签面板 |
| **媒体库** | R2 存储 + 后台网格管理 |
| **图床 / 粘贴上传** | 写作页粘贴/拖放图片；支持 R2 或 GitHub 仓库 |
| **RSS** | `/feed` Atom/RSS 2.0 |
| **模板切换** | 后台一键切换前台主题（Default / Zibll 子比） |

## 快速开始

```bash
npm install
cp .dev.vars.example .dev.vars
npm run db:migrate:local
npm run dev
```

- 前台：http://localhost:8787/
- 后台：http://localhost:8787/admin/
- 账号：`admin` / `admin123`

后台各功能使用独立地址（整页跳转，可收藏、可后退），例如：

| 功能 | 地址 |
|------|------|
| 控制台 | `/admin/` |
| 撰写文章 | `/admin/write` |
| 管理文章 | `/admin/posts` |
| 独立页面 | `/admin/pages` |
| 评论 | `/admin/comments` |
| 媒体库 | `/admin/media` |
| 设置 | `/admin/settings/general` |

## 永久链接预设

| 预设 | 格式 |
|------|------|
| 默认 | `/post/{slug}` |
| 按 ID | `/archives/{id}` |
| 按 Slug | `/archives/{slug}.html` |
| 按日期 | `/archives/{year}/{month}/{day}/{slug}.html` |
| 按分类 | `/{category}/{slug}.html` |

## 图床配置（GitHub 仓库）

后台 **设置 → 图床** 可选择存储方式：

| 方式 | 说明 |
|------|------|
| **R2（默认）** | 图片存入 Cloudflare R2，与媒体库共用，无需第三方账号 |
| **GitHub 仓库** | 通过 GitHub Contents API 提交到指定仓库目录，适合用 jsDelivr 等 CDN 加速 |

### GitHub 图床快速配置

1. **新建仓库**（建议公开、专用于图片）：[github.com/new](https://github.com/new)
2. **获取 Token**（需仓库写入权限）：
   - [Fine-grained Token（推荐）](https://github.com/settings/personal-access-tokens/new) — 选择目标仓库，**Contents → Read and write**
   - [Classic Token](https://github.com/settings/tokens/new?scopes=repo&description=Edge+Blog+Image+Host) — 勾选 `repo`（私有库）或 `public_repo`（仅公开库）
3. 在后台填写 **Token、用户名/组织、仓库名、分支、目录前缀**（默认 `images/`），保存后点击「测试 GitHub 连接」
4. 将存储方式切换为 **GitHub 仓库**，即可在撰写文章时粘贴/拖放上传

图片会以 `时间戳-随机串.扩展名` 命名提交到仓库；外链默认走 jsDelivr，可在后台切换为 raw 或自定义模板。

## 前台主题

| 主题 | 说明 |
|------|------|
| **Default** | Typecho 风格简约布局 |
| **Zibll 子比** | 参考 [Zibll](https://www.zibll.com) 与 [xiaoil.cn](https://xiaoil.cn/)：粉紫强调色、卡片式文章列表、圆角侧边栏组件、顶栏搜索 |

后台 **设置 → 外观** 中切换主题。Zibll 主题会在列表页展示封面缩略图、阅读数与评论数。

## 部署

### 标准部署（含 R2）

```bash
wrangler d1 create blog-db
# 将输出的 database_id 写入 wrangler.toml

wrangler r2 bucket create blog-media
# 取消 wrangler.toml 中 [[r2_buckets]] 的注释

wrangler secret put JWT_SECRET
npm run db:migrate:remote
npm run deploy
```

### 无 R2 部署（账号无法开通 R2 时）

1. `wrangler.toml` 中 **保持 `[[r2_buckets]]` 为注释**（项目默认已如此）
2. 按上面步骤创建 D1、设置 `JWT_SECRET`、执行迁移并 `npm run deploy`
3. 登录后台 → **设置 → 图床**，配置 **GitHub 仓库** 并保存（所有图片走 GitHub + jsDelivr）

> 无 R2 时：媒体库仅显示 GitHub 图片；历史 `/uploads/...` 链接不可用。

### 日后若开通 R2

取消 `wrangler.toml` 中 R2 配置注释 → `wrangler r2 bucket create blog-media` → 重新 `npm run deploy` 即可。

## 技术栈

Hono · Cloudflare Workers · D1 · R2 · marked
