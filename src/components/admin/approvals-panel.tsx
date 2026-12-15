import { formatTimestamp } from "@/lib/dates";
import { applicableReleaseChecks, applicableReviewerChecks, canApproveScope, releaseBlockers, type IntakeDocument, type Issue } from "@/lib/domain";
import { readIntake, snapshotOf, type FullClient } from "@/lib/client-service";
import { approveScopeAction, buildAction, checkAction, liveAction, readyAction } from "@/app/admin/actions";
import { buttonClass, fieldClass, Chevron, Notice, StatusPill } from "../ui";
import { currentSession, sessionPath } from "@/lib/session-path";
import { ShotField } from "./shot-field";

const CHECK_DO: Record<string, string> = {
  recording_playback: "Play the recording from start to finish.",
  reproducible_clicks: "Do the clicks yourself and reach the same screen.",
  sandbox_access: "Sign in to the sandbox the way they described. A link alone is not enough.",
  restricted_content: "Confirm the agent will not show the screens, actions, data, or topics they banned.",
  installation: "Confirm it is on the pages they named.",
  demo: "Open a walkthrough on staging the way a visitor would.",
  booking: "Open the calendar link and confirm a visitor can book.",
  lead_delivery: "Send a test lead and confirm it arrives.",
};

const QC_PHASES = [
  { title: "Before we build", hint: "Pass these before you record the agreement.", keys: ["recording_playback", "reproducible_clicks", "sandbox_access", "restricted_content"] },
  { title: "Before it goes on the website", hint: "Pass these before you say the agent can go on their site.", keys: ["installation", "demo", "booking", "lead_delivery"] },
] as const;

const QC_TITLE: Record<string, string> = {
  recording_playback: "The recording plays to the end",
  reproducible_clicks: "The clicks reach the same screen",
  sandbox_access: "We can sign in to the sandbox",
  restricted_content: "Banned screens and topics stay out",
  installation: "The agent is on the pages they named",
  demo: "A visitor can finish a walkthrough on staging",
  booking: "A visitor can book a meeting",
  lead_delivery: "A test lead arrives",
};

export async function ApprovalsPanel({ client, canEdit = true }: { client: FullClient; canEdit?: boolean }) {
  const session = await currentSession();
  const intake = readIntake(client);
  const snapshot = snapshotOf(client);
  const decision = canApproveScope(snapshot);
  const release = releaseBlockers(snapshot);
  const reviewer = new Set(applicableReviewerChecks(snapshot));
  const releaseKeys = new Set(applicableReleaseChecks(snapshot));
  const gaps = gapGroups(decision.blockers, intake);
  const agreed = Boolean(client.scopeApprovedAt && !client.scopeStale);
  const approver = client.approverName.trim();

  return (
    <div className="space-y-5">
      <details className="overflow-hidden rounded-2xl border border-line bg-white shadow-card" data-testid="scope-status">
        <summary className="flex cursor-pointer items-center gap-4 px-5 py-4">
          <DecisionMark n="1" />
          <span className="min-w-0 flex-1">
            <span className="block text-base font-medium">Agree what we will build</span>
            <span className="mt-0.5 block text-sm text-muted">The client accepts their answers as the job. This does not start the build.</span>
          </span>
          <Chevron />
        </summary>
        <div className="space-y-3 border-t border-line px-4 py-4 sm:px-5">
          {agreed ? <p className="text-sm">Agreed by {client.scopeApprovedBy} on {formatTimestamp(client.scopeApprovedAt)}.</p> : null}
          {client.scopeStale ? <Notice tone="warn">They changed an answer after this was agreed. Agree again before anyone builds.</Notice> : null}
          {decision.ok ? <Notice tone="good">Nothing is missing. You can record the agreement.</Notice> : (
            <div className="space-y-3">
              <p className="text-sm font-medium">You cannot agree yet.</p>
              {gaps.groups.map((group) => (
                <div key={group.title}>
                  <p className="text-sm font-medium">{group.title}</p>
                  <p className="mt-1 text-sm leading-6">{group.text}</p>
                </div>
              ))}
              {gaps.qc.length > 0 ? <p className="text-sm leading-6">Quality check below is not finished: {gaps.qc.join(", ")}.</p> : null}
              <p className="text-sm text-muted">They fill the blanks on the form. If a whole feature is not part of this launch, mark that task Not needed on Work the list.</p>
            </div>
          )}
          {canEdit ? (
            <form action={approveScopeAction} className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <input type="hidden" name="clientId" value={client.id} />
              <input type="hidden" name="approver" value={approver} />
              <div>
                <p className="text-sm font-medium">Approver</p>
                <p className="mt-1 text-sm" data-testid="scope-approver">{approver || "Not named yet. They add this person on the form."}</p>
                <p className="mt-1 text-xs text-muted">This name comes from the form. It is not edited here.</p>
              </div>
              <button data-testid="approve-scope" className={buttonClass()}>Record the agreement</button>
            </form>
          ) : (
            <div>
              <p className="text-sm font-medium">Approver</p>
              <p className="mt-1 text-sm" data-testid="scope-approver">{approver || "Not named yet."}</p>
              <p className="mt-1 text-xs text-muted">View access cannot record agreement.</p>
            </div>
          )}
        </div>
      </details>

      <details className="overflow-hidden rounded-2xl border border-line bg-white shadow-card">
        <summary className="flex cursor-pointer items-center gap-4 px-5 py-4">
          <DecisionMark n="2" />
          <span className="min-w-0 flex-1">
            <span className="block text-base font-medium">Quality check</span>
            <span className="mt-0.5 block text-sm text-muted">Pass or fail each line. A screenshot is the evidence. A pasted link is not.</span>
          </span>
          <Chevron />
        </summary>
        <div className="space-y-8 border-t border-line bg-paper px-4 py-5 sm:px-5">
          {QC_PHASES.map((phase) => {
            const rows = phase.keys
              .map((key) => client.checks.find((check) => check.key === key))
              .filter((check): check is (typeof client.checks)[number] => Boolean(check && applies(check.key, reviewer, releaseKeys)));
            if (rows.length === 0) return null;
            return (
              <div key={phase.title}>
                <p className="text-xs font-medium uppercase tracking-[0.16em] text-accent">{phase.title}</p>
                <p className="mt-1 text-sm text-muted">{phase.hint}</p>
                <div className="mt-3 space-y-3">
                  {rows.map((check, index) => {
                    const shot = check.note.startsWith("qc-") ? sessionPath(`/api/admin/asset/${client.id}/${check.note}`, session) : "";
                    const edge = check.status === "passed" ? "border-l-good" : check.status === "failed" ? "border-l-bad" : "border-l-line";
                    return (
                      <div key={check.id} className={`rounded-2xl border border-line border-l-4 bg-white p-4 shadow-card ${edge}`}>
                        <div className="flex items-start gap-3">
                          <span className="font-serif text-lg leading-none text-muted">{String(index + 1).padStart(2, "0")}</span>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <h4 className="font-medium">{QC_TITLE[check.key] ?? check.label}</h4>
                              <StatusPill status={check.status} />
                            </div>
                            <p className="mt-1 text-sm text-muted">{CHECK_DO[check.key] ?? check.help}</p>
                          </div>
                        </div>
                        {shot ? <img src={shot} alt="" className="mt-4 h-36 w-full rounded-xl border border-line object-cover" /> : null}
                        {canEdit ? (
                          <form action={checkAction} className="mt-4 flex flex-wrap items-center gap-3">
                            <input type="hidden" name="clientId" value={client.id} />
                            <input type="hidden" name="key" value={check.key} />
                            <input type="hidden" name="keptShot" value={shot ? check.note : ""} />
                            <select name="status" data-testid={`check-${check.key}`} defaultValue={check.status} aria-label={check.label} className={`${fieldClass} w-44`}>
                              <option value="unverified">Not checked yet</option>
                              <option value="passed">Pass</option>
                              <option value="failed">Fail</option>
                              <option value="not_applicable">Not in this launch</option>
                            </select>
                            <ShotField />
                            <button className={buttonClass("ghost")}>Save check</button>
                          </form>
                        ) : null}
                        {check.checkedAt ? <p className="mt-3 text-xs text-muted">Saved {formatTimestamp(check.checkedAt)}</p> : null}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
          <Skipped checks={client.checks.filter((check) => !applies(check.key, reviewer, releaseKeys)).map((check) => QC_TITLE[check.key] ?? check.label)} />
        </div>
      </details>

      <details className="overflow-hidden rounded-2xl border border-line bg-white shadow-card">
        <summary className="flex cursor-pointer items-center gap-4 px-5 py-4">
          <DecisionMark n="3" />
          <span className="min-w-0 flex-1">
            <span className="block text-base font-medium">Where this launch is</span>
            <span className="mt-0.5 block text-sm text-muted">Start building, then the website, then live. Each one is recorded on its own.</span>
          </span>
          <Chevron />
        </summary>
        <ol className="space-y-4 border-t border-line px-4 py-4 sm:px-5">
          <li className="rounded-xl border border-line p-4">
            <p className="font-medium">We may start building</p>
            <p className="mt-1 text-sm text-muted">Only after step 1 is agreed. This lets the team build. The agent is not on the website yet.</p>
            <p className="mt-2 text-sm">{client.approvedForBuildAt ? `Recorded ${formatTimestamp(client.approvedForBuildAt)}.` : "Not yet."}</p>
            {canEdit ? <form action={buildAction} className="mt-3"><input type="hidden" name="clientId" value={client.id} /><button data-testid="mark-build" className={buttonClass("ghost")}>We may start building</button></form> : null}
          </li>
          <li className="rounded-xl border border-line p-4">
            <p className="font-medium">It can go on their website</p>
            <p className="mt-1 text-sm text-muted">Only after the install is checked, and after booking or leads if they asked for those.</p>
            <p className="mt-2 text-sm">{client.readyToLaunchAt ? `Recorded ${formatTimestamp(client.readyToLaunchAt)}.` : "Not yet."}</p>
            {release.length > 0 ? (
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
                {release.map((issue) => <li key={issue.code}>{issue.message}</li>)}
              </ul>
            ) : <p className="mt-2 text-sm text-good">The checks for this step are done.</p>}
            {canEdit ? <form action={readyAction} className="mt-3"><input type="hidden" name="clientId" value={client.id} /><button data-testid="ready-launch" className={buttonClass("ghost")}>It can go on their website</button></form> : null}
          </li>
          <li className="rounded-xl border border-line p-4">
            <p className="font-medium">It is live</p>
            <p className="mt-1 text-sm text-muted">Visitors on their website can use the agent.</p>
            <p className="mt-2 text-sm">{client.liveAt ? `Recorded ${formatTimestamp(client.liveAt)}.` : "Not yet."}</p>
            {canEdit ? <form action={liveAction} className="mt-3"><input type="hidden" name="clientId" value={client.id} /><button className={buttonClass()}>It is live</button></form> : null}
          </li>
        </ol>
      </details>
    </div>
  );
}

function DecisionMark({ n }: { n: string }) {
  return <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accentSoft font-serif text-base text-accent">{n}</span>;
}

function Skipped({ checks }: { checks: string[] }) {
  if (checks.length === 0) return null;
  return <p className="text-sm text-muted">Not part of this launch: {checks.join(", ")}.</p>;
}

function applies(key: string, reviewer: Set<string>, releaseKeys: Set<string>) {
  return reviewer.has(key) || releaseKeys.has(key);
}

const TECH: Record<string, string> = {
  "technical.sandboxUrl": "the sandbox address",
  "technical.loginMethod": "how we sign in",
  "technical.accessOwner": "who grants access",
  "technical.reset": "when the sandbox resets",
  "technical.restore": "how to put a recording back to the start",
  "technical.visitorSafePath": "a path with no real customer data",
  "technical.calendar": "the calendar link",
  "technical.crm": "where leads go",
  "technical.mapping": "how lead fields map",
  "technical.alerts": "where alerts go",
  "technical.connectionOwner": "who owns that connection",
  "technical.staging": "the staging address",
};

const FLOW_BIT: Record<string, string> = {
  title: "a name",
  outcome: "what the visitor should get",
  type: "question or walkthrough",
  link: "a recording",
  screens: "the screens a visitor sees",
  clickPath: "the clicks in order",
  cta: "what happens at the end",
  resource: "a real link at the end",
};

function gapGroups(issues: Issue[], intake: IntakeDocument): { groups: Array<{ title: string; text: string }>; qc: string[] } {
  const flows = new Map<string, string[]>();
  const avoid: string[] = [];
  const technical: string[] = [];
  const other: string[] = [];
  const qc: string[] = [];
  const add = (list: string[], item: string) => { if (!list.includes(item)) list.push(item); };
  const addFlow = (id: string, bit: string) => {
    const name = experienceName(intake, id);
    const bits = flows.get(name) ?? [];
    if (!bits.includes(bit)) bits.push(bit);
    flows.set(name, bits);
  };
  for (const issue of issues) {
    const key = issue.fieldKey ?? "";
    if (issue.code.startsWith("check_") || issue.message.startsWith("Verify ")) {
      add(qc, QC_TITLE[issue.code.replace(/^check_/, "")] ?? issue.message.replace(/^Verify /, "").replace(/\..*$/, ""));
      continue;
    }
    const flow = key.match(/^useCases\.([^.]+)\.(title|outcome|type)$/);
    if (flow) { addFlow(flow[1], FLOW_BIT[flow[2]] ?? flow[2]); continue; }
    const recording = key.match(/^recordings\.([^.]+)\.(link|screens|clickPath|cta|resource)$/);
    if (recording) { addFlow(recording[1], FLOW_BIT[recording[2]] ?? recording[2]); continue; }
    const avoidBit: Record<string, string> = { "restrictions.screens": "screens", "restrictions.actions": "actions", "restrictions.data": "customer data", "restrictions.topics": "topics" };
    if (avoidBit[key]) { add(avoid, avoidBit[key]); continue; }
    if (TECH[key] && (issue.code === "required" || issue.code === "pending_incomplete" || issue.code === "pending_required")) { add(technical, TECH[key]); continue; }
    add(other, plainOther(issue));
  }
  const groups: Array<{ title: string; text: string }> = [];
  if (flows.size > 0) groups.push({ title: "Product flows", text: `${[...flows.entries()].map(([name, bits]) => `${name} still needs ${bits.join(", ")}`).join(". ")}.` });
  if (avoid.length > 0) groups.push({ title: "What the agent must not do", text: `Still blank: ${avoid.join(", ")}.` });
  if (technical.length > 0) groups.push({ title: "Technical setup", text: `Still blank: ${technical.join(", ")}.` });
  if (other.length > 0) groups.push({ title: "Also", text: other.join(" ") });
  return { groups, qc };
}

function experienceName(intake: IntakeDocument, id: string) {
  return intake.useCases.experiences.find((item) => item.id === id)?.title.value?.trim() || "A product flow";
}

function plainOther(issue: Issue): string {
  const key = issue.fieldKey ?? "";
  if (issue.message.includes("not applicable only when")) return "Booking is on, so the calendar link has to be a real address. It cannot be skipped.";
  if (issue.message.startsWith("Booking needs")) return "Say when the agent should offer a meeting.";
  if (issue.message.includes("visitor-answer source")) return "A question flow has no approved source, and no wording the agent may say.";
  if (issue.code === "open_correction") return "A correction is still open on Work the list.";
  if (issue.message.includes("visitor-safe path")) return "Real customer data is in the sandbox. Pass the sandbox check only after you have used a safe path.";
  if (key.startsWith("knowledge.") && key.endsWith(".classification")) return "A knowledge source has no type.";
  if (key.startsWith("knowledge.") && key.endsWith(".excerpt")) return "A source visitors can hear is missing the words the agent may say.";
  if (issue.message.includes("http")) return issue.message.replace("an http(s) URL", "a normal web address").replace("one visitor-accessible http(s) URL", "a normal web address a visitor can open");
  return issue.message.replace(", or mark it pending with an owner and a date.", ".");
}
