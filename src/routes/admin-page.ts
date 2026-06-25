import { Hono } from "hono";
import type { Env } from "../env";

const adminPage = new Hono<{ Bindings: Env }>();

adminPage.get("/*", async (c) => {
  const url = new URL(c.req.url);
  const path = url.pathname;
  const relative = path.replace(/^\/admin\/?/, "");

  if (relative && /\.(css|js|map|png|jpg|jpeg|gif|svg|ico|woff2?|html)$/i.test(relative)) {
    return c.env.ASSETS.fetch(new Request(new URL(path, url.origin).toString(), { method: "GET" }));
  }

  const indexReq = new Request(new URL("/admin/index.html", url.origin).toString(), { method: "GET" });
  const res = await c.env.ASSETS.fetch(indexReq);
  return new Response(res.body, {
    status: res.status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-cache",
    },
  });
});

export default adminPage;
