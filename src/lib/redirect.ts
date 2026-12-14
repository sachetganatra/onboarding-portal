import { NextResponse } from "next/server";
import { SESSION_COOKIE, adminCookieOptions } from "./session-crypto";

/** Relative Location so the browser stays on the preview host, not the internal one. */
export function redirectPath(path: string): NextResponse {
  return new NextResponse(null, {
    status: 303,
    headers: {
      Location: path,
      "Cache-Control": "no-store",
    },
  });
}

export function setSessionCookie(response: NextResponse, token: string) {
  const secure = adminCookieOptions.secure ? "; Secure" : "";
  response.headers.append(
    "Set-Cookie",
    `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; Max-Age=${adminCookieOptions.maxAge}; HttpOnly; SameSite=Lax${secure}`,
  );
}

/** Prefer the httpOnly cookie. Do not put the session token in the URL. */
export function continueTo(path: string, token?: string): NextResponse {
  const response = redirectPath(path);
  if (token) setSessionCookie(response, token);
  return response;
}

export function clearSessionCookie(response: NextResponse) {
  const secure = adminCookieOptions.secure ? "; Secure" : "";
  response.headers.append("Set-Cookie", `${SESSION_COOKIE}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax${secure}`);
}
