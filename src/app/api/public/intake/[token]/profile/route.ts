import { getByIntakeToken, PortalError, saveLaunchBasics } from "@/lib/client-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request, context: { params: Promise<{ token: string }> }) {
  const { token } = await context.params;
  const client = await getByIntakeToken(token);
  if (!client) return Response.json({ ok: false, error: "This link does not match a launch." }, { status: 404 });
  const body = (await request.json().catch(() => ({}))) as { companyName?: string; provisionalGoLive?: string };
  try {
    const saved = await saveLaunchBasics(client.id, {
      companyName: body.companyName ?? "",
      provisionalGoLive: body.provisionalGoLive ?? "",
    });
    return Response.json({ ok: true, ...saved });
  } catch (error) {
    if (error instanceof PortalError) return Response.json({ ok: false, error: error.message }, { status: error.status });
    return Response.json({ ok: false, error: "Could not save." }, { status: 500 });
  }
}
