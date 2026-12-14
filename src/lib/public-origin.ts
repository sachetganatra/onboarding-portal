const TRUSTED_DEV_HOST = /^(localhost|127\.0\.0\.1)(:\d+)?$|\.agent\.cvm\.dev$|\.cursorvm\.com$|\.trycloudflare\.com$/;

/** Browser-facing origin. Prefer the Origin header over the internal forwarded host. */
function trustedOrigin(value: string | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (TRUSTED_DEV_HOST.test(url.host)) return url.origin;
  } catch {
    return null;
  }
  return null;
}

function hostUrl(request: Request): string | null {
  const host = request.headers.get("host");
  if (!host) return null;
  const proto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() || "http";
  return `${proto}://${host}`;
}

export function publicOrigin(request: Request): string {
  return (
    trustedOrigin(request.headers.get("origin")) ??
    trustedOrigin(request.headers.get("referer")) ??
    trustedOrigin(hostUrl(request)) ??
    new URL(request.url).origin
  );
}

export function publicUrl(request: Request, path: string): URL {
  return new URL(path, publicOrigin(request));
}
