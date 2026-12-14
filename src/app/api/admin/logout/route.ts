import { bumpSessionEpoch } from "@/lib/session";
import { clearSessionCookie, redirectPath } from "@/lib/redirect";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(_request: Request) {
  await bumpSessionEpoch();
  const response = redirectPath("/admin/login");
  clearSessionCookie(response);
  return response;
}
