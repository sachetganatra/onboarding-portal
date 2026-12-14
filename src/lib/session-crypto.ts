export const SESSION_COOKIE = "launch_admin";

export const adminCookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: 60 * 60 * 24 * 14,
};

export const SESSION_VERSION = "v2";
const FOURTEEN_DAYS = 14 * 24 * 60 * 60 * 1000;

export function sessionSecret(): string {
  return process.env.ADMIN_SESSION_SECRET || "";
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

export async function signSessionParts(epoch: number, now = Date.now()): Promise<string> {
  const secret = sessionSecret();
  if (!secret) throw new Error("ADMIN_SESSION_SECRET is not set");
  if (!process.env.ADMIN_PASSWORD) throw new Error("ADMIN_PASSWORD is not set");
  const expires = now + FOURTEEN_DAYS;
  const payload = `${SESSION_VERSION}.${expires}.${epoch}`;
  return `${payload}.${await hmac(payload, secret)}`;
}

/** Edge-safe: checks version, expiry, and HMAC. Does not check server-side revocation. */
export async function verifySessionShape(
  token: string | undefined | null,
  now = Date.now(),
): Promise<{ epoch: number; token: string } | null> {
  const secret = sessionSecret();
  if (!token || !secret) return null;
  const parts = token.split(".");
  if (parts.length !== 4) return null;
  const [version, expiresText, epochText, signature] = parts;
  if (version !== SESSION_VERSION) return null;
  const expires = Number(expiresText);
  const epoch = Number(epochText);
  if (!Number.isFinite(expires) || expires < now) return null;
  if (!Number.isFinite(epoch)) return null;
  const expected = await hmac(`${version}.${expiresText}.${epochText}`, secret);
  if (!signaturesMatch(expected, signature)) return null;
  return { epoch, token };
}
