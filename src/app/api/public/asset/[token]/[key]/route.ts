import { getByIntakeToken, getByPreviewToken, getByTechnicalToken, readAsset } from "@/lib/client-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ token: string; key: string }> }) {
  const { token, key } = await context.params;
  const client = (await getByIntakeToken(token)) ?? (await getByTechnicalToken(token)) ?? (await getByPreviewToken(token));
  if (!client) return new Response("Not found", { status: 404 });
  const asset = await readAsset(client.id, key);
  if (!asset) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(asset.bytes), {
    headers: {
      "content-type": asset.mimeType,
      "content-disposition": `inline; filename="${asset.fileName.replaceAll('"', "")}"`,
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
    },
  });
}
