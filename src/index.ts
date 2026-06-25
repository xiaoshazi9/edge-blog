import { Hono } from "hono";
import type { Env } from "./env";
import authRoutes from "./routes/auth";
import adminApi from "./routes/admin-api";
import publicRoutes from "./routes/public";
import adminPage from "./routes/admin-page";

const app = new Hono<{ Bindings: Env }>();

app.route("/api/auth", authRoutes);
app.route("/api/admin", adminApi);
app.route("/admin", adminPage);

// Public routes (must be last due to catch-all)
app.route("/", publicRoutes);

app.notFound((c) => c.json({ error: "Not found" }, 404));

app.onError((err, c) => {
  console.error(err);
  return c.json({ error: "Internal server error" }, 500);
});

export default app;
