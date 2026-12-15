import { cookies, headers } from "next/headers";
import { SESSION_COOKIE, verifySession } from "./session";

export async function currentSession(): Promise<string> {
  const jar = await cookies();
  const raw = jar.get(SESSION_COOKIE)?.value;
  const fromCookie = raw ? decodeURIComponent(raw) : "";
  if (fromCookie && (await verifySession(fromCookie))) return fromCookie;

  const headerStore = await headers();
  const fromHeader = headerStore.get("x-launch-session") ?? "";
  return (await verifySession(fromHeader)) ? fromHeader : "";
}

/** Admin links use the httpOnly cookie; keep the helper for call-site stability. */
export function sessionPath(path: string, _token?: string): string {
  return path;
}
