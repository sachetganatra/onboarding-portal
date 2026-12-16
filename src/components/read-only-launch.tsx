import { formatLongDate } from "@/lib/dates";
import {
  ctaLabel,
  launchSummary,
  sourceClassLabel,
  type IntakeDocument,
  type TechnicalDocument,
} from "@/lib/domain";
import { correctionAction, conflictAction } from "@/app/admin/actions";
import { addBusinessDays, todayIso } from "@/lib/dates";
import { fieldClass, buttonClass, Chevron } from "./ui";

export const ANSWER_PARTS = [
  { id: "overview", label: "Overview" },
  { id: "people", label: "People" },
  { id: "product", label: "Product" },
  { id: "rules", label: "Rules" },
  { id: "technical", label: "Technical" },
] as const;

export type AnswerPart = (typeof ANSWER_PARTS)[number]["id"];

export function ReadOnlyLaunch({
  intake,
  technical,
  assetBase,
  clientId,
  mainContact,
  allowCorrections = false,
  part,
}: {
  intake: IntakeDocument;
  technical: TechnicalDocument;
  assetBase?: string;
  clientId?: string;
  mainContact?: string;
  allowCorrections?: boolean;
  part?: AnswerPart;
}) {
  const due = addBusinessDays(todayIso(), 1);
  const onPart = (id: AnswerPart) => !part || part === id;
  const Frame = part ? OpenBlock : Section;
  const salesCallLinks = (intake.knowledge.salesCallLinks?.value ?? "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  return (
    <div className="space-y-6">
      {onPart("overview") ? <Frame title="At a glance">
        <div className="grid gap-3 lg:grid-cols-2">
          <FactCard title="Welcome" job="How the tour behaves" rows={[["Acknowledged", intake.welcome.acknowledged.value ? "Yes" : "Not yet"]]}>
            {allowCorrections && clientId ? <Correction clientId={clientId} fieldKey="welcome.acknowledged" label="Tour acknowledgment" owner={mainContact ?? ""} due={due} /> : null}
          </FactCard>
          <FactCard title="Setup" job="What they chose" rows={launchSummary(intake, technical).map((row) => [row.label, row.value])} />
        </div>
      </Frame> : null}
      {onPart("people") ? <Frame title="Contacts">
        <div className="grid gap-3 lg:grid-cols-3">
          <Person label="Main contact" value={intake.contacts.main.value} job="Fills in the form" />
          <Person label="Technical contact" value={intake.contacts.technicalSameAsMain ? intake.contacts.main.value : intake.contacts.technical.value} job="Sandbox, booking, and install" note={intake.contacts.technicalSameAsMain ? "Same person as the main contact" : undefined} />
          <Person label="Approver" value={intake.contacts.approverSameAsMain ? intake.contacts.main.value : intake.contacts.approver.value} job="Agrees the scope and the launch" note={intake.contacts.approverSameAsMain ? "Same person as the main contact" : undefined} />
        </div>
      </Frame> : null}
      {onPart("product") ? <Frame title="Product flows">
        {intake.useCases.experiences.length === 0 ? <p className="text-sm text-muted">No product flows yet.</p> : null}
        <div className="grid gap-3 lg:grid-cols-2">
          {[...intake.useCases.experiences].sort((a, b) => a.rank - b.rank).map((item) => (
            <FactCard
              key={item.id}
              title={item.title.value?.trim() || "Untitled"}
              job={`Flow ${item.rank}`}
              rows={[
                ["Type", item.type.value === "walkthrough" ? "Product walkthrough" : "Question and answer"],
                ["Visitor gets", item.outcome.value?.trim() || "Not written"],
              ]}
            />
          ))}
        </div>
      </Frame> : null}
      {onPart("product") ? <Frame title="Recordings">
        {intake.recordings.items.length === 0 ? <p className="text-sm text-muted">No walkthrough, so no recording is needed.</p> : (
          <div className="grid gap-3 lg:grid-cols-2">
            {intake.recordings.items.map((item) => (
              <FactCard
                key={item.experienceId}
                title={intake.useCases.experiences.find((entry) => entry.id === item.experienceId)?.title.value?.trim() || "Walkthrough"}
                job="Recording"
                rows={[
                  ["File or link", item.link.value || item.uploadName.value || "Not added"],
                  ["Screens", item.screens.value || "—"],
                  ["Clicks", item.clickPath.value || "—"],
                  ["At the end", `${ctaLabel(item.cta.value)}${item.cta.value === "another_demo" ? ` → ${item.ctaTargetExperienceId.value || "not chosen"}` : ""}`],
                ]}
              >
                {assetBase && item.assetKey ? <video className="mt-3 w-full rounded-lg" controls src={`${assetBase}/${item.assetKey}`} /> : null}
              </FactCard>
            ))}
          </div>
        )}
      </Frame> : null}
      {onPart("rules") ? <Frame title="Restrictions">
        <FactCard
          title="What the agent must not do"
          job={intake.restrictions.scope.value === "walkthrough" ? "One walkthrough" : "The whole agent"}
          rows={[
            ["Screens", show(intake.restrictions.screens)],
            ["Actions", show(intake.restrictions.actions)],
            ["Data", show(intake.restrictions.data)],
            ["Topics", show(intake.restrictions.topics)],
          ]}
        >
          {allowCorrections && clientId ? <Correction clientId={clientId} fieldKey="restrictions.screens" label="Screens to avoid" owner={mainContact ?? ""} due={due} /> : null}
        </FactCard>
      </Frame> : null}
      {onPart("product") ? <Frame title="Agent">
        <FactCard
          title="How the agent shows up"
          rows={[
            ["Channels", (intake.agent.channels.value ?? []).join(", ") || "Not chosen"],
            ["Avatar", intake.agent.avatarSampleId.value || "Not chosen"],
            ["Voice", intake.agent.voiceSampleId.value || "Not chosen"],
            ["Welcome", intake.agent.welcomeCopy.value?.trim() || "Not written"],
            ["Conversation", intake.agent.conversationStyle.value === "open" ? "Open-ended" : "Guided"],
            ["Entry", intake.agent.entry.value === "gated" ? `Asks first (${intake.agent.entryTrigger.value || "trigger missing"})` : "Opens straight away"],
          ]}
        />
      </Frame> : null}
      {onPart("rules") ? <Frame title="Leads and meetings">
        <div className="grid gap-3 lg:grid-cols-2">
          <FactCard
            title="Leads"
            job={intake.leads.collectLeads.value ? "Turned on" : "Turned off"}
            rows={intake.leads.collectLeads.value ? [
              ["Required", (intake.leads.requiredFields.value ?? []).join(", ") || "—"],
              ["When it appears", intake.leads.formTiming.value || "Not set"],
            ] : [["Status", "They do not want a lead form"]]}
          />
          <FactCard
            title="Booking"
            job={intake.leads.offerBooking.value ? "Turned on" : "Turned off"}
            rows={intake.leads.offerBooking.value ? [
              ["When it is offered", (intake.leads.bookingTriggers.value ?? []).join(", ") || "Not set"],
            ] : [["Status", "They do not want booking"]]}
          />
        </div>
      </Frame> : null}
      {onPart("rules") ? <Frame title="Knowledge">
        {salesCallLinks.length > 0 ? (
          <FactCard
            title="Sales call recordings"
            job="Links used to train the agent on product language"
            rows={salesCallLinks.map((link, index) => [`Link ${index + 1}`, link] as [string, string])}
          />
        ) : null}
        <div className="grid gap-3 lg:grid-cols-2">
        {intake.knowledge.sources.map((source) => (
          <FactCard
            key={source.id}
            title={source.label.value?.trim() || "Untitled source"}
            job={sourceClassLabel(source.classification.value)}
            rows={[
              [source.kind === "upload" ? "File" : "Link", (source.kind === "upload" ? source.uploadName : source.url.value) || "—"],
              ["Agent may say", source.excerpt.value?.trim() || "—"],
              ...(source.conflict ? [["Conflict", source.conflict.message] as [string, string]] : []),
            ]}
          >
            {allowCorrections && clientId ? (
              <details className="mt-2">
                <summary className="cursor-pointer text-accent">Flag a conflict</summary>
                <form action={conflictAction} className="mt-2 grid gap-2">
                  <input type="hidden" name="clientId" value={clientId} />
                  <input type="hidden" name="sourceId" value={source.id} />
                  <input type="hidden" name="ownerName" value={mainContact ?? ""} />
                  <input type="hidden" name="dueDate" value={due} />
                  <select name="againstSourceId" className={fieldClass}>
                    <option value="">Against which source?</option>
                    {intake.knowledge.sources.filter((item) => item.id !== source.id).map((item) => <option key={item.id} value={item.id}>{item.label.value}</option>)}
                  </select>
                  <textarea name="message" required className={fieldClass} placeholder="What should the client resolve?" />
                  <button className={buttonClass("ghost")}>Create conflict task</button>
                </form>
              </details>
            ) : null}
          </FactCard>
        ))}
        </div>
      </Frame> : null}
      {onPart("rules") ? <Frame title="First 30 days">
        <FactCard
          title="What they want in the first month"
          job={intake.first30.establishBaseline.value ? "They want a baseline before a target" : "They set a target"}
          rows={[
            ["Outcome", intake.first30.establishBaseline.value ? "Establish a baseline" : intake.first30.primaryOutcome.value?.trim() || "Not written"],
            ["Target", intake.first30.establishBaseline.value ? "—" : intake.first30.target.value?.trim() || "Not written"],
            ["Metric", intake.first30.metric.value?.replaceAll("_", " ") || "Not chosen"],
            ["Traffic now", intake.first30.existingTraffic.value?.trim() || "—"],
            ["Conversion now", intake.first30.existingConversion.value?.trim() || "—"],
          ]}
        />
      </Frame> : null}
      {onPart("technical") ? <Frame title="Technical handoff">
        <div className="grid gap-3 lg:grid-cols-2">
          <FactCard title="Sandbox" job="Where we open the product" rows={[
            ["Address", technical.productAccess.sandboxUrl.value || "Not provided"],
            ["How to sign in", technical.productAccess.loginMethod.value || "Not provided"],
            ["Who grants access", technical.productAccess.accessOwner.value || "Not provided"],
            ["Real customer data", technical.productAccess.realCustomerData.value ? "Yes" : "No"],
            ["Safe path", technical.productAccess.visitorSafePath.status === "not_applicable" ? "Not applicable" : technical.productAccess.visitorSafePath.value || "Not provided"],
            ["Reset", technical.productAccess.resetSchedule.value || "—"],
            ["Restore a recording", technical.productAccess.restoreStartingState.value || "—"],
          ]} />
          <FactCard title="Meetings" job="The calendar a visitor can open" rows={[
            ["Calendar", technical.booking.calendarLink.status === "not_applicable" ? "Not applicable" : technical.booking.calendarLink.value || "Not provided"],
          ]} />
          <FactCard title="Leads and alerts" job="Where a lead goes" rows={[
            ["CRM", technical.crm.destination.status === "not_applicable" ? "No CRM" : technical.crm.destination.value || "Not provided"],
            ["Field mapping", technical.crm.fieldMapping.status === "not_applicable" ? "Not applicable" : technical.crm.fieldMapping.value || "—"],
            ["Alerts", technical.crm.alertChannel.status === "not_applicable" ? "No alerts" : technical.crm.alertChannel.value || "Not provided"],
            ["Owner", technical.crm.connectionOwner.value || "—"],
          ]} />
          <FactCard title="Website" job="Where the agent is installed" rows={[
            ["Pages", technical.installation.pageRules.value || "—"],
            ["Staging", technical.installation.stagingUrl.value || "—"],
            ["How it is installed", technical.installation.method.value ? technical.installation.method.value.toUpperCase() : "Not chosen"],
            ["Installer", technical.installation.installer.value || "Not named"],
          ]} />
        </div>
      </Frame> : null}
    </div>
  );
}

function OpenBlock({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2 text-sm leading-6">
      <h2 className="font-serif text-2xl">{title}</h2>
      {children}
    </section>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <details className="rounded-2xl border border-line bg-card text-sm leading-6">
      <summary className="flex cursor-pointer items-center gap-3 px-4 py-3 sm:px-5">
        <Chevron />
        <h2 className="font-serif text-2xl">{title}</h2>
      </summary>
      <div className="space-y-2 border-t border-line px-4 py-4 sm:px-5">{children}</div>
    </details>
  );
}

function Person({ label, value, job, note }: { label: string; value: { name: string; email: string; role: string } | null; job: string; note?: string }) {
  return (
    <FactCard
      title={label}
      job={job}
      note={note}
      rows={[
        ["Name", value?.name?.trim() || "Not named"],
        ["Email", value?.email?.trim() || "—"],
        ["Role", value?.role?.trim() || "—"],
      ]}
    />
  );
}

function FactCard({ title, job, note, rows, children }: { title: string; job?: string; note?: string; rows: Array<[string, string]>; children?: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-line bg-paper p-4">
      <p className="text-sm font-medium">{title}</p>
      {job ? <p className="mt-1 text-xs text-muted">{job}</p> : null}
      {note ? <p className="mt-1 text-xs text-blue">{note}</p> : null}
      <dl className="mt-4 space-y-2">
        {rows.map(([name, text]) => (
          <div key={name} className="grid grid-cols-[7.5rem_minmax(0,1fr)] gap-2 text-sm">
            <dt className="text-muted">{name}</dt>
            <dd className="min-w-0 break-words">{text}</dd>
          </div>
        ))}
      </dl>
      {children}
    </div>
  );
}

function show(field: { status: string; value: string | null; pendingOwner: string | null; pendingDue: string | null }) {
  if (field.status === "not_applicable") return "Not applicable";
  if (field.status === "pending") return `Pending · ${field.pendingOwner || "no owner"} · ${field.pendingDue ? formatLongDate(field.pendingDue) : "no date"}`;
  return field.value || "—";
}

function Correction({ clientId, fieldKey, label, owner, due }: { clientId: string; fieldKey: string; label: string; owner: string; due: string }) {
  return (
    <details className="mt-2" data-testid={`correct-${fieldKey}`}>
      <summary className="cursor-pointer text-sm text-accent">Request correction</summary>
      <form action={correctionAction} className="mt-2 grid gap-2">
        <input type="hidden" name="clientId" value={clientId} />
        <input type="hidden" name="fieldKey" value={fieldKey} />
        <input type="hidden" name="fieldLabel" value={label} />
        <textarea name="message" required className={fieldClass} placeholder="What needs to change?" />
        <div className="grid gap-2 sm:grid-cols-2">
          <input name="ownerName" defaultValue={owner} aria-label="Correction owner" className={fieldClass} />
          <input type="date" name="dueDate" defaultValue={due} aria-label="Correction due date" className={fieldClass} />
        </div>
        <button className={buttonClass("ghost")}>Create correction task</button>
      </form>
    </details>
  );
}
