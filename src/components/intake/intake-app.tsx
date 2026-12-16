"use client";

import { startTransition, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { formatShortDate } from "@/lib/dates";
import {
  AVATAR_SAMPLES,
  BUBBLE_EXAMPLE,
  DEFAULT_WELCOME,
  TRIGGER_LABELS,
  VOICE_SAMPLES,
  answered,
  blankExperience,
  bookingOn,
  leadsOn,
  normalizeIntake,
  stepForField,
  textField,
  walkthroughs,
  type IntakeDocument,
  type LauncherStyle,
  type LeadField,
  type OutcomeMetric,
  type Presentation,
  type RecordingItem,
  type StepId,
  type TechnicalDocument,
} from "@/lib/domain";
import type { TaskDraft } from "@/lib/domain";
import { STEPS } from "@/lib/domain";
import { cx } from "@/lib/cx";
import { DateField } from "../date-field";
import { FieldHelp } from "./field-help";
import { LauncherOptions } from "./launcher-options";
import { VoiceTextarea } from "./voice-field";
import { TechnicalSections } from "../technical/technical-form";
import { useAutosave } from "../use-autosave";
import { Notice, buttonClass, fieldClass } from "../ui";

const TOUR_POINTS = [
  "A visitor question ends the guided tour. The original tour does not resume.",
  "The agent can answer and, when a relevant screen exists, show it. Then it stops.",
  "Visitors still control scrolling and navigation on the public website.",
];

type Props = {
  token: string;
  companyName: string;
  initial: IntakeDocument;
  technical: TechnicalDocument;
  tasks: TaskDraft[];
  initialStep: string;
  focus: string | null;
  submittedAt: string | null;
  scopeApprovedAt: string | null;
  provisionalGoLive: string;
  readOnly?: boolean;
};

export function IntakeApp(props: Props) {
  const router = useRouter();
  const autosave = useAutosave<IntakeDocument>(`/api/public/intake/${props.token}`, props.initial);
  const technicalSave = useAutosave<TechnicalDocument>(`/api/public/technical/${props.token}`, props.technical);
  const doc = autosave.value;
  const [step, setStep] = useState<StepId>(normalizeStep(props.initialStep));
  const [submitted, setSubmitted] = useState(props.submittedAt);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [companyName, setCompanyName] = useState(props.companyName);
  const [goLive, setGoLive] = useState(props.provisionalGoLive);
  const profileTimer = useRef<number | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    params.set("step", step);
    if (props.focus) params.set("focus", props.focus);
    const next = `${window.location.pathname}?${params.toString()}`;
    if (`${window.location.pathname}${window.location.search}` === next) return;
    const state = window.history.state;
    // Only reuse Next's history entry. A plain replaceState makes the app
    // router refetch this page, which is what made every click wait.
    if (!state || (!state.__NA && !state._N)) return;
    window.history.replaceState(state, "", next);
  }, [step, props.focus]);

  useEffect(() => {
    if (!props.focus) return;
    document.getElementById(`field-${props.focus.replaceAll(".", "-")}`)?.scrollIntoView({ block: "center" });
  }, [props.focus, step]);

  const previousStep = useRef(step);
  useEffect(() => {
    if (props.readOnly) return;
    const from = previousStep.current;
    previousStep.current = step;
    autosave.flush();
    if (from === "technical" || step === "technical") technicalSave.flush();
  }, [step]);

  function edit(recipe: (draft: IntakeDocument) => void) {
    if (props.readOnly) return;
    autosave.update((current) => {
      const next = structuredClone(current);
      recipe(next);
      // Normalize only when contacts/walkthroughs can drift — keeps typing snappy.
      return normalizeIntake(next);
    });
  }

  function editTechnical(recipe: (draft: TechnicalDocument) => void) {
    if (props.readOnly) return;
    technicalSave.update((current) => {
      const next = structuredClone(current);
      recipe(next);
      return next;
    });
  }

  function goToStep(next: StepId) {
    startTransition(() => setStep(next));
  }

  function saveProfile(nextName: string, nextDate: string) {
    if (props.readOnly) return;
    setCompanyName(nextName);
    setGoLive(nextDate);
    if (profileTimer.current) window.clearTimeout(profileTimer.current);
    profileTimer.current = window.setTimeout(() => {
      void fetch(`/api/public/intake/${props.token}/profile`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ companyName: nextName, provisionalGoLive: nextDate }),
      });
    }, 400);
  }

  const corrections = props.tasks.filter((task) => task.key.startsWith("correction:") && ["open", "in_progress", "blocked"].includes(task.status));

  async function submit() {
    if (props.readOnly) return;
    setSubmitError(null);
    try {
      const response = await fetch(`/api/public/intake/${props.token}/submit`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ submittedBy: doc.contacts.main.value?.name ?? "" }),
      });
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setSubmitError(body.error || "Could not submit. Please try again.");
        return;
      }
      setSubmitted(new Date().toISOString());
      router.refresh();
    } catch {
      setSubmitError("Could not reach the server. Please try again.");
    }
  }

  const saveState = autosave.saveState === "retry" || technicalSave.saveState === "retry" ? "retry" : autosave.saveState === "saving" || technicalSave.saveState === "saving" ? "saving" : "saved";

  const stepIndex = Math.max(0, STEPS.findIndex((item) => item.id === step));
  return (
    <div className="mx-auto grid w-full max-w-6xl grid-cols-[minmax(0,1fr)] gap-8 px-4 py-8 sm:px-6 lg:grid-cols-[220px_minmax(0,1fr)]">
      <aside className="min-w-0 max-w-full lg:sticky lg:top-6 lg:self-start">
        <p className="mb-1 text-[11px] uppercase tracking-[0.18em] text-blue">Interact AI</p>
        <p className="mb-4 text-sm font-medium">{companyName}</p>
        <nav className="flex max-w-full gap-2 overflow-x-auto pb-1 lg:flex-col lg:gap-0.5">
          {STEPS.map((item, index) => (
            <button key={item.id} type="button" data-testid={`step-${item.id}`} onClick={() => goToStep(item.id)} className={cx("shrink-0 rounded-lg px-3 py-2 text-left text-sm transition-colors lg:px-3", step === item.id ? "bg-white font-medium text-ink shadow-sm" : "text-muted hover:text-ink")}>
              <span className={cx("mr-2 text-xs", step === item.id ? "text-accent" : "text-muted")}>{String(index + 1).padStart(2, "0")}</span>
              {item.label}
            </button>
          ))}
        </nav>
      </aside>
      <div className="min-w-0 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[11px] uppercase tracking-[0.18em] text-accent">Your launch, in one sitting</p>
            <h1 data-testid="company-name" className="mt-2 font-serif text-4xl tracking-tight">{companyName}</h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-muted">{props.readOnly ? "You are viewing what they sent. Nothing on this page can be changed." : "About fifteen minutes. Each section saves on its own, so you can leave and come back."}</p>
          </div>
          {props.readOnly ? <span className="rounded-full bg-blueSoft px-3 py-1 text-sm font-medium text-blue">View only</span> : <SaveStatus state={saveState} error={autosave.error ?? technicalSave.error} onRetry={() => { autosave.retry(); technicalSave.retry(); }} />}
        </div>
        <div className="h-1 overflow-hidden rounded-full bg-white">
          <div className="h-full rounded-full bg-accent transition-[width] duration-300 ease-out" style={{ width: `${((stepIndex + 1) / STEPS.length) * 100}%` }} />
        </div>
        {corrections.length > 0 ? (
          <Notice tone="warn">
            {corrections.map((task) => (
              <p key={task.key}>
                <button type="button" className="font-medium underline" onClick={() => goToStep(stepForField(task.fieldKey))}>{task.title}</button>
                {" · "}{task.ownerName} · {formatShortDate(task.dueDate)}. {task.detail}
              </p>
            ))}
          </Notice>
        ) : null}
        <section className="rounded-2xl border border-line bg-card p-5 sm:p-8">
          <fieldset disabled={props.readOnly} className="view-only min-w-0 border-0 p-0">
          {step === "welcome" ? <WelcomeStep doc={doc} edit={edit} companyName={companyName} goLive={goLive} onProfile={saveProfile} /> : null}
          {step === "first-30" ? <GoalsStep doc={doc} edit={edit} token={props.token} /> : null}
          {step === "use-cases" ? <FlowsStep doc={doc} edit={edit} token={props.token} /> : null}
          {step === "restrictions" ? <RestrictionsStep doc={doc} edit={edit} /> : null}
          {step === "agent" ? <AgentStep doc={doc} edit={edit} /> : null}
          {step === "leads" ? <LeadsStep doc={doc} edit={edit} /> : null}
          {step === "knowledge" ? <KnowledgeStep doc={doc} edit={edit} token={props.token} /> : null}
          {step === "technical" ? <TechnicalStep doc={technicalSave.value} edit={editTechnical} intake={doc} /> : null}
          {step === "review" ? (
            <ReviewStep
              doc={doc}
              goLive={goLive}
              submitted={submitted}
              scopeApprovedAt={props.scopeApprovedAt}
              submitError={submitError}
              onJump={goToStep}
              onSubmit={() => void submit()}
            />
          ) : null}
          </fieldset>
          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
            <button type="button" className={buttonClass("ghost")} onClick={() => goToStep(neighbor(step, -1))} disabled={step === "welcome"}>Back</button>
            {step === "review" ? null : <button type="button" className={buttonClass()} onClick={() => goToStep(neighbor(step, 1))}>Continue</button>}
          </div>
        </section>
        <p className="text-xs leading-5 text-muted">Most of this takes under 20 minutes, plus time to record a walkthrough. Do not enter passwords, API keys, or recovery codes.</p>
      </div>
    </div>
  );
}

function SaveStatus({ state, error, onRetry }: { state: "saved" | "saving" | "retry"; error: string | null; onRetry: () => void }) {
  const label = state === "saving" ? "Saving" : state === "retry" ? "Retry" : "Saved";
  return (
    <div className="text-right">
      <button type="button" data-testid="save-status" data-state={state} onClick={state === "retry" ? onRetry : undefined} className={cx("rounded-full px-3 py-1 text-sm", state === "retry" ? "bg-bad text-paper" : state === "saving" ? "bg-warnSoft text-warn" : "bg-goodSoft text-good")}>
        {label}
      </button>
      {error ? <p className="mt-1 max-w-xs text-xs text-bad">{error}</p> : null}
    </div>
  );
}

function WelcomeStep({
  doc,
  edit,
  companyName,
  goLive,
  onProfile,
}: {
  doc: IntakeDocument;
  edit: (recipe: (draft: IntakeDocument) => void) => void;
  companyName: string;
  goLive: string;
  onProfile: (name: string, date: string) => void;
}) {
  return (
    <div className="space-y-8">
      <SectionIntro title="Your launch">Confirm who we are building for, the target go-live date, and that you understand how the guided tour behaves on your site.</SectionIntro>
      <div className="grid gap-4 sm:grid-cols-2">
        <FieldHelp label="Company name" help="The company this launch is for. Visitors will not see this field; it is for our shared project record.">
          <input className={fieldClass} value={companyName} onChange={(event) => onProfile(event.target.value, goLive)} />
        </FieldHelp>
        <FieldHelp label="Launch date" help="Your preferred go-live date. It can move later if needed; we use it to schedule the work.">
          <DateField label="" testId="launch-date" value={goLive} onChange={(iso) => onProfile(companyName, iso)} />
        </FieldHelp>
      </div>
      <div className="space-y-4 border-t border-line pt-6">
        <FieldHelp
          label="People"
          help="Main contact owns this form. Technical contact handles sandbox and install access. Final approver is the person who will sign off the scope — we request that separately."
        >
          <div className="space-y-3">
            <ContactFields label="Main contact" field={doc.contacts.main} onField={(next) => edit((draft) => { draft.contacts.main = next; })} />
            <SameAs name="technical contact" checked={doc.contacts.technicalSameAsMain} testId="technical-same" onChange={(checked) => edit((draft) => { draft.contacts.technicalSameAsMain = checked; })} />
            {doc.contacts.technicalSameAsMain ? null : <ContactFields label="Technical contact" field={doc.contacts.technical} onField={(next) => edit((draft) => { draft.contacts.technical = next; })} />}
            <SameAs name="final approver" checked={doc.contacts.approverSameAsMain} testId="approver-same" onChange={(checked) => edit((draft) => { draft.contacts.approverSameAsMain = checked; })} />
            {doc.contacts.approverSameAsMain ? null : <ContactFields label="Final approver" field={doc.contacts.approver} onField={(next) => edit((draft) => { draft.contacts.approver = next; })} />}
          </div>
        </FieldHelp>
      </div>
      <div className="space-y-3 border-t border-line pt-6">
        <h3 className="text-sm font-medium">How the agent behaves</h3>
        <ol className="list-decimal space-y-2 pl-5 text-sm leading-6 text-muted">
          {TOUR_POINTS.map((point) => <li key={point}>{point}</li>)}
        </ol>
        <label className="flex items-start gap-3 rounded-xl border border-line px-4 py-3 text-sm">
          <input data-testid="ack-welcome" type="checkbox" className="mt-1" checked={doc.welcome.acknowledged.value === true} onChange={(event) => edit((draft) => { draft.welcome.acknowledged = answered(event.target.checked); })} />
          <span>I understand. A question ends the tour, and the original tour cannot resume.</span>
        </label>
      </div>
    </div>
  );
}

function SameAs({ name, checked, testId, onChange }: { name: string; checked: boolean; testId: string; onChange: (checked: boolean) => void }) {
  return (
    <label className="flex items-center gap-2 text-sm text-muted">
      <input data-testid={testId} type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      Same person as the main contact ({name})
    </label>
  );
}

function ContactFields({ label, field, onField }: { label: string; field: IntakeDocument["contacts"]["main"]; onField: (next: IntakeDocument["contacts"]["main"]) => void }) {
  const value = field.value ?? { name: "", email: "", role: "" };
  function set(key: "name" | "email" | "role", next: string) {
    onField({ status: "answer", value: { ...value, [key]: next }, pendingOwner: null, pendingDue: null });
  }
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      <input aria-label={`${label} name`} placeholder={`${label} name`} className={fieldClass} value={value.name} onChange={(event) => set("name", event.target.value)} />
      <input aria-label={`${label} role`} placeholder="Role" className={fieldClass} value={value.role} onChange={(event) => set("role", event.target.value)} />
      <input aria-label={`${label} email`} placeholder="Email" className={`${fieldClass} sm:col-span-2`} value={value.email} onChange={(event) => set("email", event.target.value)} />
    </div>
  );
}

function ChoiceCard({ title, detail, suggested, selected, onSelect }: { title: string; detail: string; suggested?: boolean; selected: boolean; onSelect: () => void }) {
  return (
    <button type="button" aria-pressed={selected} onClick={onSelect} className={cx("rounded-2xl border p-4 text-left transition", selected ? "border-accent bg-accentSoft shadow-sm" : "border-line bg-white hover:border-blue")}>
      <span className="flex items-center justify-between gap-3">
        <span className="text-sm font-medium">{title}</span>
        {suggested ? <span className="rounded-full bg-white px-2 py-0.5 text-[11px] uppercase tracking-[0.14em] text-accent">Suggested</span> : <span className="text-[11px] text-muted"> </span>}
      </span>
      <span className="mt-2 block text-sm leading-6 text-muted">{detail}</span>
    </button>
  );
}

function SectionIntro({ title, children }: { title: string; children: string }) {
  return (
    <div>
      <h2 className="font-serif text-3xl tracking-tight">{title}</h2>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">{children}</p>
    </div>
  );
}

function GoalsStep({ doc, edit, token }: { doc: IntakeDocument; edit: (recipe: (draft: IntakeDocument) => void) => void; token: string }) {
  const baseline = doc.first30.establishBaseline.value === true;
  async function uploadBrief(file: File | undefined) {
    if (!file) return;
    if (file.size > 4_000_000) {
      window.alert("Files need to be under 4 MB.");
      return;
    }
    const body = new FormData();
    body.set("key", "goals.brief");
    body.set("file", file);
    const response = await fetch(`/api/public/intake/${token}/asset`, { method: "POST", body });
    const payload = (await response.json().catch(() => ({}))) as { error?: string };
    if (!response.ok) {
      window.alert(payload.error ?? "Could not store that file.");
      return;
    }
    edit((draft) => {
      draft.first30.briefName = textField(file.name);
      draft.first30.briefKey = "goals.brief";
    });
  }
  return (
    <div className="space-y-5">
      <SectionIntro title="Goals and traffic">Tell us what a strong first month looks like. One clear outcome is enough. If the numbers already live in a deck or export, upload that instead of retyping them.</SectionIntro>
      <FieldHelp
        label="Start with a baseline?"
        help="Turn this on if you do not have a target yet and want the first 30 days used only to measure how things perform today. Turn it off if you already know the outcome you want."
      >
        <button type="button" data-testid="baseline" className={buttonClass(baseline ? "primary" : "ghost")} onClick={() => edit((draft) => { draft.first30.establishBaseline = answered(!baseline); })}>
          {baseline ? "Baseline selected" : "Establish a baseline first"}
        </button>
      </FieldHelp>
      {baseline ? null : (
        <FieldHelp
          label="What should this launch achieve?"
          help="Write the business result you want in the first month — not a feature list. One sentence is enough."
          example="Qualified product demos from website visitors who compared two plans."
        >
          <VoiceTextarea
            value={doc.first30.primaryOutcome.value ?? ""}
            onChange={(next) => edit((draft) => { const field = textField(next); draft.first30.primaryOutcome = field; draft.first30.target = field; })}
          />
        </FieldHelp>
      )}
      <FieldHelp
        label="Primary metric"
        help="Which number should we watch to know this launch is working? Pick the closest match; you can refine later."
      >
        <select className={fieldClass} value={doc.first30.metric.value ?? ""} onChange={(event) => edit((draft) => { draft.first30.metric = event.target.value ? answered(event.target.value as OutcomeMetric) : { status: "answer", value: null, pendingOwner: null, pendingDue: null }; })}>
          <option value="">Not chosen yet</option>
          <option value="completed_tours">Completed tours</option>
          <option value="captured_leads">Captured leads</option>
          <option value="booked_meetings">Booked meetings</option>
        </select>
      </FieldHelp>
      <div className="grid gap-3 sm:grid-cols-2">
        <FieldHelp label="Current traffic" help="Optional. Rough weekly or monthly visitors to the pages where the agent will appear." example="~8k sessions / month on pricing">
          <input className={fieldClass} placeholder="Optional" value={doc.first30.existingTraffic.value ?? ""} onChange={(event) => edit((draft) => { draft.first30.existingTraffic = textField(event.target.value); })} />
        </FieldHelp>
        <FieldHelp label="Current conversion" help="Optional. How those pages convert today (demo requests, signups, etc.)." example="~1.2% to demo form">
          <input className={fieldClass} placeholder="Optional" value={doc.first30.existingConversion.value ?? ""} onChange={(event) => edit((draft) => { draft.first30.existingConversion = textField(event.target.value); })} />
        </FieldHelp>
      </div>
      <FieldHelp label="Upload supporting numbers" help="Optional spreadsheet, PDF, or screenshot under 4 MB. Use this if the targets already live in a slide or export.">
        <div className="rounded-xl border border-dashed border-blue/40 bg-blueSoft/40 p-4">
          <input className="block text-sm" type="file" accept=".pdf,.png,.jpg,.jpeg,.webp,application/pdf,image/png,image/jpeg,image/webp,image/gif" onChange={(event) => void uploadBrief(event.target.files?.[0])} />
          {doc.first30.briefName?.value ? <p className="mt-2 text-sm">Saved file: {doc.first30.briefName.value}</p> : null}
          {doc.first30.briefKey && doc.first30.briefName?.value?.match(/\.(png|jpe?g|webp)$/i) ? (
            <img alt="" className="mt-3 max-h-48 rounded-lg border border-line" src={`/api/public/asset/${token}/${doc.first30.briefKey}`} />
          ) : null}
        </div>
      </FieldHelp>
    </div>
  );
}

function parseCtaLines(value: string | null | undefined): string[] {
  const lines = (value ?? "").split("\n");
  return lines.length > 0 ? lines : [""];
}

function FlowsStep({ doc, edit, token }: { doc: IntakeDocument; edit: (recipe: (draft: IntakeDocument) => void) => void; token: string }) {
  const walks = walkthroughs(doc);
  const presentation = doc.useCases.presentation ?? walks[0]?.presentation ?? "message";
  const ctaLines = parseCtaLines(doc.useCases.ctaButtons?.value);

  function choosePresentation(mode: Presentation) {
    edit((draft) => {
      draft.useCases.presentation = mode;
      for (const item of draft.useCases.experiences) {
        if (item.type.value === "walkthrough") item.presentation = mode;
      }
    });
  }

  function setCtaLines(lines: string[]) {
    edit((draft) => {
      draft.useCases.ctaButtons = textField(lines.join("\n"));
    });
  }

  return (
    <div className="space-y-10">
      <SectionIntro title="Product flows">
        Choose how CTA buttons should appear for visitors, write the button labels, then add the walkthroughs the agent should lead them through.
      </SectionIntro>

      <section className="space-y-4">
        <FieldHelp
          label="Where should CTA buttons show?"
          help="Pick how visitors see your call-to-action buttons. Chat message keeps them in the conversation. Short form shows a compact starter with the buttons before they continue."
        >
          <div className="grid gap-3 sm:grid-cols-2">
            {(["message", "form"] as Presentation[]).map((mode) => (
              <button
                key={mode}
                type="button"
                data-testid={`cta-presentation-${mode}`}
                aria-pressed={presentation === mode}
                onClick={() => choosePresentation(mode)}
                className={presentation === mode ? "rounded-xl border-2 border-accent bg-accentSoft p-3 text-left" : "rounded-xl border border-line bg-white p-3 text-left"}
              >
                <span className="mb-2 block text-sm font-medium">{mode === "message" ? "As a chat message" : "As a short form"}</span>
                <UseCasePreview mode={mode} title={mode === "message" ? "Book a demo" : "Ready for next steps?"} />
              </button>
            ))}
          </div>
        </FieldHelp>
      </section>

      <section className="space-y-4 border-t border-line pt-8">
        <FieldHelp
          label="CTA buttons"
          help="Type the exact button text visitors should see. Add one field per button. Leave blank or remove any you do not need — CTAs are optional."
          example="Book a demo"
        >
          <div className="space-y-2">
            {ctaLines.map((line, index) => (
              <div key={`cta-line-${index}`} className="flex gap-2">
                <input
                  data-testid={`cta-button-${index}`}
                  className={fieldClass}
                  value={line}
                  placeholder={index === 0 ? "Book a demo" : index === 1 ? "Talk to sales" : "Button label"}
                  onChange={(event) => {
                    const next = [...ctaLines];
                    next[index] = event.target.value;
                    setCtaLines(next);
                  }}
                />
                {ctaLines.length > 1 ? (
                  <button
                    type="button"
                    className={buttonClass("ghost")}
                    onClick={() => setCtaLines(ctaLines.filter((_, i) => i !== index))}
                  >
                    Remove
                  </button>
                ) : null}
              </div>
            ))}
            {ctaLines.length < 8 ? (
              <button type="button" data-testid="add-cta-button" className={buttonClass("ghost")} onClick={() => setCtaLines([...ctaLines, ""])}>
                Add another CTA button
              </button>
            ) : null}
          </div>
        </FieldHelp>
      </section>

      <section className="space-y-5 border-t border-line pt-8">
        <div>
          <h3 className="text-lg font-medium">Walkthroughs</h3>
          <p className="mt-1 text-sm leading-6 text-muted">
            A walkthrough is a guided path through your product. Add a short screen recording, or write the clicks from the first screen to the end so we can rebuild it.
          </p>
        </div>

        {walks.length === 0 ? <p className="rounded-xl border border-dashed border-line bg-white px-4 py-3 text-sm text-muted">No walkthrough yet. Add one for each guided path you want in the launch.</p> : null}
        {doc.recordings.items.map((item, index) => {
          const experience = walks.find((entry) => entry.id === item.experienceId);
          const path = item.clickPath.value || item.screens.value || "";
          return (
            <article key={item.experienceId} className="space-y-4 rounded-2xl border border-line bg-paper p-4 sm:p-5">
              <div className="flex items-center justify-between gap-3">
                <h4 className="text-sm font-medium">Walkthrough {index + 1}</h4>
                <button type="button" className={buttonClass("ghost")} onClick={() => edit((draft) => { draft.useCases.experiences = draft.useCases.experiences.filter((entry) => entry.id !== item.experienceId); })}>Remove</button>
              </div>
              <FieldHelp label="Name" help="What this guided path is called for your team and for the visitor." example="Checkout from product page">
                <input data-testid={`walkthrough-title-${index}`} className={fieldClass} placeholder="For example, Checkout" value={experience?.title.value ?? ""} onChange={(event) => edit((draft) => { const row = draft.useCases.experiences.find((entry) => entry.id === item.experienceId); if (row) row.title = textField(event.target.value); })} />
              </FieldHelp>
              <FieldHelp
                label="Click path"
                help="List the screens and clicks in order, starting from the first screen and ending at the result. Write it as if you are telling a colleague what to click."
                example="Start on the product page. Open Pricing. Choose Annual. Confirm the plan."
              >
                <VoiceTextarea
                  value={path}
                  onChange={(next) => edit((draft) => { const row = rowOf(draft, item.experienceId); if (row) { const field = textField(next); row.clickPath = field; row.screens = field; } })}
                  placeholder="Start on the product page. Open pricing. Confirm the plan."
                />
              </FieldHelp>
              <FieldHelp
                label="Video (optional)"
                help="Upload a short recording under 4 MB, or paste a playable link (Loom, Drive, etc.). Either the video or a clear click path is enough."
              >
                <div className="space-y-2">
                  <input type="file" accept="video/*" onChange={(event) => void uploadRecording(token, item.experienceId, event.target.files?.[0], edit)} />
                  {item.uploadName.value ? <p className="text-xs text-muted">Uploaded: {item.uploadName.value}</p> : null}
                  {item.assetKey ? <video className="max-h-48 w-full rounded-lg" controls src={`/api/public/asset/${token}/${item.assetKey}`} /> : null}
                  <input data-testid={`recording-link-${item.experienceId}`} className={fieldClass} placeholder="Or paste a video link" value={item.link.value ?? ""} onChange={(event) => edit((draft) => { const row = rowOf(draft, item.experienceId); if (row) { row.sourceKind = answered("link"); row.link = textField(event.target.value); } })} />
                </div>
              </FieldHelp>
            </article>
          );
        })}
        <button type="button" data-testid="add-walkthrough" className={buttonClass()} onClick={() => edit((draft) => {
          const item = blankExperience(`exp_${crypto.randomUUID().slice(0, 8)}`, draft.useCases.experiences.length + 1);
          item.type = answered("walkthrough");
          item.title = textField("");
          item.outcome = textField("The visitor finishes this guided path and reaches the end result.");
          item.presentation = draft.useCases.presentation ?? "message";
          draft.useCases.experiences.push(item);
        })}>Add a walkthrough</button>
      </section>
    </div>
  );
}

function UseCasePreview({ mode, title }: { mode: Presentation; title: string }) {
  if (mode === "form") {
    return (
      <div className="mt-3 max-w-sm rounded-xl border border-line bg-paper p-4">
        <p className="text-[11px] uppercase tracking-[0.16em] text-muted">Form</p>
        <p className="mt-3 text-sm">{title}</p>
        <div className="mt-3 space-y-2">
          <div className="h-8 rounded-md border border-line" />
          <div className="h-8 rounded-md border border-line" />
          <div className="h-8 w-24 rounded-full bg-ink" />
        </div>
      </div>
    );
  }
  return (
    <div className="mt-3 max-w-sm rounded-xl border border-line bg-paper p-4">
      <p className="text-[11px] uppercase tracking-[0.16em] text-muted">Message</p>
      <div className="mt-3 ml-auto w-4/5 rounded-2xl rounded-br-sm border border-line bg-card px-3 py-2 text-sm">{title}</div>
    </div>
  );
}

function rowOf(draft: IntakeDocument, id: string): RecordingItem | undefined {
  return draft.recordings.items.find((entry) => entry.experienceId === id);
}

async function uploadRecording(token: string, experienceId: string, file: File | undefined, edit: (recipe: (draft: IntakeDocument) => void) => void) {
  if (!file) return;
  if (file.size > 4_000_000) {
    window.alert("Files need to be under 4 MB here, or paste a playable link.");
    return;
  }
  const body = new FormData();
  body.set("key", `recording.${experienceId}`);
  body.set("file", file);
  const response = await fetch(`/api/public/intake/${token}/asset`, { method: "POST", body });
  const payload = (await response.json().catch(() => ({}))) as { error?: string };
  if (!response.ok) {
    window.alert(payload.error ?? "Could not store that file.");
    return;
  }
  edit((draft) => {
    const row = rowOf(draft, experienceId);
    if (!row) return;
    row.sourceKind = answered("upload");
    row.uploadName = textField(file.name);
    row.assetKey = `recording.${experienceId}`;
  });
}

function RestrictionsStep({ doc, edit }: { doc: IntakeDocument; edit: (recipe: (draft: IntakeDocument) => void) => void }) {
  const fields: Array<["screens" | "actions" | "data" | "topics", string, string, string, string]> = [
    [
      "screens",
      "Screens to avoid",
      "restriction-screens",
      "List every page, modal, or product area the agent must never open, navigate to, or show on screen. If a visitor asks for something that lives only on these screens, the agent should refuse and stay elsewhere.",
      "Billing settings, admin console, another customer’s account, internal tooling",
    ],
    [
      "actions",
      "Actions to avoid",
      "restriction-actions",
      "List things the agent must never do for a visitor — clicks, form submits, account changes, or purchases. Prefer concrete verbs so the build team can encode hard stops.",
      "Apply a discount, delete data, submit a payment, change account ownership",
    ],
    [
      "data",
      "Data to avoid",
      "restriction-data",
      "List information that must never appear in answers, captions, or on-screen highlights. Include anything private, competitive, or internal that a visitor should not see.",
      "Other customers’ orders, internal cost margins, private notes, unpublished roadmap items",
    ],
    [
      "topics",
      "Topics to avoid",
      "restriction-topics",
      "List subjects the agent should refuse or deflect, even if a visitor asks directly. The agent can acknowledge the question and steer back to supported product help.",
      "Competitors’ pricing gossip, legal or medical advice, passwords or recovery codes",
    ],
  ];
  return (
    <div className="space-y-6">
      <SectionIntro title="Restrictions">
        A few clear lines keep the agent in bounds. Write what is off-limits in plain language. Tick Not applicable only when that category truly has nothing to exclude.
      </SectionIntro>
      {fields.map(([key, label, testId, help, example]) => {
        const field = doc.restrictions[key];
        const na = field.status === "not_applicable";
        return (
          <div key={key} id={`field-restrictions-${key}`} className="space-y-3 border-t border-line pt-5">
            <div className="flex items-start justify-between gap-3">
              <FieldHelp label={label} help={help} example={example} className="min-w-0 flex-1">
                {na ? null : (
                  <VoiceTextarea
                    testId={testId}
                    value={field.value ?? ""}
                    onChange={(next) => edit((draft) => { draft.restrictions[key] = textField(next); })}
                  />
                )}
              </FieldHelp>
              <label className="mt-0.5 flex shrink-0 items-center gap-2 text-sm text-muted">
                <input type="checkbox" checked={na} onChange={(event) => edit((draft) => { draft.restrictions[key] = event.target.checked ? { status: "not_applicable", value: null, pendingOwner: null, pendingDue: null } : textField(field.value ?? ""); })} />
                Not applicable
              </label>
            </div>
            {na ? <p className="text-xs text-muted">Marked not applicable — nothing in this category is off-limits.</p> : null}
          </div>
        );
      })}
    </div>
  );
}

function AgentStep({ doc, edit }: { doc: IntakeDocument; edit: (recipe: (draft: IntakeDocument) => void) => void }) {
  const launcher = doc.agent.launcher ?? "small_floating";
  const showBubble = doc.agent.showBubble !== false;
  const [voiceQuery, setVoiceQuery] = useState("");
  const [playing, setPlaying] = useState("");
  const [playError, setPlayError] = useState<string | null>(null);
  const [avatarLimit, setAvatarLimit] = useState(15);
  const [voiceLimit, setVoiceLimit] = useState(12);
  const audio = useRef<HTMLAudioElement | null>(null);

  function play(sample: (typeof VOICE_SAMPLES)[number]) {
    setPlayError(null);
    if (!audio.current) audio.current = new Audio();
    const player = audio.current;
    player.pause();
    player.currentTime = 0;
    player.src = sample.src;
    setPlaying(sample.id);
    player.onended = () => setPlaying("");
    player.onerror = () => {
      setPlaying("");
      setPlayError("That sample could not play. Check your volume, or pick the voice without previewing.");
    };
    void player.play().catch(() => {
      setPlaying("");
      setPlayError("Playback was blocked. Click Play again after interacting with the page.");
    });
  }

  const voices = VOICE_SAMPLES.filter((sample) => sample.name.toLowerCase().includes(voiceQuery.trim().toLowerCase()));
  const visibleAvatars = AVATAR_SAMPLES.slice(0, avatarLimit);
  const visibleVoices = voices.slice(0, voiceLimit);
  return (
    <div className="space-y-8">
      <SectionIntro title="Agent">This is who visitors meet on your site: how the talk starts, which face and voice to use, and where the agent sits on the page.</SectionIntro>
      <FieldHelp label="How the conversation runs" help="Guided keeps visitors on your product flows until they ask a free question. Open-ended lets them ask anything from the start.">
        <div className="grid gap-3 sm:grid-cols-2">
          <ChoiceCard title="Guided" detail="The agent offers your product flows and stays on one path until a question ends it." suggested selected={doc.agent.conversationStyle.value !== "open"} onSelect={() => edit((draft) => { draft.agent.conversationStyle = answered("guided"); })} />
          <ChoiceCard title="Open-ended" detail="The visitor can ask anything. The agent answers from your pages and does not return to a script." suggested={false} selected={doc.agent.conversationStyle.value === "open"} onSelect={() => edit((draft) => { draft.agent.conversationStyle = answered("open"); })} />
        </div>
      </FieldHelp>
      <FieldHelp label="How a visitor enters" help="Gated shows a short form before the chat so you know who they are. Ungated starts talking right away; you can still collect details later.">
        <div className="grid gap-3 sm:grid-cols-2">
          <ChoiceCard title="Gated" detail="A short form appears before the conversation. You learn who they are before the tour starts." suggested selected={doc.agent.entry.value !== "ungated"} onSelect={() => edit((draft) => { draft.agent.entry = answered("gated"); if (!draft.agent.entryTrigger.value) draft.agent.entryTrigger = textField("Before the conversation starts."); })} />
          <ChoiceCard title="Ungated" detail="The visitor starts immediately. A form can still appear later, when they are ready." suggested={false} selected={doc.agent.entry.value === "ungated"} onSelect={() => edit((draft) => { draft.agent.entry = answered("ungated"); })} />
        </div>
      </FieldHelp>
      {doc.agent.entry.value !== "ungated" ? (
        <FieldHelp label="When the form appears" help="A short phrase describing the moment the gate form shows." example="Before the conversation starts">
          <input className={fieldClass} value={doc.agent.entryTrigger.value ?? ""} onChange={(event) => edit((draft) => { draft.agent.entryTrigger = textField(event.target.value); })} />
        </FieldHelp>
      ) : null}
      <FieldHelp label="Choose a face" help="Pick the portrait that should represent your brand on the site. Tap one to select it.">
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">
          {visibleAvatars.map((sample) => {
            const selected = doc.agent.avatarSampleId.value === sample.id;
            return (
              <button key={sample.id} type="button" data-testid={`avatar-${sample.id}`} aria-pressed={selected} onClick={() => edit((draft) => { draft.agent.avatarSampleId = textField(sample.id); })} className={selected ? "rounded-2xl border-2 border-accent bg-accentSoft p-1.5 text-left" : "rounded-2xl border border-line bg-white p-1.5 text-left hover:border-blue"}>
                <img src={sample.src} alt={sample.name} width={240} height={240} loading="lazy" decoding="async" className="aspect-square w-full rounded-xl object-cover bg-paper" />
                <span className="mt-1.5 block text-center text-xs text-muted">{sample.name}</span>
              </button>
            );
          })}
        </div>
        {avatarLimit < AVATAR_SAMPLES.length ? (
          <button type="button" className={`${buttonClass("ghost")} mt-3`} onClick={() => setAvatarLimit((current) => Math.min(current + 15, AVATAR_SAMPLES.length))}>
            Show more faces
          </button>
        ) : null}
      </FieldHelp>
      <FieldHelp label="Voice" help="Play a short sample, then tap the name to select that voice for the launch. These are sample voices for choosing a style, not the final production voice.">
        <input className={`${fieldClass} mb-3`} placeholder="Search voices" value={voiceQuery} onChange={(event) => setVoiceQuery(event.target.value)} />
        {playError ? <p className="mb-2 text-xs text-bad">{playError}</p> : null}
        <div className="max-h-80 space-y-2 overflow-y-auto pr-1">
          {visibleVoices.map((sample) => (
            <div key={sample.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-white px-3 py-2">
              <button type="button" data-testid={`voice-${sample.id}`} className={buttonClass(doc.agent.voiceSampleId.value === sample.id ? "primary" : "ghost")} onClick={() => edit((draft) => { draft.agent.voiceSampleId = textField(sample.id); })}>{sample.name}</button>
              <button type="button" className={buttonClass("ghost")} onClick={() => play(sample)}>{playing === sample.id ? "Playing…" : "Play"}</button>
            </div>
          ))}
        </div>
        {voiceLimit < voices.length ? (
          <button type="button" className={`${buttonClass("ghost")} mt-3`} onClick={() => setVoiceLimit((current) => Math.min(current + 12, voices.length))}>
            Show more voices
          </button>
        ) : null}
      </FieldHelp>
      <FieldHelp label="Introduction message" help="The ideas the agent should open with. It will not read this word-for-word — it speaks around this context." example="Hello, I can help you find the right plan. Ask a question or pick a place to start.">
        <VoiceTextarea
          value={doc.agent.welcomeCopy.value ?? DEFAULT_WELCOME}
          onChange={(next) => edit((draft) => { draft.agent.welcomeCopy = textField(next); })}
        />
      </FieldHelp>
      <FieldHelp label="How the agent launches" help="Where the agent button or panel sits on the page. Compare the options and pick one.">
        <LauncherOptions value={launcher} onChange={(next: LauncherStyle) => edit((draft) => { draft.agent.launcher = next; })} />
      </FieldHelp>
      <div className="space-y-3">
        <label className="flex items-center gap-2 text-sm font-medium">
          <input type="checkbox" checked={showBubble} onChange={(event) => edit((draft) => { draft.agent.showBubble = event.target.checked; if (event.target.checked && !draft.agent.bubbleMessage?.value) draft.agent.bubbleMessage = textField(BUBBLE_EXAMPLE); })} />
          Show a bubble message above the launcher
        </label>
        {showBubble ? (
          <FieldHelp label="Bubble message" help="A short invite that floats above the launcher button." example={BUBBLE_EXAMPLE}>
            <input className={fieldClass} value={doc.agent.bubbleMessage?.value ?? ""} placeholder={BUBBLE_EXAMPLE} onChange={(event) => edit((draft) => { draft.agent.bubbleMessage = textField(event.target.value); })} />
            <div className="mt-3 max-w-xs rounded-xl border border-line bg-paper p-3">
              <p className="text-[11px] uppercase tracking-[0.14em] text-muted">Preview</p>
              <p className="mt-2 rounded-2xl rounded-bl-sm border border-line bg-white px-3 py-2 text-sm">{doc.agent.bubbleMessage?.value?.trim() || BUBBLE_EXAMPLE}</p>
              <span className="mt-2 inline-block h-8 w-8 rounded-full bg-accent" />
            </div>
          </FieldHelp>
        ) : null}
      </div>
    </div>
  );
}

function LeadsStep({ doc, edit }: { doc: IntakeDocument; edit: (recipe: (draft: IntakeDocument) => void) => void }) {
  const optional: LeadField[] = ["name", "company", "phone", "role"];
  function toggleField(field: LeadField) {
    edit((draft) => {
      const current = new Set(draft.leads.requiredFields.value ?? ["work_email"]);
      current.add("work_email");
      if (current.has(field)) current.delete(field);
      else current.add(field);
      draft.leads.requiredFields = answered([...current] as LeadField[]);
    });
  }
  const leadLabels: Record<LeadField, string> = { work_email: "Work email", name: "Name", company: "Company", phone: "Phone", role: "Role" };
  return (
    <div className="space-y-6">
      <SectionIntro title="Leads and meetings">
        Decide what contact details you want, and whether visitors should be able to book time on a calendar. You can collect leads without meetings, or the reverse.
      </SectionIntro>
      <FieldHelp label="Collect leads?" help="If yes, the agent can show a short form so you get a work email (and any other fields you tick). If no, visitors can still talk to the agent without leaving contact details.">
        <div className="flex gap-2">
          <button type="button" data-testid="leads-yes" className={buttonClass(leadsOn(doc) ? "primary" : "ghost")} onClick={() => edit((draft) => { draft.leads.collectLeads = answered(true); })}>Collect leads</button>
          <button type="button" data-testid="leads-no" className={buttonClass(!leadsOn(doc) ? "primary" : "ghost")} onClick={() => edit((draft) => { draft.leads.collectLeads = answered(false); })}>Do not collect leads</button>
        </div>
      </FieldHelp>
      {leadsOn(doc) ? (
        <div className="space-y-3">
          <FieldHelp label="Fields to collect" help="Work email is always included. Tick anything else you need on the lead form.">
            <div className="space-y-2">
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked disabled /> Work email</label>
              {optional.map((field) => (
                <label key={field} className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={(doc.leads.requiredFields.value ?? []).includes(field)} onChange={() => toggleField(field)} /> {leadLabels[field]}
                </label>
              ))}
            </div>
          </FieldHelp>
          <FieldHelp label="When the form appears" help="Describe the moment the lead form should show — timing matters more than exact wording." example="When a visitor asks about pricing, or before they book a meeting.">
            <VoiceTextarea
              value={doc.leads.formTiming.value ?? ""}
              onChange={(next) => edit((draft) => { draft.leads.formTiming = textField(next); })}
            />
          </FieldHelp>
        </div>
      ) : null}
      <FieldHelp
        label="Calendar meetings?"
        help="Turn this on if visitors should be able to book time with your team. The calendar link is added later in Technical setup."
      >
        <div className="flex flex-wrap gap-2">
          <button type="button" className={buttonClass(bookingOn(doc) ? "primary" : "ghost")} onClick={() => edit((draft) => { draft.leads.offerBooking = answered(true); })}>Yes, include meetings</button>
          <button type="button" data-testid="booking-off" className={buttonClass(!bookingOn(doc) ? "primary" : "ghost")} onClick={() => edit((draft) => { draft.leads.offerBooking = answered(false); })}>Not for this launch</button>
        </div>
      </FieldHelp>
      {bookingOn(doc) ? (
        <div className="space-y-3">
          <FieldHelp label="When should a meeting be suggested?" help="Tick the situations where the agent should invite someone to book. You can add more detail below.">
            <div className="space-y-2">
              {(["explicit_demo_intent", "pricing_question", "after_completed_tour"] as const).map((trigger) => (
                <label key={trigger} className="flex items-center gap-2 text-sm">
                  <input data-testid={`booking-trigger-${trigger}`} type="checkbox" checked={(doc.leads.bookingTriggers.value ?? []).includes(trigger)} onChange={() => edit((draft) => {
                    const current = new Set(draft.leads.bookingTriggers.value ?? []);
                    if (current.has(trigger)) current.delete(trigger);
                    else current.add(trigger);
                    draft.leads.bookingTriggers = answered([...current]);
                  })} />
                  {TRIGGER_LABELS[trigger]}
                </label>
              ))}
            </div>
          </FieldHelp>
          <FieldHelp label="Other situations" help="Optional. Any other moments when a meeting should be suggested." example="When a visitor asks about enterprise security, or after they compare two plans.">
            <VoiceTextarea
              value={doc.leads.bookingNotes?.value ?? ""}
              onChange={(next) => edit((draft) => { draft.leads.bookingNotes = textField(next); })}
              placeholder="Optional extra situations"
            />
          </FieldHelp>
        </div>
      ) : null}
    </div>
  );
}

function KnowledgeStep({ doc, edit, token }: { doc: IntakeDocument; edit: (recipe: (draft: IntakeDocument) => void) => void; token: string }) {
  const salesCallLinks = parseCtaLines(doc.knowledge.salesCallLinks?.value);

  function setSalesCallLinks(lines: string[]) {
    edit((draft) => {
      draft.knowledge.salesCallLinks = textField(lines.join("\n"));
    });
  }

  return (
    <div className="space-y-8">
      <SectionIntro title="Knowledge">
        Start with sales call recordings so we can train the agent on how your team explains the product. Then add the public pages and files it may learn from.
      </SectionIntro>

      <section className="space-y-4">
        <FieldHelp
          label="Sales call recordings"
          help="Share as many sales call recordings or transcripts as you can — Loom, Gong, Drive, or any playable link. We feed these into the agent so it picks up your product language, objections, and how your team pitches."
          example="https://drive.google.com/file/d/…"
        >
          <div className="space-y-2">
            {salesCallLinks.map((line, index) => (
              <div key={`sales-call-${index}`} className="flex gap-2">
                <input
                  data-testid={`sales-call-link-${index}`}
                  className={fieldClass}
                  value={line}
                  placeholder={index === 0 ? "https://… (Gong, Loom, Drive, etc.)" : "https://…"}
                  onChange={(event) => {
                    const next = [...salesCallLinks];
                    next[index] = event.target.value;
                    setSalesCallLinks(next);
                  }}
                />
                {salesCallLinks.length > 1 ? (
                  <button
                    type="button"
                    className={buttonClass("ghost")}
                    onClick={() => setSalesCallLinks(salesCallLinks.filter((_, i) => i !== index))}
                  >
                    Remove
                  </button>
                ) : null}
              </div>
            ))}
            {salesCallLinks.length < 20 ? (
              <button
                type="button"
                data-testid="add-sales-call-link"
                className={buttonClass("ghost")}
                onClick={() => setSalesCallLinks([...salesCallLinks, ""])}
              >
                Add another sales call link
              </button>
            ) : null}
          </div>
        </FieldHelp>
      </section>

      <section className="space-y-5 border-t border-line pt-8">
        <div>
          <h3 className="text-lg font-medium">Pages and files</h3>
          <p className="mt-1 text-sm leading-6 text-muted">
            Prefer visitor-safe content. Add a short note when the agent should phrase something carefully.
          </p>
        </div>
      {doc.knowledge.sources.map((source, index) => (
        <article key={source.id} className="space-y-3 border-t border-line pt-5">
          {source.conflict ? <Notice tone="warn">{source.conflict.message}</Notice> : null}
          <FieldHelp label="Name" help="A short label so your team recognizes this source." example="Homepage">
            <input aria-label="Source name" className={fieldClass} placeholder="Homepage" value={source.label.value ?? ""} onChange={(event) => edit((draft) => { const item = draft.knowledge.sources.find((entry) => entry.id === source.id); if (item) item.label = textField(event.target.value); })} />
          </FieldHelp>
          {source.kind === "upload" ? <p className="text-xs text-muted">File: {source.uploadName}</p> : (
            <FieldHelp label="Link" help="Full URL of a page the agent is allowed to use." example="https://example.com/pricing">
              <input aria-label="Source URL" className={fieldClass} placeholder="https://" value={source.url.value ?? ""} onChange={(event) => edit((draft) => { const item = draft.knowledge.sources.find((entry) => entry.id === source.id); if (item) item.url = textField(event.target.value); })} />
            </FieldHelp>
          )}
          <FieldHelp label="Notes for the agent (optional)" help="Anything the agent should emphasize or avoid when using this source. Leave blank if the page can be used as-is." example="Say we ship sample orders in 3 days; do not invent lead times.">
            <VoiceTextarea
              testId={`source-${index}-excerpt`}
              value={source.excerpt.value ?? ""}
              onChange={(next) => edit((draft) => { const item = draft.knowledge.sources.find((entry) => entry.id === source.id); if (item) { item.excerpt = textField(next); if (next.trim()) item.classification = answered("visitor_answers"); } })}
              placeholder="Optional guidance for this source"
            />
          </FieldHelp>
          <button type="button" className={buttonClass("ghost")} onClick={() => edit((draft) => { draft.knowledge.sources = draft.knowledge.sources.filter((entry) => entry.id !== source.id); })}>Remove</button>
        </article>
      ))}
        <div className="flex flex-wrap gap-2">
          <button type="button" className={buttonClass("ghost")} onClick={() => edit((draft) => {
            draft.knowledge.sources.push({
              id: `src_${crypto.randomUUID().slice(0, 8)}`,
              label: textField(""),
              url: textField(""),
              kind: "link",
              uploadName: null,
              assetKey: null,
              classification: answered("internal_reference"),
              excerpt: textField(""),
              conflict: null,
            });
          })}>Add a page</button>
          <label className={buttonClass("ghost")}>
            Add a file
            <input type="file" className="sr-only" onChange={(event) => void uploadSource(token, event.target.files?.[0], edit)} />
          </label>
        </div>
      </section>
    </div>
  );
}

async function uploadSource(token: string, file: File | undefined, edit: (recipe: (draft: IntakeDocument) => void) => void) {
  if (!file) return;
  if (file.size > 4_000_000) {
    window.alert("Files need to be under 4 MB here, or paste a link.");
    return;
  }
  const id = `src_${crypto.randomUUID().slice(0, 8)}`;
  const body = new FormData();
  body.set("key", `knowledge.${id}`);
  body.set("file", file);
  const response = await fetch(`/api/public/intake/${token}/asset`, { method: "POST", body });
  if (!response.ok) {
    window.alert("Could not store that file.");
    return;
  }
  edit((draft) => {
    draft.knowledge.sources.push({
      id,
      label: textField(file.name),
      url: textField(""),
      kind: "upload",
      uploadName: file.name,
      assetKey: `knowledge.${id}`,
      classification: answered("internal_reference"),
      excerpt: textField(""),
      conflict: null,
    });
  });
}

function TechnicalStep({ doc, edit, intake }: { doc: TechnicalDocument; edit: (recipe: (draft: TechnicalDocument) => void) => void; intake: IntakeDocument }) {
  return (
    <div className="space-y-4">
      <SectionIntro title="Technical setup">A few access details so we can build against the real product. No passwords, keys, or recovery codes. Installing on your website is arranged with your team, so it is not asked here.</SectionIntro>
      <TechnicalSections doc={doc} edit={edit} intake={intake} />
    </div>
  );
}

function ReviewStep({ doc, goLive, submitted, scopeApprovedAt, submitError, onJump, onSubmit }: { doc: IntakeDocument; goLive: string; submitted: string | null; scopeApprovedAt: string | null; submitError: string | null; onJump: (step: StepId) => void; onSubmit: () => void }) {
  return (
    <div className="space-y-4">
      <SectionIntro title="Review">{`You are close. The launch date is ${formatShortDate(goLive)}. Send this through even if a few items are still open. The named approver confirms the scope separately.`}</SectionIntro>
      {scopeApprovedAt ? <Notice tone="warn">This scope was already approved. Further edits are saved and flagged for Interact AI to re-approve.</Notice> : null}
      <ul className="space-y-2 text-sm">
        {STEPS.filter((item) => item.id !== "review").map((item) => (
          <li key={item.id}><button type="button" className="underline" onClick={() => onJump(item.id)}>{item.label}</button></li>
        ))}
      </ul>
      <p className="text-sm text-muted">Use cases: {doc.useCases.experiences.filter((item) => item.type.value !== "walkthrough").map((item) => item.title.value).filter(Boolean).join(", ") || "None yet"}.</p>
      {submitError ? <Notice tone="bad">{submitError}</Notice> : null}
      <button type="button" data-testid="submit-review" className={buttonClass()} onClick={onSubmit}>{submitted ? "Update submission" : "Submit for review"}</button>
      {submitted ? <p className="text-sm text-good">Submitted. The approver still confirms the scope separately.</p> : null}
    </div>
  );
}

function neighbor(step: StepId, direction: -1 | 1): StepId {
  const index = STEPS.findIndex((item) => item.id === step);
  return STEPS[Math.min(STEPS.length - 1, Math.max(0, index + direction))].id;
}

function normalizeStep(value: string): StepId {
  if (value === "recordings") return "use-cases";
  return STEPS.some((item) => item.id === value) ? (value as StepId) : "welcome";
}
