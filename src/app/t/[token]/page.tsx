import { Brand } from "@/components/brand";
import { InvalidLink } from "@/components/invalid-link";
import { TechnicalForm } from "@/components/technical/technical-form";
import { getByTechnicalToken, readIntake, readTechnical, toDraft } from "@/lib/client-service";

export const dynamic = "force-dynamic";

export default async function TechnicalPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const client = await getByTechnicalToken(token);
  if (!client) return <InvalidLink />;
  return (
    <main>
      <div className="mx-auto flex max-w-3xl items-center px-4 py-4 sm:px-6">
        <Brand />
      </div>
      <TechnicalForm token={token} companyName={client.companyName} initial={readTechnical(client)} intake={readIntake(client)} tasks={client.tasks.map(toDraft)} />
    </main>
  );
}
