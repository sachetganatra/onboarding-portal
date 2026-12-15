import { getByIntakeToken, getByPreviewToken, getByTechnicalToken, readAsset } from "@/lib/client-service";
import { assetResponseHeaders } from "@/lib/uploads";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ token: string; key: string }> }) {
  const { token, key } = await context.params;
  // Admin review screenshots stay on the admin asset route only.
  if (key.startsWith("qc-")) return new Response("Not found", { status: 404 });
  const client = (await getByIntakeToken(token)) ?? (await getByTechnicalToken(token)) ?? (await getByPreviewToken(token));
  if (!client) return new Response("Not found", { status: 404 });
  const asset = await readAsset(client.id, key);
  if (!asset) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(asset.bytes), {
    headers: assetResponseHeaders(asset.fileName, asset.mimeType),
  });
}
