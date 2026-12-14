import { Brand } from "@/components/brand";
import { IntakeApp } from "@/components/intake/intake-app";
import { InvalidLink } from "@/components/invalid-link";
import { getByIntakeToken, readIntake, readTechnical, toDraft } from "@/lib/client-service";
export const dynamic = "force-dynamic";

export default async function ClientIntakePage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ step?: string; focus?: string; readonly?: string }>;
}) {
  const { token } = await params;
  const query = await searchParams;
  const client = await getByIntakeToken(token);
  if (!client) return <InvalidLink />;
  return (
    <main>
      <div className="mx-auto flex max-w-6xl items-center px-4 py-4 sm:px-6">
        <Brand />
      </div>
      <IntakeApp
        token={token}
        companyName={client.companyName}
        initial={readIntake(client)}
        technical={readTechnical(client)}
        tasks={client.tasks.map(toDraft)}
        initialStep={query.step ?? "welcome"}
        focus={query.focus ?? null}
        submittedAt={client.submittedAt?.toISOString() ?? null}
        scopeApprovedAt={client.scopeApprovedAt?.toISOString() ?? null}
        provisionalGoLive={client.provisionalGoLive}
        readOnly={query.readonly === "1"}
      />
    </main>
  );
}
