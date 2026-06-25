import { createMiddleware } from "hono/factory";
import type { Env, UserPayload } from "../env";
import { getTokenFromCookie, verifyToken } from "../lib/jwt";
import { isAdminRole } from "../services/user.service";

export type AuthVariables = {
  user: UserPayload;
};

export const authMiddleware = createMiddleware<{ Bindings: Env; Variables: AuthVariables }>(
  async (c, next) => {
    const secret = c.env.JWT_SECRET || "dev-secret-change-me";
    const token = getTokenFromCookie(c.req.header("Cookie"));
    if (!token) return c.json({ error: "Unauthorized" }, 401);
    const user = await verifyToken(token, secret);
    if (!user) return c.json({ error: "Invalid or expired token" }, 401);
    if (!isAdminRole(user.role)) return c.json({ error: "Admin access required" }, 403);
    c.set("user", user);
    await next();
  }
);

export async function getOptionalUser(c: {
  env: Env;
  req: { header: (name: string) => string | undefined };
}): Promise<UserPayload | null> {
  const secret = c.env.JWT_SECRET || "dev-secret-change-me";
  const token = getTokenFromCookie(c.req.header("Cookie"));
  if (!token) return null;
  const user = await verifyToken(token, secret);
  if (!user) return null;
  return user;
}
