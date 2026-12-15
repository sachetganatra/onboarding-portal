import { countAdminUsers, createAdminUser } from "@/lib/admin-users";
import { PortalError } from "@/lib/portal-error";
import { signSession } from "@/lib/session";
import { clearSessionCookie, continueTo, redirectPath } from "@/lib/redirect";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const form = await request.formData();
  const email = String(form.get("email") ?? "");
  const name = String(form.get("name") ?? "");
  const password = String(form.get("password") ?? "");
  const sessionSecret = process.env.ADMIN_SESSION_SECRET ?? "";

  if (!sessionSecret) {
    return redirectPath(`/admin/login?error=${encodeURIComponent("Set ADMIN_SESSION_SECRET before creating the first admin.")}`);
  }

  if ((await countAdminUsers()) > 0) {
    return redirectPath(`/admin/login?error=${encodeURIComponent("An admin already exists. Sign in with your email.")}`);
  }

  try {
    const user = await createAdminUser({ email, name, password });
    return continueTo("/admin", await signSession(user.id));
  } catch (error) {
    const message = error instanceof PortalError ? error.message : "Could not create that admin account.";
    const back = redirectPath(`/admin/login?error=${encodeURIComponent(message)}`);
    clearSessionCookie(back);
    return back;
  }
}
