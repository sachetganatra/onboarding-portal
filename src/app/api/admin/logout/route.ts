import { clearSessionCookie, redirectPath } from "@/lib/redirect";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Clears this browser session only. Other signed-in teammates stay signed in. */
export async function POST(_request: Request) {
  const response = redirectPath("/admin/login");
  clearSessionCookie(response);
  return response;
}
