import { cookies, headers } from "next/headers";
import { getAdminUser, type AdminRole } from "./admin-users";
import { SESSION_COOKIE, readSession } from "./session";

export type AdminSession = {
  userId: string;
  token: string;
  email: string;
  name: string;
  role: AdminRole;
  superAdmin: boolean;
};

export async function currentSession(): Promise<string> {
  const session = await currentAdminSession();
  return session?.token ?? "";
}

export async function currentAdminSession(): Promise<AdminSession | null> {
  const jar = await cookies();
  const raw = jar.get(SESSION_COOKIE)?.value;
  const fromCookie = raw ? decodeURIComponent(raw) : "";
  const headerStore = await headers();
  const fromHeader = headerStore.get("x-launch-session") ?? "";
  const token = fromCookie || fromHeader;
  const session = await readSession(token);
  if (!session) return null;
  const user = await getAdminUser(session.userId);
  if (!user) return null;
  return {
    userId: user.id,
    token: session.token,
    email: user.email,
    name: user.name,
    role: user.role === "view" ? "view" : "admin",
    superAdmin: user.superAdmin,
  };
}

/** Admin links use the httpOnly cookie; keep the helper for call-site stability. */
export function sessionPath(path: string, _token?: string): string {
  return path;
}
