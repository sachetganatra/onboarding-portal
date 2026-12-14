import { getByIntakeToken, getByTechnicalToken, PortalError, saveTechnicalDocument } from "@/lib/client-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request, context: { params: Promise<{ token: string }> }) {
  const { token } = await context.params;
  const client = (await getByTechnicalToken(token)) ?? (await getByIntakeToken(token));
  if (!client) return Response.json({ ok: false, error: "This link does not match a launch." }, { status: 404 });
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: "The answers could not be read." }, { status: 400 });
  }
  try {
    const document = await saveTechnicalDocument(client.id, body);
    return Response.json({ ok: true, document });
  } catch (error) {
    if (error instanceof PortalError) {
      return Response.json({ ok: false, error: error.message, code: error.status === 422 ? "secret" : "invalid" }, { status: error.status });
    }
    return Response.json({ ok: false, error: "Could not save." }, { status: 500 });
  }
}
