export interface Env {
  DB: D1Database;
  /** 未绑定 R2 时为空（例如账号无法开通 R2，仅用 GitHub 图床） */
  MEDIA?: R2Bucket;
  ASSETS: Fetcher;
  JWT_SECRET: string;
  SITE_TITLE?: string;
}

export type UserRole = "administrator" | "editor" | "subscriber";

export type UserPayload = {
  sub: number;
  username: string;
  role: UserRole;
  exp: number;
};
