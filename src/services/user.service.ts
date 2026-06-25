import { hashPassword, verifyPassword } from "../lib/password";

export type UserRole = "administrator" | "editor" | "subscriber";
export type UserStatus = "active" | "disabled";

export type User = {
  id: number;
  username: string;
  email: string;
  display_name: string;
  avatar_url: string;
  role: UserRole;
  status: UserStatus;
  created_at: string;
};

export type UserRow = User & { password_hash: string };

const ADMIN_ROLES: UserRole[] = ["administrator", "editor"];

export function isAdminRole(role: string): boolean {
  return ADMIN_ROLES.includes(role as UserRole);
}

export function isAdministrator(role: string): boolean {
  return role === "administrator";
}

/** 评论验证码：仅站点管理员可豁免，游客/订阅者/编辑均需要 */
export function shouldRequireCommentCaptcha(
  enabled: boolean,
  user: { role: string } | null | undefined
): boolean {
  if (!enabled) return false;
  if (user && isAdministrator(user.role)) return false;
  return true;
}

function sanitizeUser(row: UserRow): User {
  return {
    id: row.id,
    username: row.username,
    email: row.email || "",
    display_name: row.display_name || row.username,
    avatar_url: row.avatar_url || "",
    role: (row.role as UserRole) || "subscriber",
    status: (row.status as UserStatus) || "active",
    created_at: row.created_at,
  };
}

export async function getUserById(db: D1Database, id: number): Promise<User | null> {
  const row = await db.prepare("SELECT * FROM users WHERE id = ?").bind(id).first<UserRow>();
  return row ? sanitizeUser(row) : null;
}

export async function getUserByUsername(db: D1Database, username: string): Promise<UserRow | null> {
  return db.prepare("SELECT * FROM users WHERE username = ?").bind(username).first<UserRow>();
}

export async function listUsers(db: D1Database): Promise<User[]> {
  const { results } = await db
    .prepare("SELECT * FROM users ORDER BY id ASC")
    .all<UserRow>();
  return (results ?? []).map(sanitizeUser);
}

export async function createUser(
  db: D1Database,
  data: {
    username: string;
    password: string;
    email?: string;
    display_name?: string;
    role?: UserRole;
    status?: UserStatus;
  }
): Promise<User> {
  const existing = await getUserByUsername(db, data.username);
  if (existing) throw new Error("Username already exists");

  const hash = await hashPassword(data.password);
  const row = await db
    .prepare(
      `INSERT INTO users (username, password_hash, email, display_name, role, status)
       VALUES (?, ?, ?, ?, ?, ?) RETURNING *`
    )
    .bind(
      data.username.trim(),
      hash,
      data.email?.trim() || "",
      data.display_name?.trim() || data.username.trim(),
      data.role || "subscriber",
      data.status || "active"
    )
    .first<UserRow>();
  if (!row) throw new Error("Failed to create user");
  return sanitizeUser(row);
}

export async function updateUser(
  db: D1Database,
  id: number,
  data: {
    email?: string;
    display_name?: string;
    avatar_url?: string;
    role?: UserRole;
    status?: UserStatus;
    password?: string;
  }
): Promise<User | null> {
  const existing = await db.prepare("SELECT * FROM users WHERE id = ?").bind(id).first<UserRow>();
  if (!existing) return null;

  const email = data.email !== undefined ? data.email.trim() : existing.email;
  const display_name =
    data.display_name !== undefined ? data.display_name.trim() : existing.display_name;
  const avatar_url = data.avatar_url !== undefined ? data.avatar_url.trim() : existing.avatar_url || "";
  const role = data.role ?? existing.role;
  const status = data.status ?? existing.status;

  if (data.password) {
    const hash = await hashPassword(data.password);
    await db
      .prepare(
        "UPDATE users SET email=?, display_name=?, avatar_url=?, role=?, status=?, password_hash=? WHERE id=?"
      )
      .bind(email, display_name, avatar_url, role, status, hash, id)
      .run();
  } else {
    await db
      .prepare("UPDATE users SET email=?, display_name=?, avatar_url=?, role=?, status=? WHERE id=?")
      .bind(email, display_name, avatar_url, role, status, id)
      .run();
  }

  return getUserById(db, id);
}

export async function deleteUser(db: D1Database, id: number): Promise<boolean> {
  const admins = await db
    .prepare("SELECT COUNT(*) as c FROM users WHERE role IN ('administrator','editor') AND id != ?")
    .bind(id)
    .first<{ c: number }>();
  const user = await getUserById(db, id);
  if (!user) return false;
  if (isAdminRole(user.role) && (admins?.c ?? 0) === 0) {
    throw new Error("Cannot delete the last administrator");
  }
  const r = await db.prepare("DELETE FROM users WHERE id = ?").bind(id).run();
  return (r.meta.changes ?? 0) > 0;
}

/** 站点默认作者（首个活跃管理员），用于文章/评论作者标识 */
export async function getSiteAuthorUser(db: D1Database): Promise<User | null> {
  const row = await db
    .prepare(
      "SELECT * FROM users WHERE role = 'administrator' AND status = 'active' ORDER BY id ASC LIMIT 1"
    )
    .first<UserRow>();
  return row ? sanitizeUser(row) : null;
}

export async function changePassword(
  db: D1Database,
  userId: number,
  oldPassword: string,
  newPassword: string
): Promise<boolean> {
  const user = await db
    .prepare("SELECT password_hash FROM users WHERE id = ?")
    .bind(userId)
    .first<{ password_hash: string }>();
  if (!user || !(await verifyPassword(oldPassword, user.password_hash))) {
    return false;
  }
  const hash = await hashPassword(newPassword);
  await db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").bind(hash, userId).run();
  return true;
}

export async function registerUser(
  db: D1Database,
  data: { username: string; password: string; email?: string; display_name?: string }
): Promise<User> {
  if (!data.username?.trim() || !data.password || data.password.length < 6) {
    throw new Error("Invalid registration data");
  }
  return createUser(db, {
    ...data,
    role: "subscriber",
    status: "active",
  });
}

export async function authenticateUser(
  db: D1Database,
  username: string,
  password: string
): Promise<UserRow | null> {
  const user = await getUserByUsername(db, username);
  if (!user || user.status === "disabled") return null;
  if (!(await verifyPassword(password, user.password_hash))) return null;
  return user;
}
