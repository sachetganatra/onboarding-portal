import { createHash, timingSafeEqual } from "crypto";
import { clearLoginFailures, loginBlocked, recordLoginFailure } from "@/lib/login-rate-limit";
import { signSession } from "@/lib/session";
import { clearSessionCookie, continueTo, redirectPath } from "@/lib/redirect";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function passwordsMatch(input: string, expected: string): boolean {
  const left = createHash("sha256").update(input).digest();
  const right = createHash("sha256").update(expected).digest();
  return timingSafeEqual(left, right);
}

function safeNext(value: string): string {
  return value.startsWith("/admin") && !value.startsWith("//") ? value : "/admin";
}

export async function POST(request: Request) {
  const form = await request.formData();
  const password = String(form.get("password") ?? "");
  const next = safeNext(String(form.get("next") ?? "/admin"));
  const expected = process.env.ADMIN_PASSWORD ?? "";
  const sessionSecret = process.env.ADMIN_SESSION_SECRET ?? "";

  if (loginBlocked(request)) {
    const back = redirectPath(
      `/admin/login?next=${encodeURIComponent(next)}&error=${encodeURIComponent("Too many sign-in attempts. Try again in a few minutes.")}`,
    );
    clearSessionCookie(back);
    return back;
  }

  if (!expected || !sessionSecret) {
    const back = redirectPath(
      `/admin/login?next=${encodeURIComponent(next)}&error=${encodeURIComponent("Admin sign-in is not configured. Set ADMIN_PASSWORD and ADMIN_SESSION_SECRET.")}`,
    );
    clearSessionCookie(back);
    return back;
  }

  if (!passwordsMatch(password, expected)) {
    recordLoginFailure(request);
    const back = redirectPath(`/admin/login?next=${encodeURIComponent(next)}&error=${encodeURIComponent("That password is not correct.")}`);
    clearSessionCookie(back);
    return back;
  }

  clearLoginFailures(request);
  return continueTo(next, await signSession());
}
