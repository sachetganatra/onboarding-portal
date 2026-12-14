export const SESSION_COOKIE = "launch_admin";

// Lax, not Partitioned. The preview proxy drops Partitioned cookies on the
// redirect after sign-in, which sent every following request back to the login page.
export const adminCookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: 60 * 60 * 24 * 14,
};
const VERSION = "v1";
const FOURTEEN_DAYS = 14 * 24 * 60 * 60 * 1000;

export function sessionSecret(): string {
  return process.env.ADMIN_SESSION_SECRET || process.env.ADMIN_PASSWORD || "";
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

async function hmac(payload: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));
  return bytesToBase64Url(new Uint8Array(signature));
}

function signaturesMatch(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let mismatch = 0;
  for (let index = 0; index < a.length; index += 1) mismatch |= a.charCodeAt(index) ^ b.charCodeAt(index);
  return mismatch === 0;
}

export async function signSession(now = Date.now()): Promise<string> {
  const secret = sessionSecret();
  if (!secret) throw new Error("ADMIN_PASSWORD is not set");
  const expires = now + FOURTEEN_DAYS;
  const payload = `${VERSION}.${expires}`;
  return `${payload}.${await hmac(payload, secret)}`;
}

export async function verifySession(token: string | undefined | null, now = Date.now()): Promise<boolean> {
  const secret = sessionSecret();
  if (!token || !secret) return false;
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  const [version, expiresText, signature] = parts;
  if (version !== VERSION) return false;
  const expires = Number(expiresText);
  if (!Number.isFinite(expires) || expires < now) return false;
  const expected = await hmac(`${version}.${expiresText}`, secret);
  return signaturesMatch(expected, signature);
}
