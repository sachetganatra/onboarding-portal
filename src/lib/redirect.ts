import { NextResponse } from "next/server";
import { SESSION_COOKIE, adminCookieOptions } from "./session";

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
  response.headers.append(
    "Set-Cookie",
    `${SESSION_COOKIE}=${token}; Path=/; Max-Age=${adminCookieOptions.maxAge}; HttpOnly; SameSite=Lax`,
  );
}

function withSession(path: string, token: string): string {
  const url = new URL(path, "http://localhost");
  url.searchParams.set("s", token);
  return `${url.pathname}${url.search}`;
}

/** Stay on this host. The session is in the next URL because this preview drops cookies. */
export function continueTo(path: string, token?: string): NextResponse {
  const target = token ? withSession(path, token) : path;
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Continue</title></head><body><p>Continuing…</p><script>${
    token
      ? `try{sessionStorage.setItem("launch_admin_session",${JSON.stringify(token)});}catch(e){}document.cookie=${JSON.stringify(
          `${SESSION_COOKIE}=${token}; Path=/; Max-Age=${adminCookieOptions.maxAge}; SameSite=Lax`,
        )};`
      : ""
  }location.replace(${JSON.stringify(target)});</script></body></html>`;
  const response = new NextResponse(html, {
    status: 200,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
    },
  });
  if (token) setSessionCookie(response, token);
  return response;
}

export function clearSessionCookie(response: NextResponse) {
  response.headers.append("Set-Cookie", `${SESSION_COOKIE}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax`);
}
