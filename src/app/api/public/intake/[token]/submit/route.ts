import { getByIntakeToken, PortalError, submitIntake } from "@/lib/client-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request, context: { params: Promise<{ token: string }> }) {
  const { token } = await context.params;
  const client = await getByIntakeToken(token);
  if (!client) return Response.json({ ok: false, error: "This link does not match a launch." }, { status: 404 });
  const body = (await request.json().catch(() => ({}))) as { submittedBy?: string };
  try {
    await submitIntake(client.id, body.submittedBy ?? "");
    return Response.json({ ok: true });
  } catch (error) {
    if (error instanceof PortalError) return Response.json({ ok: false, error: error.message }, { status: error.status });
    console.error("submit failed", error);
    const message = error instanceof Error ? error.message : "Could not submit.";
    return Response.json({ ok: false, error: message || "Could not submit." }, { status: 500 });
  }
}
