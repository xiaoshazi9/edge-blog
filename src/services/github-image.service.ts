export const IMAGE_URL_PRESETS: Record<string, string> = {
  jsdelivr: "https://cdn.jsdelivr.net/gh/{owner}/{repo}@{branch}/{path}",
  gcore: "https://gcore.jsdelivr.net/gh/{owner}/{repo}@{branch}/{path}",
  raw: "https://raw.githubusercontent.com/{owner}/{repo}/{branch}/{path}",
  statically: "https://cdn.statically.io/gh/{owner}/{repo}@{branch}/{path}",
};

export type GitHubImageConfig = {
  token: string;
  owner: string;
  repo: string;
  branch: string;
  path: string;
  attachment_path: string;
  url_rule: string;
  url_template?: string;
};

function normalizePath(prefix: string): string {
  const p = prefix.replace(/^\/+|\/+$/g, "");
  return p ? `${p}/` : "";
}

function extFromMime(mime: string, filename: string): string {
  const map: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/gif": "gif",
    "image/webp": "webp",
    "image/svg+xml": "svg",
  };
  if (map[mime]) return map[mime];
  const fromName = filename.split(".").pop();
  return fromName && fromName.length <= 5 ? fromName : "png";
}

const BLOCKED_ATTACHMENT_EXTENSIONS = new Set([
  "exe",
  "bat",
  "cmd",
  "com",
  "msi",
  "scr",
  "vbs",
  "ps1",
  "sh",
  "php",
  "phtml",
  "cgi",
]);

function sanitizeFilename(name: string): string {
  const trimmed = name.trim().replace(/[/\\]/g, "_");
  const safe = trimmed.replace(/[^\w.\-\u4e00-\u9fff]/g, "_").replace(/_+/g, "_");
  return safe.slice(0, 120) || `file-${Date.now()}`;
}

function attachmentFilename(file: File): string {
  const original = sanitizeFilename(file.name || "file");
  const ext = original.includes(".") ? original.split(".").pop()?.toLowerCase() || "" : "";
  if (ext && BLOCKED_ATTACHMENT_EXTENSIONS.has(ext)) {
    throw new Error(`不允许上传 .${ext} 类型的附件`);
  }
  const base = original.replace(/\.[^.]+$/, "") || "file";
  const suffix = ext && !BLOCKED_ATTACHMENT_EXTENSIONS.has(ext) ? `.${ext}` : "";
  return `${Date.now()}-${crypto.randomUUID().slice(0, 8)}-${base}${suffix}`;
}

async function arrayBufferToBase64(buffer: ArrayBuffer): Promise<string> {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunk = 8192;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export function resolveUrlTemplate(config: GitHubImageConfig): string {
  if (config.url_rule === "custom" && config.url_template?.trim()) {
    return config.url_template.trim();
  }
  return IMAGE_URL_PRESETS[config.url_rule] || IMAGE_URL_PRESETS.jsdelivr;
}

export function applyUrlTemplate(
  template: string,
  vars: { owner: string; repo: string; branch: string },
  filePath: string
): string {
  const path = filePath.replace(/^\/+/, "");
  return template
    .replace(/\{owner\}/g, vars.owner)
    .replace(/\{repo\}/g, vars.repo)
    .replace(/\{branch\}/g, vars.branch)
    .replace(/\{path\}/g, path);
}

export function buildGitHubImageUrl(config: GitHubImageConfig, filePath: string): string {
  return applyUrlTemplate(resolveUrlTemplate(config), config, filePath);
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function normalizeGitHubImageUrl(url: string): string {
  const trimmed = url.trim();
  const noHash = trimmed.split("#")[0];
  return noHash.split("?")[0];
}

/** 从已知 GitHub 图床 CDN 链接解析仓库内文件路径 */
export function extractGitHubImagePath(url: string, owner: string, repo: string): string | null {
  if (!owner || !repo || !/^https?:\/\//i.test(url)) return null;
  const normalized = normalizeGitHubImageUrl(url);
  const o = escapeRegExp(owner);
  const r = escapeRegExp(repo);
  const patterns = [
    new RegExp(`^https://cdn\\.jsdelivr\\.net/gh/${o}/${r}@[^/]+/(.+)$`, "i"),
    new RegExp(`^https://gcore\\.jsdelivr\\.net/gh/${o}/${r}@[^/]+/(.+)$`, "i"),
    new RegExp(`^https://raw\\.githubusercontent\\.com/${o}/${r}/refs/heads/[^/]+/(.+)$`, "i"),
    new RegExp(`^https://raw\\.githubusercontent\\.com/${o}/${r}/[^/]+/(.+)$`, "i"),
    new RegExp(`^https://cdn\\.statically\\.io/gh/${o}/${r}@[^/]+/(.+)$`, "i"),
    // 旧版错误格式：/branch/ 而非 @branch/
    new RegExp(`^https://cdn\\.statically\\.io/gh/${o}/${r}/[^/]+/(.+)$`, "i"),
    new RegExp(`^https://github\\.com/${o}/${r}/blob/[^/]+/(.+)$`, "i"),
    new RegExp(`^https://github\\.com/${o}/${r}/raw/[^/]+/(.+)$`, "i"),
  ];

  for (const pattern of patterns) {
    const match = normalized.match(pattern);
    if (match?.[1]) {
      try {
        return decodeURIComponent(match[1]);
      } catch {
        return match[1];
      }
    }
  }
  return null;
}

/** 若 URL 属于当前 GitHub 图床仓库，则按当前外链规则重建 */
export function rewriteGitHubImageUrlIfMatch(url: string, config: GitHubImageConfig): string {
  const normalized = normalizeGitHubImageUrl(url);
  const path = extractGitHubImagePath(normalized, config.owner, config.repo);
  if (!path) return url;
  return buildGitHubImageUrl(config, path);
}

/** 重写 Markdown / HTML 正文中的 GitHub 图床图片链接 */
export function rewriteGitHubImageUrlsInContent(content: string, config: GitHubImageConfig): string {
  if (!config.owner || !config.repo || !content) return content;

  let result = content.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (match, alt, url) => {
    const next = rewriteGitHubImageUrlIfMatch(url, config);
    return next === url ? match : `![${alt}](${next})`;
  });

  result = result.replace(/(<img\b[^>]*\bsrc=["'])([^"']+)(["'])/gi, (match, pre, url, post) => {
    const next = rewriteGitHubImageUrlIfMatch(url, config);
    return next === url ? match : `${pre}${next}${post}`;
  });

  result = result.replace(/(<img\b[^>]*\bdata-src=["'])([^"']+)(["'])/gi, (match, pre, url, post) => {
    const next = rewriteGitHubImageUrlIfMatch(url, config);
    return next === url ? match : `${pre}${next}${post}`;
  });

  return result;
}

export function previewGitHubImageUrl(
  config: Pick<GitHubImageConfig, "owner" | "repo" | "branch" | "path" | "url_rule" | "url_template">,
  sampleFile = "example.png"
): string {
  const prefix = normalizePath(config.path || "images/");
  const filePath = `${prefix}${sampleFile}`.replace(/\/+/g, "/");
  const fullConfig = {
    owner: config.owner || "username",
    repo: config.repo || "repo",
    branch: config.branch || "main",
    path: config.path || "images/",
    url_rule: config.url_rule || "jsdelivr",
    url_template: config.url_template,
  } as GitHubImageConfig;
  return buildGitHubImageUrl(fullConfig, filePath);
}

export function isGitHubConfigReady(config: GitHubImageConfig): boolean {
  return !!(config.token && config.owner && config.repo && config.branch);
}

export async function testGitHubConnection(config: GitHubImageConfig): Promise<{ ok: true; full_name: string }> {
  if (!isGitHubConfigReady(config)) {
    throw new Error("GitHub 图床配置不完整");
  }
  const res = await fetch(`https://api.github.com/repos/${config.owner}/${config.repo}`, {
    headers: {
      Authorization: `Bearer ${config.token}`,
      Accept: "application/vnd.github+json",
      "User-Agent": "Edge-Blog-Image-Host",
    },
  });
  const data = (await res.json()) as { full_name?: string; message?: string };
  if (!res.ok) throw new Error(data.message || `GitHub API error ${res.status}`);
  return { ok: true, full_name: data.full_name || `${config.owner}/${config.repo}` };
}

const IMAGE_EXTENSIONS = new Set(["jpg", "jpeg", "png", "gif", "webp", "svg"]);

type GitHubContentEntry = {
  name: string;
  path: string;
  sha: string;
  size: number;
  type: "file" | "dir";
};

export type GitHubMediaItem = {
  source: "github";
  filename: string;
  path: string;
  sha: string;
  url: string;
  mime_type: string;
  size_bytes: number;
  created_at: string;
};

function mimeFromFilename(name: string): string {
  const ext = name.split(".").pop()?.toLowerCase() || "";
  const map: Record<string, string> = {
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    png: "image/png",
    gif: "image/gif",
    webp: "image/webp",
    svg: "image/svg+xml",
    pdf: "application/pdf",
    zip: "application/zip",
    rar: "application/vnd.rar",
    "7z": "application/x-7z-compressed",
    doc: "application/msword",
    docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    xls: "application/vnd.ms-excel",
    xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    ppt: "application/vnd.ms-powerpoint",
    pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    txt: "text/plain",
    md: "text/markdown",
    json: "application/json",
    mp3: "audio/mpeg",
    mp4: "video/mp4",
  };
  return map[ext] || "application/octet-stream";
}

function isImageFile(name: string): boolean {
  const ext = name.split(".").pop()?.toLowerCase() || "";
  return IMAGE_EXTENSIONS.has(ext);
}

function createdAtFromFilename(name: string): string {
  const ts = parseInt(name.split("-")[0] || "", 10);
  if (Number.isFinite(ts) && ts > 1_000_000_000_000) {
    return new Date(ts).toISOString();
  }
  if (Number.isFinite(ts) && ts > 1_000_000_000) {
    return new Date(ts * 1000).toISOString();
  }
  return new Date(0).toISOString();
}

async function fetchGitHubDirectory(config: GitHubImageConfig, dirPath: string): Promise<GitHubContentEntry[]> {
  const path = dirPath.replace(/^\/+|\/+$/g, "");
  const url = path
    ? `https://api.github.com/repos/${config.owner}/${config.repo}/contents/${path}?ref=${encodeURIComponent(config.branch)}`
    : `https://api.github.com/repos/${config.owner}/${config.repo}/contents?ref=${encodeURIComponent(config.branch)}`;

  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${config.token}`,
      Accept: "application/vnd.github+json",
      "User-Agent": "Edge-Blog-Image-Host",
    },
  });

  if (res.status === 404) return [];

  const data = (await res.json()) as GitHubContentEntry[] | { message?: string };
  if (!res.ok) {
    const msg = !Array.isArray(data) && data.message ? data.message : `GitHub API error ${res.status}`;
    throw new Error(msg);
  }

  return Array.isArray(data) ? data : [];
}

async function collectGitHubFileEntries(
  config: GitHubImageConfig,
  dirPath: string,
  filter: (name: string) => boolean
): Promise<GitHubContentEntry[]> {
  const prefix = normalizePath(dirPath);
  const root = prefix.replace(/\/$/, "");
  const entries = await fetchGitHubDirectory(config, root);
  const files: GitHubContentEntry[] = [];
  const dirs: GitHubContentEntry[] = [];

  for (const entry of entries) {
    if (entry.type === "file" && filter(entry.name)) {
      files.push(entry);
    } else if (entry.type === "dir") {
      dirs.push(entry);
    }
  }

  for (const dir of dirs) {
    const nested = await fetchGitHubDirectory(config, dir.path);
    for (const entry of nested) {
      if (entry.type === "file" && filter(entry.name)) {
        files.push(entry);
      }
    }
  }

  return files;
}

async function collectGitHubImageEntries(config: GitHubImageConfig): Promise<GitHubContentEntry[]> {
  return collectGitHubFileEntries(config, config.path, isImageFile);
}

async function collectGitHubAttachmentEntries(config: GitHubImageConfig): Promise<GitHubContentEntry[]> {
  const attachmentPath = config.attachment_path || "attachments/";
  return collectGitHubFileEntries(config, attachmentPath, (name) => !isImageFile(name));
}

export async function listGitHubImages(
  config: GitHubImageConfig,
  opts: { page?: number; pageSize?: number } = {}
): Promise<{ items: GitHubMediaItem[]; total: number; page: number; pageSize: number; totalPages: number }> {
  if (!isGitHubConfigReady(config)) {
    return { items: [], total: 0, page: 1, pageSize: opts.pageSize ?? 24, totalPages: 1 };
  }

  const page = opts.page ?? 1;
  const pageSize = opts.pageSize ?? 24;
  const entries = await collectGitHubImageEntries(config);

  entries.sort((a, b) => {
    const ta = createdAtFromFilename(a.name).localeCompare(createdAtFromFilename(b.name));
    return ta !== 0 ? -ta : b.name.localeCompare(a.name);
  });

  const total = entries.length;
  const offset = (page - 1) * pageSize;
  const slice = entries.slice(offset, offset + pageSize);

  const items: GitHubMediaItem[] = slice.map((entry) => ({
    source: "github",
    filename: entry.name,
    path: entry.path,
    sha: entry.sha,
    url: buildGitHubImageUrl(config, entry.path),
    mime_type: mimeFromFilename(entry.name),
    size_bytes: entry.size,
    created_at: createdAtFromFilename(entry.name),
  }));

  return {
    items,
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize) || 1,
  };
}

export async function listGitHubAttachments(
  config: GitHubImageConfig,
  opts: { page?: number; pageSize?: number } = {}
): Promise<{ items: GitHubMediaItem[]; total: number; page: number; pageSize: number; totalPages: number }> {
  if (!isGitHubConfigReady(config)) {
    return { items: [], total: 0, page: 1, pageSize: opts.pageSize ?? 24, totalPages: 1 };
  }

  const page = opts.page ?? 1;
  const pageSize = opts.pageSize ?? 24;
  const entries = await collectGitHubAttachmentEntries(config);

  entries.sort((a, b) => {
    const ta = createdAtFromFilename(a.name).localeCompare(createdAtFromFilename(b.name));
    return ta !== 0 ? -ta : b.name.localeCompare(a.name);
  });

  const total = entries.length;
  const offset = (page - 1) * pageSize;
  const slice = entries.slice(offset, offset + pageSize);

  const items: GitHubMediaItem[] = slice.map((entry) => ({
    source: "github",
    filename: entry.name,
    path: entry.path,
    sha: entry.sha,
    url: buildGitHubImageUrl(config, entry.path),
    mime_type: mimeFromFilename(entry.name),
    size_bytes: entry.size,
    created_at: createdAtFromFilename(entry.name),
  }));

  return {
    items,
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize) || 1,
  };
}

export async function getGitHubStorageStats(
  config: GitHubImageConfig
): Promise<{
  count: number;
  size_bytes: number;
  images: { count: number; size_bytes: number };
  attachments: { count: number; size_bytes: number };
}> {
  if (!isGitHubConfigReady(config)) {
    return {
      count: 0,
      size_bytes: 0,
      images: { count: 0, size_bytes: 0 },
      attachments: { count: 0, size_bytes: 0 },
    };
  }
  const [imageEntries, attachmentEntries] = await Promise.all([
    collectGitHubImageEntries(config),
    collectGitHubAttachmentEntries(config),
  ]);
  const images = {
    count: imageEntries.length,
    size_bytes: imageEntries.reduce((sum, e) => sum + (e.size || 0), 0),
  };
  const attachments = {
    count: attachmentEntries.length,
    size_bytes: attachmentEntries.reduce((sum, e) => sum + (e.size || 0), 0),
  };
  return {
    count: images.count + attachments.count,
    size_bytes: images.size_bytes + attachments.size_bytes,
    images,
    attachments,
  };
}

export async function deleteGitHubImage(
  config: GitHubImageConfig,
  filePath: string,
  sha?: string
): Promise<void> {
  if (!isGitHubConfigReady(config)) {
    throw new Error("GitHub 图床未配置");
  }

  let fileSha = sha;
  if (!fileSha) {
    const res = await fetch(
      `https://api.github.com/repos/${config.owner}/${config.repo}/contents/${filePath}?ref=${encodeURIComponent(config.branch)}`,
      {
        headers: {
          Authorization: `Bearer ${config.token}`,
          Accept: "application/vnd.github+json",
          "User-Agent": "Edge-Blog-Image-Host",
        },
      }
    );
    const data = (await res.json()) as { sha?: string; message?: string };
    if (!res.ok) throw new Error(data.message || `GitHub API error ${res.status}`);
    fileSha = data.sha;
  }

  if (!fileSha) throw new Error("无法获取文件 SHA");

  const delRes = await fetch(
    `https://api.github.com/repos/${config.owner}/${config.repo}/contents/${filePath}`,
    {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${config.token}`,
        Accept: "application/vnd.github+json",
        "Content-Type": "application/json",
        "User-Agent": "Edge-Blog-Image-Host",
      },
      body: JSON.stringify({
        message: `delete image ${filePath.split("/").pop() || filePath}`,
        sha: fileSha,
        branch: config.branch,
      }),
    }
  );

  const delData = (await delRes.json()) as { message?: string };
  if (!delRes.ok) throw new Error(delData.message || `GitHub delete failed ${delRes.status}`);
}

async function putGitHubFile(
  config: GitHubImageConfig,
  filePath: string,
  file: File,
  commitMessage: string
): Promise<{ url: string; path: string }> {
  const content = await arrayBufferToBase64(await file.arrayBuffer());

  const res = await fetch(
    `https://api.github.com/repos/${config.owner}/${config.repo}/contents/${filePath}`,
    {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${config.token}`,
        Accept: "application/vnd.github+json",
        "Content-Type": "application/json",
        "User-Agent": "Edge-Blog-Image-Host",
      },
      body: JSON.stringify({
        message: commitMessage,
        content,
        branch: config.branch,
      }),
    }
  );

  const data = (await res.json()) as { content?: { path?: string }; message?: string };
  if (!res.ok) throw new Error(data.message || `GitHub upload failed ${res.status}`);

  const path = data.content?.path || filePath;
  return { url: buildGitHubImageUrl(config, path), path };
}

export async function uploadToGitHub(
  config: GitHubImageConfig,
  file: File
): Promise<{ url: string; path: string }> {
  if (!isGitHubConfigReady(config)) {
    throw new Error("GitHub 图床未配置，请先在设置中填写 Token、用户名和仓库");
  }

  const allowed = ["image/jpeg", "image/png", "image/gif", "image/webp", "image/svg+xml"];
  if (!allowed.includes(file.type)) {
    throw new Error("不支持的图片格式");
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error("图片过大（最大 10MB）");
  }

  const prefix = normalizePath(config.path);
  const ext = extFromMime(file.type, file.name);
  const filename = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
  const filePath = `${prefix}${filename}`;
  return putGitHubFile(config, filePath, file, `upload image ${filename}`);
}

export async function uploadAttachmentToGitHub(
  config: GitHubImageConfig,
  file: File
): Promise<{ url: string; path: string }> {
  if (!isGitHubConfigReady(config)) {
    throw new Error("GitHub 图床未配置，请先在设置中填写 Token、用户名和仓库");
  }

  if (file.type.startsWith("image/")) {
    throw new Error("请使用图片上传功能上传图片文件");
  }
  if (file.size > 20 * 1024 * 1024) {
    throw new Error("附件过大（最大 20MB）");
  }

  const prefix = normalizePath(config.attachment_path || "attachments/");
  const filename = attachmentFilename(file);
  const filePath = `${prefix}${filename}`;
  return putGitHubFile(config, filePath, file, `upload attachment ${filename}`);
}
