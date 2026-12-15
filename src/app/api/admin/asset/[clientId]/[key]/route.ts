import { cookies } from "next/headers";
import { readAsset } from "@/lib/client-service";
import { SESSION_COOKIE, verifySession } from "@/lib/session";
import { assetResponseHeaders } from "@/lib/uploads";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ clientId: string; key: string }> }) {
  const jar = await cookies();
  const raw = jar.get(SESSION_COOKIE)?.value;
  const ok = await verifySession(raw ? decodeURIComponent(raw) : raw);
  if (!ok) return new Response("Unauthorized", { status: 401 });
  const { clientId, key } = await context.params;
  const asset = await readAsset(clientId, key);
  if (!asset) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(asset.bytes), {
    headers: assetResponseHeaders(asset.fileName, asset.mimeType),
  });
}
