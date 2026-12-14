import { headers } from "next/headers";
import { verifySession } from "./session";

export async function currentSession(): Promise<string> {
  const headerStore = await headers();
  const token = headerStore.get("x-launch-session") ?? "";
  return (await verifySession(token)) ? token : "";
}

export function sessionPath(path: string, token: string): string {
  if (!token) return path;
  const url = new URL(path, "http://localhost");
  url.searchParams.set("s", token);
  return `${url.pathname}${url.search}${url.hash}`;
}
