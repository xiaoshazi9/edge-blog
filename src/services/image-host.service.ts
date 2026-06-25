import { getSetting, setSettings } from "./settings.service";
import * as mediaService from "./media.service";
import { hasR2Storage } from "../lib/r2";
import {
  uploadToGitHub,
  uploadAttachmentToGitHub,
  testGitHubConnection,
  isGitHubConfigReady,
  IMAGE_URL_PRESETS,
  previewGitHubImageUrl,
  type GitHubImageConfig,
} from "./github-image.service";
import type { Env } from "../env.d";
import { validatePublicHttpUrl, isPrivateHost } from "../lib/public-url";

export type ImageHostMode = "r2" | "github";

export type ImageHostSettings = {
  paste_enabled: boolean;
  mode: ImageHostMode;
  r2_available: boolean;
  github: {
    owner: string;
    repo: string;
    branch: string;
    path: string;
    attachment_path: string;
    url_rule: string;
    url_template: string;
    url_preview: string;
    token_set: boolean;
    token_masked: string;
    /** 完整 Token，仅后台已登录接口返回，供「查看」切换 */
    token: string;
  };
};

const IMAGE_HOST_KEYS = [
  "image_host_paste_enabled",
  "image_host_mode",
  "image_host_github_owner",
  "image_host_github_repo",
  "image_host_github_branch",
  "image_host_github_path",
  "image_host_github_attachment_path",
  "image_host_github_url_rule",
  "image_host_github_url_template",
  "image_host_github_token",
] as const;

function maskToken(token: string): string {
  if (!token) return "";
  if (token.length <= 8) return "********";
  return `${token.slice(0, 4)}****${token.slice(-4)}`;
}

export async function getGitHubConfig(db: D1Database): Promise<GitHubImageConfig> {
  const { getSettings } = await import("./settings.service");
  const s = await getSettings(db, [...IMAGE_HOST_KEYS]);
  const urlRule = s.image_host_github_url_rule || "jsdelivr";
  const urlTemplate = s.image_host_github_url_template || "";
  return {
    token: s.image_host_github_token || "",
    owner: s.image_host_github_owner || "",
    repo: s.image_host_github_repo || "",
    branch: s.image_host_github_branch || "main",
    path: s.image_host_github_path || "images/",
    attachment_path: s.image_host_github_attachment_path || "attachments/",
    url_rule: urlRule,
    url_template: urlTemplate,
  };
}

export async function getImageHostSettings(db: D1Database, env?: Env): Promise<ImageHostSettings> {
  const { getSettings } = await import("./settings.service");
  const s = await getSettings(db, [...IMAGE_HOST_KEYS]);
  const token = s.image_host_github_token || "";
  const urlRule = s.image_host_github_url_rule || "jsdelivr";
  const urlTemplate =
    urlRule === "custom" && s.image_host_github_url_template
      ? s.image_host_github_url_template
      : IMAGE_URL_PRESETS[urlRule] || IMAGE_URL_PRESETS.jsdelivr;
  const githubPartial = {
    owner: s.image_host_github_owner || "",
    repo: s.image_host_github_repo || "",
    branch: s.image_host_github_branch || "main",
    path: s.image_host_github_path || "images/",
    attachment_path: s.image_host_github_attachment_path || "attachments/",
    url_rule: urlRule,
    url_template: urlRule === "custom" ? s.image_host_github_url_template || "" : urlTemplate,
  };
  const r2Available = env ? hasR2Storage(env) : true;
  let mode: ImageHostMode = s.image_host_mode === "github" ? "github" : "r2";
  if (!r2Available && mode === "r2") {
    mode = "github";
  }
  return {
    paste_enabled: s.image_host_paste_enabled !== "0",
    mode,
    r2_available: r2Available,
    github: {
      ...githubPartial,
      url_preview: previewGitHubImageUrl(githubPartial),
      token_set: !!token,
      token_masked: maskToken(token),
      token,
    },
  };
}

export async function saveImageHostSettings(
  db: D1Database,
  data: Partial<{
    paste_enabled: boolean;
    mode: ImageHostMode;
    github_owner: string;
    github_repo: string;
    github_branch: string;
    github_path: string;
    github_attachment_path: string;
    github_url_rule: string;
    github_url_template: string;
    github_token: string;
  }>
): Promise<void> {
  const entries: Record<string, string> = {};
  if (data.paste_enabled !== undefined) {
    entries.image_host_paste_enabled = data.paste_enabled ? "1" : "0";
  }
  if (data.mode !== undefined) {
    entries.image_host_mode = data.mode;
  }
  if (data.github_owner !== undefined) entries.image_host_github_owner = data.github_owner.trim();
  if (data.github_repo !== undefined) entries.image_host_github_repo = data.github_repo.trim();
  if (data.github_branch !== undefined) entries.image_host_github_branch = data.github_branch.trim() || "main";
  if (data.github_path !== undefined) entries.image_host_github_path = data.github_path.trim() || "images/";
  if (data.github_attachment_path !== undefined) {
    entries.image_host_github_attachment_path = data.github_attachment_path.trim() || "attachments/";
  }
  if (data.github_url_rule !== undefined) entries.image_host_github_url_rule = data.github_url_rule;
  if (data.github_url_template !== undefined) {
    entries.image_host_github_url_template = data.github_url_template.trim();
  }

  if (data.github_token !== undefined && data.github_token && !data.github_token.includes("****")) {
    entries.image_host_github_token = data.github_token.trim();
  }

  await setSettings(db, entries);
}

export async function uploadEditorImage(
  env: Env,
  file: File,
  opts: { requirePasteEnabled?: boolean } = {}
): Promise<{ url: string; provider: ImageHostMode; path?: string }> {
  const requirePaste = opts.requirePasteEnabled !== false;
  if (requirePaste) {
    const pasteEnabled = (await getSetting(env.DB, "image_host_paste_enabled")) !== "0";
    if (!pasteEnabled) {
      throw new Error("粘贴上传未启用");
    }
  }

  const mode = (await getSetting(env.DB, "image_host_mode")) === "github" ? "github" : "r2";

  if (mode === "github" || !hasR2Storage(env)) {
    const config = await getGitHubConfig(env.DB);
    if (!isGitHubConfigReady(config)) {
      if (!hasR2Storage(env)) {
        throw new Error("未绑定 R2 存储，请先在设置 → 图床中配置 GitHub 仓库");
      }
      throw new Error("GitHub 图床未配置完整，请填写 Token、用户名和仓库名");
    }
    const result = await uploadToGitHub(config, file);
    return { url: result.url, provider: "github", path: result.path };
  }

  const allowed = ["image/jpeg", "image/png", "image/gif", "image/webp"];
  if (!allowed.includes(file.type)) throw new Error("Invalid file type");
  if (file.size > 5 * 1024 * 1024) throw new Error("File too large (max 5MB)");

  const ext = file.name.split(".").pop() || "jpg";
  const key = `uploads/${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
  await env.MEDIA!.put(key, file.stream(), { httpMetadata: { contentType: file.type } });
  const media = await mediaService.createMedia(env.DB, {
    filename: file.name || `paste.${ext}`,
    r2_key: key,
    mime_type: file.type,
    size_bytes: file.size,
  });
  return { url: mediaService.mediaUrl(media), provider: "r2" };
}

/** 媒体库上传：不受「粘贴上传」开关限制，遵循图床模式 */
export async function uploadMediaFile(
  env: Env,
  file: File
): Promise<{ url: string; provider: ImageHostMode; path?: string }> {
  return uploadEditorImage(env, file, { requirePasteEnabled: false });
}

const IMPORT_IMAGE_UA = "EdgeBlog-Import/1.0";
const MAX_IMPORT_IMAGE_BYTES = 5 * 1024 * 1024;

function extFromMimeOrUrl(mime: string, url: URL, fallback = "jpg"): string {
  const map: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/gif": "gif",
    "image/webp": "webp",
    "image/svg+xml": "svg",
  };
  if (map[mime]) return map[mime];
  const fromPath = url.pathname.split(".").pop()?.toLowerCase();
  if (fromPath && ["jpg", "jpeg", "png", "gif", "webp", "svg"].includes(fromPath)) {
    return fromPath === "jpeg" ? "jpg" : fromPath;
  }
  return fallback;
}

/** 从远程 URL 下载图片并上传到当前图床（GitHub / R2） */
export async function uploadImageFromUrl(
  env: Env,
  rawUrl: string,
  opts: { referer?: string; filenameHint?: string } = {}
): Promise<{ url: string; provider: ImageHostMode }> {
  const url = validatePublicHttpUrl(rawUrl);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch(url.href, {
      method: "GET",
      redirect: "follow",
      signal: controller.signal,
      headers: {
        Accept: "image/*,*/*;q=0.8",
        "User-Agent": IMPORT_IMAGE_UA,
        Referer: opts.referer || url.origin,
      },
    });
    if (!res.ok) throw new Error(`图片下载失败 (${res.status})`);

    const finalUrl = new URL(res.url);
    if (isPrivateHost(finalUrl.hostname)) {
      throw new Error("图片重定向到不允许的地址");
    }

    const buf = await res.arrayBuffer();
    if (buf.byteLength > MAX_IMPORT_IMAGE_BYTES) {
      throw new Error("图片过大（最大 5MB）");
    }

    const ct = (res.headers.get("content-type") || "image/jpeg").split(";")[0].trim();
    if (!ct.startsWith("image/")) {
      throw new Error("URL 不是有效图片");
    }

    const ext = extFromMimeOrUrl(ct, finalUrl);
    const name = opts.filenameHint || `import-${Date.now()}.${ext}`;
    const file = new File([buf], name, { type: ct });
    const uploaded = await uploadMediaFile(env, file);
    return { url: uploaded.url, provider: uploaded.provider };
  } catch (e) {
    if (e instanceof Error && e.name === "AbortError") {
      throw new Error("图片下载超时");
    }
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

/** 编辑器附件上传：PDF、压缩包等，遵循图床模式 */
export async function uploadEditorAttachment(
  env: Env,
  file: File
): Promise<{ url: string; provider: ImageHostMode; path?: string; filename: string }> {
  const mode = (await getSetting(env.DB, "image_host_mode")) === "github" ? "github" : "r2";

  if (mode === "github" || !hasR2Storage(env)) {
    const config = await getGitHubConfig(env.DB);
    if (!isGitHubConfigReady(config)) {
      if (!hasR2Storage(env)) {
        throw new Error("未绑定 R2 存储，请先在设置 → 图床 / 存储中配置 GitHub 仓库");
      }
      throw new Error("GitHub 图床未配置完整，请填写 Token、用户名和仓库名");
    }
    const result = await uploadAttachmentToGitHub(config, file);
    return { url: result.url, provider: "github", path: result.path, filename: file.name || "attachment" };
  }

  if (file.type.startsWith("image/")) {
    throw new Error("请使用图片上传功能上传图片文件");
  }
  if (file.size > 20 * 1024 * 1024) {
    throw new Error("附件过大（最大 20MB）");
  }

  const safeName = (file.name || "file").replace(/[/\\]/g, "_").replace(/[^\w.\-\u4e00-\u9fff]/g, "_");
  const key = `uploads/attachments/${Date.now()}-${crypto.randomUUID().slice(0, 8)}-${safeName}`;
  const mime = file.type || "application/octet-stream";
  await env.MEDIA!.put(key, file.stream(), { httpMetadata: { contentType: mime } });
  const media = await mediaService.createMedia(env.DB, {
    filename: file.name || safeName,
    r2_key: key,
    mime_type: mime,
    size_bytes: file.size,
  });
  return {
    url: mediaService.mediaUrl(media),
    provider: "r2",
    filename: file.name || safeName,
  };
}

export async function testImageHost(db: D1Database): Promise<{ ok: true; message: string }> {
  const config = await getGitHubConfig(db);
  const result = await testGitHubConnection(config);
  return { ok: true, message: `已连接仓库 ${result.full_name}` };
}
