const TRUSTED_DEV_HOST = /^(localhost|127\.0\.0\.1)(:\d+)?$|\.agent\.cvm\.dev$|\.cursorvm\.com$|\.trycloudflare\.com$/;

function configuredOrigin(): string | null {
  const raw = process.env.PUBLIC_BASE_URL?.trim();
  if (!raw) return null;
  try {
    return new URL(raw).origin;
  } catch {
    return null;
  }
}

/** Only allow preview-dev Origin/Referer matching outside production. */
function trustedDevOrigin(value: string | null): string | null {
  if (!value || process.env.NODE_ENV === "production") return null;
  try {
    const url = new URL(value);
    if (TRUSTED_DEV_HOST.test(url.host)) return url.origin;
  } catch {
    return null;
  }
  return null;
}

function requestHostOrigin(request: Request): string | null {
  const host = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim() || request.headers.get("host");
  if (!host) return null;
  const proto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() || "https";
  try {
    return new URL(`${proto}://${host}`).origin;
  } catch {
    return null;
  }
}

/** Browser-facing origin. Prefer PUBLIC_BASE_URL, then the request host — not client Origin. */
export function publicOrigin(request: Request): string {
  return (
    configuredOrigin() ??
    trustedDevOrigin(request.headers.get("origin")) ??
    trustedDevOrigin(request.headers.get("referer")) ??
    requestHostOrigin(request) ??
    new URL(request.url).origin
  );
}

export function publicUrl(request: Request, path: string): URL {
  return new URL(path, publicOrigin(request));
}
