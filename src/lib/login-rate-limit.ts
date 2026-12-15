type Bucket = { count: number; resetAt: number };

const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 8;
const buckets = new Map<string, Bucket>();

/**
 * Prefer the rightmost forwarded hop (added by the trusted proxy).
 * The leftmost address is client-controlled and must not gate rate limits.
 */
function clientKey(request: Request): string {
  const vercel = request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim();
  if (vercel) return `v:${vercel}`;
  const real = request.headers.get("x-real-ip")?.trim();
  if (real) return `r:${real}`;
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const hops = forwarded.split(",").map((part) => part.trim()).filter(Boolean);
    const trusted = hops.at(-1);
    if (trusted) return `f:${trusted}`;
  }
  return "local";
}

export function loginBlocked(request: Request): boolean {
  const key = clientKey(request);
  const now = Date.now();
  const bucket = buckets.get(key);
  if (!bucket) return false;
  if (bucket.resetAt <= now) {
    buckets.delete(key);
    return false;
  }
  return bucket.count >= MAX_ATTEMPTS;
}

export function recordLoginFailure(request: Request): void {
  const key = clientKey(request);
  const now = Date.now();
  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return;
  }
  bucket.count += 1;
}

export function clearLoginFailures(request: Request): void {
  buckets.delete(clientKey(request));
}
