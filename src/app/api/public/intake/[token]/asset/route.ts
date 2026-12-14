import { getByIntakeToken, PortalError, saveAsset } from "@/lib/client-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request, context: { params: Promise<{ token: string }> }) {
  const { token } = await context.params;
  const client = await getByIntakeToken(token);
  if (!client) return Response.json({ ok: false, error: "This link does not match a launch." }, { status: 404 });
  const form = await request.formData();
  const file = form.get("file");
  const key = String(form.get("key") ?? "");
  if (!(file instanceof File) || !key || key.length > 120) {
    return Response.json({ ok: false, error: "Choose a file under 4 MB, or paste a playable link." }, { status: 400 });
  }
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    await saveAsset({
      clientId: client.id,
      key,
      fileName: file.name || "upload",
      mimeType: file.type || "application/octet-stream",
      bytes,
    });
    return Response.json({ ok: true, assetKey: key, fileName: file.name });
  } catch (error) {
    if (error instanceof PortalError) return Response.json({ ok: false, error: error.message }, { status: error.status });
    return Response.json({ ok: false, error: "Could not store that file." }, { status: 500 });
  }
}
