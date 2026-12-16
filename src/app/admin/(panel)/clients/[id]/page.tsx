import Link from "next/link";
import { notFound } from "next/navigation";
import { getClient, readIntake, readTechnical, reconcileClientProgress, toDraft } from "@/lib/client-service";
import { formatShortDate, formatTimestamp } from "@/lib/dates";
import { AVATAR_SAMPLES, VOICE_SAMPLES, bookingOn, nextOpenTask, walkthroughs } from "@/lib/domain";
import { launchLinks, requestOrigin } from "@/lib/links";
import { ApprovalsPanel } from "@/components/admin/approvals-panel";
import { TaskBoard } from "@/components/admin/task-board";
import { CopyField } from "@/components/copy-field";
import { ANSWER_PARTS, ReadOnlyLaunch, type AnswerPart } from "@/components/read-only-launch";
import { Notice } from "@/components/ui";
import { canEditLaunches } from "@/lib/admin-users";
import { currentAdminSession, sessionPath } from "@/lib/session-path";
import { cx } from "@/lib/cx";

export const dynamic = "force-dynamic";

const OURS = [
  { id: "overview", title: "Send the form", line: "Link and people" },
  { id: "tasks", title: "Work the list", line: "Who, and by when" },
  { id: "approvals", title: "Approve and launch", line: "Check, then go live" },
] as const;

const THEIRS = [
  { id: "intake", title: "Their answers", line: "Opens their form" },
] as const;

const PARTS = [...OURS, ...THEIRS];

const CLIENT_SECTIONS = [
  "Your launch",
  "Goals and traffic",
  "Agent",
  "Product flows",
  "Walkthroughs",
  "Restrictions",
  "Leads",
  "Knowledge",
  "Technical setup",
  "Review",
];

export default async function ClientAdminPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string; part?: string; view?: string; notice?: string; created?: string }>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const sessionUser = await currentAdminSession();
  const session = sessionUser?.token ?? "";
  const canEdit = sessionUser ? canEditLaunches(sessionUser) : false;
  const client = (await reconcileClientProgress(id)) ?? (await getClient(id));
  if (!client) notFound();
  const tasks = client.tasks.map(toDraft);
  const next = nextOpenTask(tasks);
  const origin = await requestOrigin();
  const links = launchLinks(origin, client);
  const launch = tasks.find((task) => task.key === "go_live")?.dueDate ?? client.provisionalGoLive;
  const intake = readIntake(client);
  const technical = readTechnical(client);
  const flows = [...intake.useCases.experiences]
    .filter((item) => item.type.value !== "walkthrough" && item.title.value?.trim())
    .sort((a, b) => a.rank - b.rank);
  const walks = walkthroughs(intake);
  const avatar = AVATAR_SAMPLES.find((item) => item.id === intake.agent.avatarSampleId.value);
  const voice = VOICE_SAMPLES.find((item) => item.id === intake.agent.voiceSampleId.value);
  const outcome = intake.first30.establishBaseline.value === true ? "They want a baseline before a target." : intake.first30.primaryOutcome.value?.trim() || "";
  const requested = query.tab ?? "";
  const tab = PARTS.some((item) => item.id === requested) ? requested : defaultPart(client.submittedAt, next?.key);
  const answerPart: AnswerPart = ANSWER_PARTS.some((item) => item.id === query.part) ? (query.part as AnswerPart) : "overview";
  const sendView = query.view === "people" || query.view === "sections" ? query.view : "link";

  return (
    <div className="space-y-6">
      <div>
        <Link href={sessionPath("/admin", session)} prefetch={false} className="text-sm text-blue">All launches</Link>
        <h1 className="mt-3 font-serif text-4xl tracking-tight">{client.companyName}</h1>
        <a href={client.website} className="mt-1 block truncate text-sm text-muted">{client.website}</a>
        <p className="mt-3 text-sm text-ink">
          {client.submittedAt
            ? `${client.mainContactName} submitted ${formatTimestamp(client.submittedAt)}.${next ? ` Next: ${next.title}.` : ""}`
            : `${client.mainContactName} has not submitted. Launch ${formatShortDate(launch)}.`}
        </p>
      </div>
      {query.created ? <Notice tone="good">Client saved. The dates on Work the list are proposed from the intake start and the launch date. Start on Send the form.</Notice> : null}
      {query.notice ? <Notice>{query.notice}</Notice> : null}
      <div className="space-y-5">
        <TabGroup label="We fill this" tone="ours" parts={OURS} active={tab} clientId={client.id} session={session} />
        <TabGroup label="From the client" tone="theirs" parts={THEIRS} active={tab} clientId={client.id} session={session} note={client.submittedAt ? `Submitted ${formatTimestamp(client.submittedAt)}` : "Nothing here until they submit"} external={{ intake: `${links.client}?readonly=1` }} />
      </div>
      <div className="rounded-2xl border border-line bg-white p-4 sm:p-6">
        {tab === "overview" ? <SendPart client={client} link={links.client} preview={links.preview} technical={links.technical} launch={launch} view={sendView} session={session} /> : null}
        {tab === "intake" ? (
          client.submittedAt ? (
            <div className="space-y-5">
              <p className="text-sm leading-6">What they sent. Open a tab to read that part. Use “Request a correction” on an answer that is wrong.</p>
              <div className="flex gap-2 overflow-x-auto border-b border-line">
                {ANSWER_PARTS.map((item) => (
                  <Link key={item.id} href={sessionPath(`/admin/clients/${client.id}?tab=intake&part=${item.id}`, session)} prefetch={false} className={answerPart === item.id ? "-mb-px shrink-0 border-b-2 border-blue px-3 py-2 text-sm font-medium text-blue" : "shrink-0 px-3 py-2 text-sm text-muted"}>
                    {item.label}
                  </Link>
                ))}
              </div>
              {answerPart === "overview" ? <IntakeBrief intake={intake} flows={flows} walks={walks.length} outcome={outcome} avatar={avatar?.src} voice={voice?.name} /> : null}
              <ReadOnlyLaunch
                intake={intake}
                technical={technical}
                assetBase={`/api/admin/asset/${client.id}`}
                clientId={client.id}
                mainContact={client.mainContactName}
                allowCorrections={canEdit}
                part={answerPart}
              />
            </div>
          ) : (
            <p className="text-sm leading-6">Nothing here yet. They have not submitted the form. Use Send the form until they do.</p>
          )
        ) : null}
        {tab === "tasks" ? <TaskBoard client={client} canEdit={canEdit} /> : null}
        {tab === "approvals" ? (
          <div className="space-y-4">
            <ApprovalsPanel client={client} canEdit={canEdit} />
          </div>
        ) : null}
      </div>
    </div>
  );
}

function TabGroup({
  label,
  tone,
  parts,
  active,
  clientId,
  session,
  note,
  external,
}: {
  label: string;
  tone: "ours" | "theirs";
  parts: ReadonlyArray<{ id: string; title: string; line: string }>;
  active: string;
  clientId: string;
  session: string;
  note?: string;
  external?: Record<string, string>;
}) {
  return (
    <div>
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <p className={cx("text-xs font-medium uppercase tracking-[0.14em]", tone === "ours" ? "text-accent" : "text-blue")}>{label}</p>
        {note ? <p className="text-xs text-muted">{note}</p> : null}
      </div>
      <div className="grid gap-2 sm:grid-cols-3">
        {parts.map((part) => {
          const outside = external?.[part.id];
          const on = !outside && active === part.id;
          const selected = tone === "ours" ? "border-accent text-accent shadow-card" : "border-blue text-blue shadow-card";
          const className = cx(
            "rounded-xl border bg-white px-4 py-3 text-left transition hover:shadow-card",
            on ? selected : "border-line text-ink hover:border-ink/25",
          );
          const body = (
            <>
              <span className="block text-sm font-medium">{part.title}</span>
              <span className={cx("mt-0.5 block text-xs", on ? "opacity-80" : "text-muted")}>{part.line}</span>
            </>
          );
          if (outside) {
            return (
              <a key={part.id} href={outside} target="_blank" rel="noreferrer" className={className}>
                {body}
              </a>
            );
          }
          return (
            <Link
              key={part.id}
              href={sessionPath(`/admin/clients/${clientId}?tab=${part.id}`, session)}
              prefetch={false}
              className={className}
              aria-current={on ? "page" : undefined}
            >
              {body}
            </Link>
          );
        })}
      </div>
    </div>
  );
}

function defaultPart(submittedAt: Date | null, nextKey?: string) {
  if (!submittedAt) return "overview";
  if (!nextKey) return "approvals";
  if (nextKey === "scope" || nextKey === "launch_approval") return "approvals";
  if (["choices", "sources", "recordings", "technical"].includes(nextKey)) return "intake";
  return "tasks";
}

function named(name: string, email: string, empty: string) {
  const person = name.trim();
  if (!person) return empty;
  return email.trim() ? `${person} · ${email.trim()}` : person;
}

function SendPart({
  client,
  link,
  preview,
  technical,
  launch,
  view,
  session,
}: {
  client: NonNullable<Awaited<ReturnType<typeof getClient>>>;
  link: string;
  preview: string;
  technical: string;
  launch: string;
  view: "link" | "people" | "sections";
  session: string;
}) {
  const people = [
    ["Main contact", "Fills in the form.", named(client.mainContactName, client.mainContactEmail, "Missing. Go back and add a main contact.")],
    ["Technical contact", "Adds sandbox access, the booking link, and installation.", named(client.technicalContactName, client.technicalContactEmail, "Not named yet. The client can add them on the form.")],
    ["Approver", "Signs the scope and the launch. This can be the same person as the main contact.", named(client.approverName, client.approverEmail, "Not named yet. The client can add them on the form.")],
    ["Interact AI owner", "You, or the person running this launch inside Interact AI.", client.interactOwner],
  ];
  const views = [
    { id: "link", label: "Link" },
    { id: "people", label: "People" },
    { id: "sections", label: "What they see" },
  ] as const;
  return (
    <div className="space-y-5">
      <div className="flex gap-2 border-b border-line">
        {views.map((item) => (
          <Link key={item.id} href={sessionPath(`/admin/clients/${client.id}?tab=overview&view=${item.id}`, session)} prefetch={false} className={view === item.id ? "-mb-px border-b-2 border-accent px-3 py-2 text-sm font-medium" : "px-3 py-2 text-sm text-muted"}>
            {item.label}
          </Link>
        ))}
      </div>
      {view === "link" ? (
        <>
          <p className="text-sm leading-6">Email this to {client.mainContactName || "the main contact"}{client.mainContactEmail ? ` at ${client.mainContactEmail}` : ""}. One link. No admin sign-in. Launch {formatShortDate(launch)}.</p>
          <div data-testid="share-links" data-preview-link={preview} data-technical-link={technical}>
            <CopyField label="Link to send" hint={client.submittedAt ? `They submitted on ${formatTimestamp(client.submittedAt)}.` : "They can leave and come back. Answers save on their own."} value={link} testId="client-link" action="Copy" />
          </div>
        </>
      ) : null}
      {view === "people" ? (
      <div>
        <h2 className="text-sm font-medium">Who is who</h2>
        <dl className="mt-2 divide-y divide-line rounded-xl border border-line bg-white">
          {people.map(([role, job, who]) => (
            <div key={role} className="grid gap-1 px-4 py-3 sm:grid-cols-[11rem_1fr] sm:gap-4">
              <dt className="text-sm font-medium">{role}</dt>
              <dd className="text-sm">
                <span className="block">{who}</span>
                <span className="mt-0.5 block text-muted">{job}</span>
              </dd>
            </div>
          ))}
        </dl>
      </div>
      ) : null}
      {view === "sections" ? (
      <div>
        <h2 className="text-sm font-medium">What they will see, in order</h2>
        <p className="mt-1 text-sm leading-6 text-muted">If they ask what to do, tell them to go from top to bottom. Each section says what it is for. Walkthroughs only appear if they add a product walkthrough.</p>
        <ol className="mt-3 grid gap-2 sm:grid-cols-2">
          {CLIENT_SECTIONS.map((section, index) => (
            <li key={section} className="rounded-xl border border-line bg-white px-3 py-2 text-sm">
              <span className="mr-2 font-medium text-accent">{index + 1}</span>
              {section}
            </li>
          ))}
        </ol>
      </div>
      ) : null}
    </div>
  );
}

function IntakeBrief({
  intake,
  flows,
  walks,
  outcome,
  avatar,
  voice,
}: {
  intake: ReturnType<typeof readIntake>;
  flows: ReturnType<typeof readIntake>["useCases"]["experiences"];
  walks: number;
  outcome: string;
  avatar?: string;
  voice?: string;
}) {
  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <div className="rounded-2xl border border-line bg-paper p-4">
        <p className="text-sm font-medium">First month</p>
        <p className="mt-1 text-xs text-muted">What they want this launch to do</p>
        <dl className="mt-4 space-y-2 text-sm">
          <div className="grid grid-cols-[7.5rem_minmax(0,1fr)] gap-2">
            <dt className="text-muted">Outcome</dt>
            <dd className="min-w-0 break-words">{outcome || "Not written"}</dd>
          </div>
          <div className="grid grid-cols-[7.5rem_minmax(0,1fr)] gap-2">
            <dt className="text-muted">Walkthroughs</dt>
            <dd>{walks}</dd>
          </div>
        </dl>
      </div>
      <div className="rounded-2xl border border-line bg-paper p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-sm font-medium">How it talks</p>
            <p className="mt-1 text-xs text-muted">The choices on the agent step</p>
          </div>
          {avatar ? <img src={avatar} alt="" className="h-14 w-14 rounded-2xl object-cover" /> : null}
        </div>
        <dl className="mt-4 space-y-2 text-sm">
          {[
            ["Conversation", intake.agent.conversationStyle.value === "open" ? "Open-ended" : "Guided"],
            ["Entry", intake.agent.entry.value === "ungated" ? "Opens straight away" : "Asks for details first"],
            ["Booking", bookingOn(intake) ? "On" : "Off"],
            ["Voice", voice || "Not chosen"],
          ].map(([name, text]) => (
            <div key={name} className="grid grid-cols-[7.5rem_minmax(0,1fr)] gap-2">
              <dt className="text-muted">{name}</dt>
              <dd className="min-w-0 break-words">{text}</dd>
            </div>
          ))}
        </dl>
      </div>
      {flows.map((flow, index) => (
        <div key={flow.id} className="rounded-2xl border border-line bg-paper p-4">
          <p className="text-sm font-medium">{flow.title.value}</p>
          <p className="mt-1 text-xs text-muted">Flow {index + 1}</p>
          <dl className="mt-4 text-sm">
            <div className="grid grid-cols-[7.5rem_minmax(0,1fr)] gap-2">
              <dt className="text-muted">Visitor gets</dt>
              <dd className="min-w-0 break-words">{flow.outcome.value?.trim() || "Not written"}</dd>
            </div>
          </dl>
        </div>
      ))}
    </div>
  );
}
