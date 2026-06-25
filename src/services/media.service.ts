import type { Media, Paginated } from "../lib/types";
import {
  listGitHubImages,
  listGitHubAttachments,
  deleteGitHubImage,
  getGitHubStorageStats,
  isGitHubConfigReady,
  type GitHubMediaItem,
} from "./github-image.service";
import { hasR2Storage } from "../lib/r2";
import type { Env } from "../env.d";

export type MediaSource = "r2" | "github";

export type MediaLibraryItem = {
  source: MediaSource;
  id?: number;
  filename: string;
  url: string;
  mime_type: string;
  size_bytes: number;
  alt_text?: string;
  created_at: string;
  github_path?: string;
  github_sha?: string;
};

export type MediaLibraryResult = Paginated<MediaLibraryItem> & {
  github_configured: boolean;
  image_host_mode: "r2" | "github";
  r2_available: boolean;
};

export type AttachmentLibraryResult = Paginated<MediaLibraryItem> & {
  github_configured: boolean;
  image_host_mode: "r2" | "github";
  r2_available: boolean;
};

export type StorageStats = {
  image_host_mode: "r2" | "github";
  r2_available: boolean;
  github_configured: boolean;
  r2: { count: number; size_bytes: number; images: { count: number; size_bytes: number }; attachments: { count: number; size_bytes: number } };
  github: {
    count: number;
    size_bytes: number;
    images: { count: number; size_bytes: number };
    attachments: { count: number; size_bytes: number };
  };
  total: { count: number; size_bytes: number };
};

function toR2Item(m: Media): MediaLibraryItem {
  return {
    source: "r2",
    id: m.id,
    filename: m.filename,
    url: mediaUrl(m),
    mime_type: m.mime_type,
    size_bytes: m.size_bytes,
    alt_text: m.alt_text,
    created_at: m.created_at,
  };
}

function toGitHubItem(m: GitHubMediaItem): MediaLibraryItem {
  return {
    source: "github",
    filename: m.filename,
    url: m.url,
    mime_type: m.mime_type,
    size_bytes: m.size_bytes,
    created_at: m.created_at,
    github_path: m.path,
    github_sha: m.sha,
  };
}

export async function listMediaLibrary(
  env: Env,
  opts: { page?: number; pageSize?: number; source?: MediaSource | "all" } = {}
): Promise<MediaLibraryResult> {
  const page = opts.page ?? 1;
  const pageSize = opts.pageSize ?? 24;
  const source = opts.source ?? "all";
  const { getSetting } = await import("./settings.service");
  const { getGitHubConfig } = await import("./image-host.service");
  const imageHostMode = (await getSetting(env.DB, "image_host_mode")) === "github" ? "github" : "r2";
  const githubConfig = await getGitHubConfig(env.DB);
  const githubConfigured = isGitHubConfigReady(githubConfig);
  const r2Available = hasR2Storage(env);
  const effectiveMode = !r2Available && imageHostMode === "r2" ? "github" : imageHostMode;

  if (source === "r2") {
    if (!r2Available) {
      return {
        items: [],
        total: 0,
        page,
        pageSize,
        totalPages: 1,
        github_configured: githubConfigured,
        image_host_mode: effectiveMode,
        r2_available: false,
      };
    }
    const r2 = await listMedia(env.DB, { page, pageSize });
    return {
      items: r2.items.map(toR2Item),
      total: r2.total,
      page: r2.page,
      pageSize: r2.pageSize,
      totalPages: r2.totalPages,
      github_configured: githubConfigured,
      image_host_mode: effectiveMode,
      r2_available: true,
    };
  }

  if (source === "github") {
    if (!githubConfigured) {
      return {
        items: [],
        total: 0,
        page,
        pageSize,
        totalPages: 1,
        github_configured: false,
        image_host_mode: effectiveMode,
        r2_available: r2Available,
      };
    }
    const gh = await listGitHubImages(githubConfig, { page, pageSize });
    return {
      items: gh.items.map(toGitHubItem),
      total: gh.total,
      page: gh.page,
      pageSize: gh.pageSize,
      totalPages: gh.totalPages,
      github_configured: true,
      image_host_mode: effectiveMode,
      r2_available: r2Available,
    };
  }

  const [r2All, ghAll] = await Promise.all([
    r2Available
      ? listMedia(env.DB, { page: 1, pageSize: 1000 })
      : Promise.resolve({ items: [] as Media[], total: 0, page: 1, pageSize: 1000, totalPages: 1 }),
    githubConfigured
      ? listGitHubImages(githubConfig, { page: 1, pageSize: 1000 })
      : Promise.resolve({ items: [] as GitHubMediaItem[], total: 0 }),
  ]);

  const merged = [...r2All.items.map(toR2Item), ...ghAll.items.map(toGitHubItem)].sort((a, b) =>
    b.created_at.localeCompare(a.created_at)
  );
  const total = merged.length;
  const offset = (page - 1) * pageSize;
  const items = merged.slice(offset, offset + pageSize);

  return {
    items,
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize) || 1,
    github_configured: githubConfigured,
    image_host_mode: effectiveMode,
    r2_available: r2Available,
  };
}

export async function listAttachmentLibrary(
  env: Env,
  opts: { page?: number; pageSize?: number; source?: MediaSource | "all" } = {}
): Promise<AttachmentLibraryResult> {
  const page = opts.page ?? 1;
  const pageSize = opts.pageSize ?? 24;
  const source = opts.source ?? "all";
  const { getSetting } = await import("./settings.service");
  const { getGitHubConfig } = await import("./image-host.service");
  const imageHostMode = (await getSetting(env.DB, "image_host_mode")) === "github" ? "github" : "r2";
  const githubConfig = await getGitHubConfig(env.DB);
  const githubConfigured = isGitHubConfigReady(githubConfig);
  const r2Available = hasR2Storage(env);
  const effectiveMode = !r2Available && imageHostMode === "r2" ? "github" : imageHostMode;

  if (source === "r2") {
    if (!r2Available) {
      return {
        items: [],
        total: 0,
        page,
        pageSize,
        totalPages: 1,
        github_configured: githubConfigured,
        image_host_mode: effectiveMode,
        r2_available: false,
      };
    }
    const r2 = await listAttachments(env.DB, { page, pageSize });
    return {
      items: r2.items.map(toR2Item),
      total: r2.total,
      page: r2.page,
      pageSize: r2.pageSize,
      totalPages: r2.totalPages,
      github_configured: githubConfigured,
      image_host_mode: effectiveMode,
      r2_available: true,
    };
  }

  if (source === "github") {
    if (!githubConfigured) {
      return {
        items: [],
        total: 0,
        page,
        pageSize,
        totalPages: 1,
        github_configured: false,
        image_host_mode: effectiveMode,
        r2_available: r2Available,
      };
    }
    const gh = await listGitHubAttachments(githubConfig, { page, pageSize });
    return {
      items: gh.items.map(toGitHubItem),
      total: gh.total,
      page: gh.page,
      pageSize: gh.pageSize,
      totalPages: gh.totalPages,
      github_configured: true,
      image_host_mode: effectiveMode,
      r2_available: r2Available,
    };
  }

  const [r2All, ghAll] = await Promise.all([
    r2Available
      ? listAttachments(env.DB, { page: 1, pageSize: 1000 })
      : Promise.resolve({ items: [] as Media[], total: 0, page: 1, pageSize: 1000, totalPages: 1 }),
    githubConfigured
      ? listGitHubAttachments(githubConfig, { page: 1, pageSize: 1000 })
      : Promise.resolve({ items: [] as GitHubMediaItem[], total: 0 }),
  ]);

  const merged = [...r2All.items.map(toR2Item), ...ghAll.items.map(toGitHubItem)].sort((a, b) =>
    b.created_at.localeCompare(a.created_at)
  );
  const total = merged.length;
  const offset = (page - 1) * pageSize;
  const items = merged.slice(offset, offset + pageSize);

  return {
    items,
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize) || 1,
    github_configured: githubConfigured,
    image_host_mode: effectiveMode,
    r2_available: r2Available,
  };
}

export async function getStorageStats(env: Env): Promise<StorageStats> {
  const { getSetting } = await import("./settings.service");
  const { getGitHubConfig } = await import("./image-host.service");
  const imageHostMode = (await getSetting(env.DB, "image_host_mode")) === "github" ? "github" : "r2";
  const githubConfig = await getGitHubConfig(env.DB);
  const githubConfigured = isGitHubConfigReady(githubConfig);
  const r2Available = hasR2Storage(env);
  const effectiveMode = !r2Available && imageHostMode === "r2" ? "github" : imageHostMode;

  const r2Row = r2Available
    ? await env.DB.prepare("SELECT COUNT(*) as count, COALESCE(SUM(size_bytes), 0) as size_bytes FROM media").first<{
        count: number;
        size_bytes: number;
      }>()
    : null;
  const r2AttachmentRow = r2Available
    ? await env.DB.prepare(
        "SELECT COUNT(*) as count, COALESCE(SUM(size_bytes), 0) as size_bytes FROM media WHERE r2_key LIKE 'uploads/attachments/%'"
      ).first<{ count: number; size_bytes: number }>()
    : null;
  const r2Total = {
    count: r2Row?.count ?? 0,
    size_bytes: r2Row?.size_bytes ?? 0,
  };
  const r2Attachments = {
    count: r2AttachmentRow?.count ?? 0,
    size_bytes: r2AttachmentRow?.size_bytes ?? 0,
  };
  const r2 = {
    ...r2Total,
    images: {
      count: Math.max(0, r2Total.count - r2Attachments.count),
      size_bytes: Math.max(0, r2Total.size_bytes - r2Attachments.size_bytes),
    },
    attachments: r2Attachments,
  };

  const githubStats = githubConfigured
    ? await getGitHubStorageStats(githubConfig)
    : {
        count: 0,
        size_bytes: 0,
        images: { count: 0, size_bytes: 0 },
        attachments: { count: 0, size_bytes: 0 },
      };
  const github = githubStats;

  return {
    image_host_mode: effectiveMode,
    r2_available: r2Available,
    github_configured: githubConfigured,
    r2,
    github,
    total: {
      count: r2.count + github.count,
      size_bytes: r2.size_bytes + github.size_bytes,
    },
  };
}

export async function deleteMediaLibraryItem(env: Env, item: MediaLibraryItem): Promise<void> {
  if (item.source === "github") {
    if (!item.github_path) throw new Error("缺少 GitHub 文件路径");
    const { getGitHubConfig } = await import("./image-host.service");
    const config = await getGitHubConfig(env.DB);
    await deleteGitHubImage(config, item.github_path, item.github_sha);
    return;
  }

  if (!item.id) throw new Error("缺少媒体 ID");
  const deleted = await deleteMedia(env.DB, item.id);
  if (!deleted) throw new Error("Not found");
  if (hasR2Storage(env)) {
    await env.MEDIA!.delete(deleted.r2_key);
  }
}

export async function listAttachments(
  db: D1Database,
  opts: { page?: number; pageSize?: number } = {}
): Promise<Paginated<Media>> {
  const page = opts.page ?? 1;
  const pageSize = opts.pageSize ?? 24;
  const offset = (page - 1) * pageSize;
  const countRow = await db
    .prepare("SELECT COUNT(*) as total FROM media WHERE r2_key LIKE 'uploads/attachments/%'")
    .first<{ total: number }>();
  const total = countRow?.total ?? 0;
  const { results } = await db
    .prepare(
      "SELECT * FROM media WHERE r2_key LIKE 'uploads/attachments/%' ORDER BY created_at DESC LIMIT ? OFFSET ?"
    )
    .bind(pageSize, offset)
    .all<Media>();
  return {
    items: results ?? [],
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize) || 1,
  };
}

export async function listMedia(
  db: D1Database,
  opts: { page?: number; pageSize?: number } = {}
): Promise<Paginated<Media>> {
  const page = opts.page ?? 1;
  const pageSize = opts.pageSize ?? 24;
  const offset = (page - 1) * pageSize;
  const countRow = await db.prepare("SELECT COUNT(*) as total FROM media").first<{ total: number }>();
  const total = countRow?.total ?? 0;
  const { results } = await db
    .prepare("SELECT * FROM media ORDER BY created_at DESC LIMIT ? OFFSET ?")
    .bind(pageSize, offset)
    .all<Media>();
  return {
    items: results ?? [],
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize) || 1,
  };
}

export async function createMedia(
  db: D1Database,
  data: { filename: string; r2_key: string; mime_type: string; size_bytes: number; alt_text?: string }
): Promise<Media> {
  const result = await db
    .prepare(
      "INSERT INTO media (filename, r2_key, mime_type, size_bytes, alt_text) VALUES (?, ?, ?, ?, ?) RETURNING *"
    )
    .bind(data.filename, data.r2_key, data.mime_type, data.size_bytes, data.alt_text ?? "")
    .first<Media>();
  if (!result) throw new Error("Failed to save media");
  return result;
}

export async function deleteMedia(db: D1Database, id: number): Promise<Media | null> {
  const item = await db.prepare("SELECT * FROM media WHERE id = ?").bind(id).first<Media>();
  if (!item) return null;
  await db.prepare("DELETE FROM media WHERE id = ?").bind(id).run();
  return item;
}

export function mediaUrl(item: Media): string {
  return `/uploads/${item.r2_key.replace(/^uploads\//, "")}`;
}
