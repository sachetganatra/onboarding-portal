import { formatLongDate, formatTimestamp } from "@/lib/dates";
import { nextOpenTask } from "@/lib/domain";
import { deriveStage } from "@/lib/stage";
import { getByPreviewToken, readIntake, readTechnical, toDraft } from "@/lib/client-service";
import { Brand } from "@/components/brand";
import { InvalidLink } from "@/components/invalid-link";
import { MilestoneStrip } from "@/components/milestone-strip";
import { NextAction, TaskList } from "@/components/next-action";
import { ReadOnlyLaunch } from "@/components/read-only-launch";
import { Pill, StatusPill } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function PreviewPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const client = await getByPreviewToken(token);
  if (!client) return <InvalidLink />;
  const tasks = client.tasks.map(toDraft);
  const stage = deriveStage(client);
  const launch = tasks.find((task) => task.key === "go_live")?.dueDate ?? client.provisionalGoLive;
  return (
    <main className="mx-auto max-w-4xl space-y-4 px-4 py-6 sm:px-6">
      <Brand />
      <div data-testid="preview-banner" className="rounded-2xl border border-accent/30 bg-accentSoft px-4 py-3 text-sm leading-6">
        Read-only preview for {client.companyName}. This link cannot open the dashboard or any other client.
      </div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 data-testid="company-name" className="font-serif text-4xl">{client.companyName}</h1>
        <div className="flex items-center gap-2">
          <Pill>{stage.label}</Pill>
          <span className="text-sm">Launch target {formatLongDate(launch)}</span>
        </div>
      </div>
      <NextAction task={nextOpenTask(tasks)} />
      <MilestoneStrip tasks={tasks} />
      <TaskList tasks={tasks} />
      <ReadOnlyLaunch intake={readIntake(client)} technical={readTechnical(client)} assetBase={`/api/public/asset/${token}`} />
      <section className="rounded-2xl border border-line bg-card p-4 text-sm">
        <h2 className="font-serif text-2xl">Approvals</h2>
        <p className="mt-2">{client.scopeApprovedAt && !client.scopeStale ? `Scope approved by ${client.scopeApprovedBy} on ${formatTimestamp(client.scopeApprovedAt)}.` : "Scope is not approved."}</p>
        <ul className="mt-3 space-y-1">
          {client.checks.map((check) => (
            <li key={check.id} className="flex items-center justify-between gap-3">
              <span>{check.label}</span>
              <StatusPill status={check.status} />
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
