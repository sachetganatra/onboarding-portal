import { NextResponse, type NextRequest } from "next/server";
import { publicOrigin } from "./lib/public-origin";
import { SESSION_COOKIE, verifySession } from "./lib/session";

async function acceptedSession(request: NextRequest): Promise<string | null> {
  const fromCookie = request.cookies.get(SESSION_COOKIE)?.value;
  if (await verifySession(fromCookie)) return fromCookie ?? null;
  const fromQuery = request.nextUrl.searchParams.get("s");
  if (await verifySession(fromQuery)) return fromQuery;
  return null;
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname === "/admin/login") return NextResponse.next();
  const token = await acceptedSession(request);
  if (token) {
    const headers = new Headers(request.headers);
    headers.set("x-launch-session", token);
    return NextResponse.next({ request: { headers } });
  }
  const prefetch = request.headers.get("next-router-prefetch") === "1" || request.headers.get("purpose") === "prefetch";
  if (prefetch) return new NextResponse(null, { status: 204, headers: { "cache-control": "no-store" } });
  const next = `${pathname}${request.nextUrl.search}`;
  const login = new URL("/admin/login", publicOrigin(request));
  login.searchParams.set("next", next);
  return NextResponse.redirect(login, 303);
}

export const config = {
  matcher: ["/admin/:path*"],
};
