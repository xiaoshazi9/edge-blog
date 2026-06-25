import { Hono } from "hono";
import type { Env } from "../env";
import { signToken, setSessionCookie, clearSessionCookie } from "../lib/jwt";
import { ensureAdminUser, getSiteSettings } from "../services/settings.service";
import {
  authenticateUser,
  getUserById,
  isAdminRole,
  registerUser,
  changePassword,
  updateUser,
} from "../services/user.service";
import type { UserRole } from "../env";

const auth = new Hono<{ Bindings: Env }>();

function publicUser(user: {
  id: number;
  username: string;
  email: string;
  display_name: string;
  avatar_url?: string;
  role: UserRole;
}) {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    display_name: user.display_name,
    avatar_url: user.avatar_url || "",
    role: user.role,
  };
}

auth.post("/login", async (c) => {
  const body = await c.req.json<{
    username?: string;
    password?: string;
    admin?: boolean;
    captcha_token?: string;
    captcha_answer?: string;
  }>();
  if (!body.username || !body.password) {
    return c.json({ error: "Username and password required" }, 400);
  }

  if (body.admin) {
    const site = await getSiteSettings(c.env.DB);
    if (site.admin_login_captcha) {
      const { verifyCaptchaAnswer } = await import("../services/captcha.service");
      const secret = c.env.JWT_SECRET || "dev-secret-change-me";
      const ok = await verifyCaptchaAnswer(secret, body.captcha_token, body.captcha_answer);
      if (!ok) return c.json({ error: "验证码错误" }, 400);
    }
  }

  await ensureAdminUser(c.env, "admin", "admin123");

  const user = await authenticateUser(c.env.DB, body.username, body.password);
  if (!user) return c.json({ error: "Invalid credentials" }, 401);

  const role = (user.role as UserRole) || "subscriber";
  if (body.admin && !isAdminRole(role)) {
    return c.json({ error: "No admin access" }, 403);
  }

  const secret = c.env.JWT_SECRET || "dev-secret-change-me";
  const token = await signToken(
    { sub: user.id, username: user.username, role },
    secret
  );
  c.header("Set-Cookie", setSessionCookie(token));
  return c.json({
    ok: true,
    user: publicUser({
      id: user.id,
      username: user.username,
      email: user.email || "",
      display_name: user.display_name || user.username,
      role,
    }),
  });
});

auth.post("/register", async (c) => {
  const site = await getSiteSettings(c.env.DB);
  if (!site.allow_registration) {
    return c.json({ error: "Registration is disabled" }, 403);
  }

  const body = await c.req.json<{
    username?: string;
    password?: string;
    email?: string;
    display_name?: string;
  }>();
  if (!body.username || !body.password) {
    return c.json({ error: "Username and password required" }, 400);
  }
  if (body.password.length < 6) {
    return c.json({ error: "Password must be at least 6 characters" }, 400);
  }

  try {
    const user = await registerUser(c.env.DB, {
      username: body.username,
      password: body.password,
      email: body.email,
      display_name: body.display_name,
    });
    const secret = c.env.JWT_SECRET || "dev-secret-change-me";
    const token = await signToken(
      { sub: user.id, username: user.username, role: user.role },
      secret
    );
    c.header("Set-Cookie", setSessionCookie(token));
    return c.json({ ok: true, user: publicUser(user) }, 201);
  } catch (e) {
    return c.json({ error: e instanceof Error ? e.message : "Registration failed" }, 400);
  }
});

auth.get("/config", async (c) => {
  const site = await getSiteSettings(c.env.DB);
  return c.json({
    allow_registration: site.allow_registration,
    admin_login_captcha: site.admin_login_captcha,
  });
});

auth.post("/logout", (c) => {
  c.header("Set-Cookie", clearSessionCookie());
  return c.json({ ok: true });
});

auth.get("/me", async (c) => {
  const { getOptionalUser } = await import("../middleware/auth");
  const payload = await getOptionalUser(c);
  if (!payload) return c.json({ error: "Unauthorized" }, 401);
  const user = await getUserById(c.env.DB, payload.sub);
  if (!user || user.status === "disabled") return c.json({ error: "Unauthorized" }, 401);
  return c.json({ user: publicUser(user) });
});

auth.put("/profile", async (c) => {
  const { getOptionalUser } = await import("../middleware/auth");
  const payload = await getOptionalUser(c);
  if (!payload) return c.json({ error: "Unauthorized" }, 401);

  const body = await c.req.json<{ display_name?: string; email?: string; avatar_url?: string }>();
  const display_name = body.display_name?.trim();
  if (!display_name || display_name.length < 2) {
    return c.json({ error: "Display name must be at least 2 characters" }, 400);
  }

  const user = await updateUser(c.env.DB, payload.sub, {
    display_name,
    email: body.email?.trim() ?? "",
    avatar_url: body.avatar_url?.trim(),
  });
  if (!user) return c.json({ error: "User not found" }, 404);
  return c.json({ ok: true, user: publicUser(user) });
});

auth.put("/password", async (c) => {
  const { getOptionalUser } = await import("../middleware/auth");
  const payload = await getOptionalUser(c);
  if (!payload) return c.json({ error: "Unauthorized" }, 401);

  const body = await c.req.json<{ old_password?: string; new_password?: string }>();
  if (!body.old_password || !body.new_password) {
    return c.json({ error: "Old and new password required" }, 400);
  }
  if (body.new_password.length < 6) {
    return c.json({ error: "New password must be at least 6 characters" }, 400);
  }

  const ok = await changePassword(c.env.DB, payload.sub, body.old_password, body.new_password);
  if (!ok) return c.json({ error: "Invalid current password" }, 400);
  return c.json({ ok: true });
});

export default auth;
