import { headers } from "next/headers";
import { verifySession } from "./session";

export async function currentSession(): Promise<string> {
  const headerStore = await headers();
  const token = headerStore.get("x-launch-session") ?? "";
  return (await verifySession(token)) ? token : "";
}

/** Admin links use the httpOnly cookie; keep the helper for call-site stability. */
export function sessionPath(path: string, _token?: string): string {
  return path;
}
