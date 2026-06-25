const BLOCKED_HOSTS = new Set([
  "localhost",
  "127.0.0.1",
  "0.0.0.0",
  "::1",
  "[::1]",
  "metadata.google.internal",
]);

export function isPrivateHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[/, "").replace(/\]$/, "");
  if (BLOCKED_HOSTS.has(host) || host.endsWith(".local") || host.endsWith(".internal")) return true;
  if (/^127\./.test(host) || /^10\./.test(host) || /^192\.168\./.test(host)) return true;
  if (/^169\.254\./.test(host) || /^0\./.test(host)) return true;
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(host)) return true;
  if (/^fc00:|^fd|^fe80:/i.test(host)) return true;
  return false;
}

/** 校验可对外请求的 http(s) URL，防止 SSRF */
export function validatePublicHttpUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    throw new Error("链接格式无效");
  }
  if (!["http:", "https:"].includes(url.protocol)) {
    throw new Error("仅支持 http / https 链接");
  }
  if (url.username || url.password) {
    throw new Error("链接不能包含账号密码");
  }
  if (isPrivateHost(url.hostname)) {
    throw new Error("不允许访问内网或本地地址");
  }
  return url;
}
