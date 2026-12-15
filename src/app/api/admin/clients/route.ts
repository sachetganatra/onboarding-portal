import { canEditLaunches, getAdminUser } from "@/lib/admin-users";
import { PortalError, createLaunch } from "@/lib/client-service";
import { SESSION_COOKIE, readSession } from "@/lib/session";
import { continueTo, redirectPath } from "@/lib/redirect";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function sessionToken(request: Request): string | undefined {
  const header = request.headers.get("cookie") ?? "";
  for (const part of header.split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (name === SESSION_COOKIE) return decodeURIComponent(rest.join("="));
  }
  return undefined;
}

export async function POST(request: Request) {
  const form = await request.formData();
  const session = sessionToken(request);
  const parsed = await readSession(session);
  const user = parsed ? await getAdminUser(parsed.userId) : null;
  if (!parsed || !user) {
    return redirectPath(`/admin/login?next=${encodeURIComponent("/admin/clients/new")}`);
  }
  if (!canEditLaunches(user)) {
    return redirectPath(`/admin?error=${encodeURIComponent("View access cannot create clients.")}`);
  }
  try {
    const client = await createLaunch({
      companyName: String(form.get("companyName") ?? ""),
      website: String(form.get("website") ?? ""),
      mainContactName: String(form.get("mainContactName") ?? ""),
      mainContactEmail: String(form.get("mainContactEmail") ?? ""),
      mainContactRole: String(form.get("mainContactRole") ?? ""),
      technicalContactName: String(form.get("technicalContactName") ?? ""),
      technicalContactEmail: String(form.get("technicalContactEmail") ?? ""),
      approverName: String(form.get("approverName") ?? ""),
      approverEmail: String(form.get("approverEmail") ?? ""),
      interactOwner: String(form.get("interactOwner") ?? ""),
      intakeStartDate: String(form.get("intakeStartDate") ?? ""),
      provisionalGoLive: String(form.get("provisionalGoLive") ?? ""),
    });
    return continueTo(`/admin/clients/${client.id}?created=1`, session);
  } catch (error) {
    const message = error instanceof PortalError ? error.message : "Could not create that client.";
    return redirectPath(`/admin/clients/new?error=${encodeURIComponent(message)}`);
  }
}
