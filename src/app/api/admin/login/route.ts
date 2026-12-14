import { createHash, timingSafeEqual } from "crypto";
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

  if (!expected || !passwordsMatch(password, expected)) {
    const back = redirectPath(`/admin/login?next=${encodeURIComponent(next)}&error=${encodeURIComponent(expected ? "That password is not correct." : "Admin sign-in is not configured. Set ADMIN_PASSWORD.")}`);
    clearSessionCookie(back);
    return back;
  }

  return continueTo(next, await signSession());
}
