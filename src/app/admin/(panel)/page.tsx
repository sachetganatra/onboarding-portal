import Link from "next/link";
import { ensureSampleAction } from "../actions";
import { listClients, toDraft } from "@/lib/client-service";
import { formatShortDate, todayIso } from "@/lib/dates";
import { nextOpenTask } from "@/lib/domain";
import { deriveStage, matchesFilter, type DashboardFilter, type StageId } from "@/lib/stage";
import { buttonClass, Pill } from "@/components/ui";
import { canEditLaunches } from "@/lib/admin-users";
import { currentAdminSession, sessionPath } from "@/lib/session-path";
import { cx } from "@/lib/cx";

const FILTERS: Array<{ id: DashboardFilter; label: string; hint: string }> = [
  { id: "all", label: "In a launch", hint: "Every company on this desk" },
  { id: "ready_for_review", label: "Ready for review", hint: "Submitted, waiting on a decision" },
  { id: "waiting_on_client", label: "With the client", hint: "The next step is theirs" },
  { id: "waiting_on_interact", label: "With Interact AI", hint: "The next step is ours" },
  { id: "overdue", label: "Past due", hint: "The next date has passed" },
];

const STAGE_READ: Record<StageId, string> = {
  intake: "still being filled in",
  ready_for_review: "submitted and ready for review",
  scope_approved: "approved on scope",
  approved_for_build: "approved to build",
  ready_to_launch: "ready for the last checks",
  live: "live",
};

export const dynamic = "force-dynamic";

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ filter?: string }> }) {
  const params = await searchParams;
  const session = await currentAdminSession();
  const canEdit = session ? canEditLaunches(session) : false;
  const filter = FILTERS.some((item) => item.id === params.filter) ? (params.filter as DashboardFilter) : "all";
  const clients = await listClients();
  const today = todayIso();
  const all = clients.map((client) => {
    const tasks = client.tasks.map(toDraft);
    const stage = deriveStage(client);
    const next = nextOpenTask(tasks);
    const launch = tasks.find((task) => task.key === "go_live")?.dueDate ?? client.provisionalGoLive;
    return { client, tasks, stage, next, launch };
  });
  const counts = Object.fromEntries(
    FILTERS.map((item) => [item.id, all.filter((row) => matchesFilter(item.id, { stageId: row.stage.id, tasks: row.tasks })).length]),
  ) as Record<DashboardFilter, number>;
  const rows = all.filter((row) => matchesFilter(filter, { stageId: row.stage.id, tasks: row.tasks }));

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-serif text-4xl tracking-tight">Launches</h1>
        {canEdit ? (
          <Link href={sessionPath("/admin/clients/new", session?.token)} prefetch={false} data-testid="new-client" className={buttonClass()}>+ New client</Link>
        ) : null}
      </div>

      {clients.length === 0 ? (
        canEdit ? (
          <form action={ensureSampleAction} className="rounded-2xl border border-dashed border-line bg-card p-6">
            <p className="text-sm">No launches yet. Create one, or load the fictional sample.</p>
            <button className={`${buttonClass("ghost")} mt-3`}>Load sample client</button>
          </form>
        ) : (
          <p className="rounded-2xl border border-dashed border-line bg-card p-6 text-sm text-muted">No launches yet.</p>
        )
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            {FILTERS.map((item) => {
              const selected = item.id === filter;
              const href = sessionPath(item.id === "all" ? "/admin" : `/admin?filter=${item.id}`, session?.token);
              return (
                <Link key={item.id} href={href} prefetch={false} className={cx("rounded-2xl border bg-white p-4", selected ? "border-accent bg-accentSoft" : "border-line hover:border-blue")}>
                  <p className="font-serif text-4xl tracking-tight">{counts[item.id]}</p>
                  <p className="mt-1 text-sm font-medium">{item.label}</p>
                  <p className="mt-1 text-xs leading-5 text-muted">{item.hint}</p>
                </Link>
              );
            })}
          </div>

          <section>
            <div className="mb-3 flex items-baseline justify-between gap-3">
              <h2 className="text-sm font-medium">{filter === "all" ? "Every company" : FILTERS.find((item) => item.id === filter)?.label}</h2>
              <p className="text-xs text-muted">{rows.length} shown. Open a company to send their link or move the work.</p>
            </div>
            <div className="overflow-hidden rounded-2xl border border-line bg-white">
              <div className="hidden grid-cols-[1.2fr_1.1fr_1.6fr_0.8fr_0.6fr_0.6fr] gap-3 border-b border-line px-4 py-2 text-[11px] uppercase tracking-[0.14em] text-muted md:grid">
                <span>Client</span>
                <span>Where it stands</span>
                <span>Next step</span>
                <span>Owner</span>
                <span>Due</span>
                <span>Launch</span>
              </div>
              {rows.length === 0 ? <p className="px-4 py-6 text-sm text-muted">Nothing is in this group.</p> : null}
              {rows.map((row) => {
                const overdue = Boolean(row.next && row.next.dueDate < today);
                return (
                  <Link key={row.client.id} href={sessionPath(`/admin/clients/${row.client.id}`, session?.token)} prefetch={false} data-testid={`dashboard-${row.client.companyName}`} className="grid gap-2 border-t border-line px-4 py-3 first:border-t-0 hover:bg-blueSoft/40 md:grid-cols-[1.2fr_1.1fr_1.6fr_0.8fr_0.6fr_0.6fr] md:items-center md:gap-3">
                    <p className="font-medium">{row.client.companyName}</p>
                    <div>
                      <Pill tone={row.stage.id === "ready_for_review" ? "accent" : "neutral"}>{row.stage.label}</Pill>
                      <p className="mt-1 text-xs text-muted">{STAGE_READ[row.stage.id]}</p>
                    </div>
                    <p className="text-sm">{row.next?.title ?? "No open step"}</p>
                    <p className="text-sm">{row.next?.ownerName ?? "—"}</p>
                    <p className={`text-sm ${overdue ? "font-medium text-bad" : ""}`}>{row.next ? formatShortDate(row.next.dueDate) : "—"}{overdue ? " late" : ""}</p>
                    <p className="text-sm text-muted">{formatShortDate(row.launch)}</p>
                  </Link>
                );
              })}
            </div>
          </section>
        </>
      )}
    </div>
  );
}

