import { NextResponse, type NextRequest } from "next/server";
import { publicOrigin } from "./lib/public-origin";
import { SESSION_COOKIE, verifySessionShape } from "./lib/session-crypto";

async function acceptedSession(request: NextRequest): Promise<string | null> {
  const raw = request.cookies.get(SESSION_COOKIE)?.value;
  if (!raw) return null;
  const token = decodeURIComponent(raw);
  const shaped = await verifySessionShape(token);
  return shaped ? token : null;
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
