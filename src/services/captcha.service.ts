type CaptchaPayload = {
  cap: true;
  ans: number;
  exp: number;
};

function base64url(data: ArrayBuffer | string): string {
  const str =
    typeof data === "string"
      ? btoa(data)
      : btoa(String.fromCharCode(...new Uint8Array(data)));
  return str.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64url(str: string): string {
  const padded = str + "=".repeat((4 - (str.length % 4)) % 4);
  return atob(padded.replace(/-/g, "+").replace(/_/g, "/"));
}

async function getKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

async function signCaptchaPayload(payload: CaptchaPayload, secret: string): Promise<string> {
  const header = base64url(JSON.stringify({ alg: "HS256", typ: "CAP" }));
  const body = base64url(JSON.stringify(payload));
  const key = await getKey(secret);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${header}.${body}`));
  return `${header}.${body}.${base64url(sig)}`;
}

async function verifyCaptchaPayload(token: string, secret: string): Promise<CaptchaPayload | null> {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [header, body, sig] = parts;
  const key = await getKey(secret);
  const valid = await crypto.subtle.verify(
    "HMAC",
    key,
    Uint8Array.from(atob(sig.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)),
    new TextEncoder().encode(`${header}.${body}`)
  );
  if (!valid) return null;
  try {
    const payload = JSON.parse(fromBase64url(body)) as CaptchaPayload;
    if (!payload.cap || typeof payload.ans !== "number") return null;
    if (payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}

export async function createCaptchaChallenge(secret: string): Promise<{ question: string; token: string }> {
  const a = Math.floor(Math.random() * 9) + 1;
  const b = Math.floor(Math.random() * 9) + 1;
  const ans = a + b;
  const token = await signCaptchaPayload(
    { cap: true, ans, exp: Math.floor(Date.now() / 1000) + 300 },
    secret
  );
  return { question: `${a} + ${b} = ?`, token };
}

export async function verifyCaptchaAnswer(
  secret: string,
  token: string | undefined,
  answer: string | undefined
): Promise<boolean> {
  if (!token?.trim() || answer == null) return false;
  const payload = await verifyCaptchaPayload(token.trim(), secret);
  if (!payload) return false;
  const n = parseInt(String(answer).trim(), 10);
  if (!Number.isFinite(n)) return false;
  return n === payload.ans;
}
