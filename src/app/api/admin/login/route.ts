import { authenticateAdmin } from "@/lib/admin-users";
import { clearLoginFailures, loginBlocked, recordLoginFailure } from "@/lib/login-rate-limit";
import { signSession } from "@/lib/session";
import { clearSessionCookie, continueTo, redirectPath } from "@/lib/redirect";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function safeNext(value: string): string {
  return value.startsWith("/admin") && !value.startsWith("//") ? value : "/admin";
}

export async function POST(request: Request) {
  const form = await request.formData();
  const email = String(form.get("email") ?? "");
  const password = String(form.get("password") ?? "");
  const next = safeNext(String(form.get("next") ?? "/admin"));
  const sessionSecret = process.env.ADMIN_SESSION_SECRET ?? "";

  if (loginBlocked(request)) {
    const back = redirectPath(
      `/admin/login?next=${encodeURIComponent(next)}&error=${encodeURIComponent("Too many sign-in attempts. Try again in a few minutes.")}`,
    );
    clearSessionCookie(back);
    return back;
  }

  if (!sessionSecret) {
    const back = redirectPath(
      `/admin/login?next=${encodeURIComponent(next)}&error=${encodeURIComponent("Admin sign-in is not configured. Set ADMIN_SESSION_SECRET.")}`,
    );
    clearSessionCookie(back);
    return back;
  }

  const user = await authenticateAdmin(email, password);
  if (!user) {
    recordLoginFailure(request);
    const back = redirectPath(
      `/admin/login?next=${encodeURIComponent(next)}&error=${encodeURIComponent("That email or password is not correct.")}`,
    );
    clearSessionCookie(back);
    return back;
  }

  clearLoginFailures(request);
  return continueTo(next, await signSession(user.id));
}
