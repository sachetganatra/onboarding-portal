"use client";

import { bookingOn, leadsOn, notApplicable, textField, walkthroughs, type TechnicalDocument, type Tracked } from "@/lib/domain";
import type { IntakeDocument, TaskDraft } from "@/lib/domain";
import { MilestoneStrip } from "../milestone-strip";
import { NextAction, TaskList } from "../next-action";
import { useAutosave } from "../use-autosave";
import { Notice, fieldClass } from "../ui";

export function TechnicalForm({
  token,
  companyName,
  initial,
  intake,
  tasks,
}: {
  token: string;
  companyName: string;
  initial: TechnicalDocument;
  intake: IntakeDocument;
  tasks: TaskDraft[];
}) {
  const autosave = useAutosave(`/api/public/technical/${token}`, initial);
  const doc = autosave.value;
  const next = tasks.find((task) => task.applicable && ["open", "in_progress", "blocked"].includes(task.status) && (task.key === "technical" || task.key === "installation")) ?? tasks.find((task) => task.key === "technical") ?? null;

  function edit(recipe: (draft: TechnicalDocument) => void) {
    autosave.update((current) => {
      const nextDoc = structuredClone(current);
      recipe(nextDoc);
      return nextDoc;
    });
  }

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4 px-4 py-6 sm:px-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.14em] text-muted">Technical setup</p>
          <h1 data-testid="company-name" className="font-serif text-4xl">{companyName}</h1>
        </div>
        <button type="button" data-testid="save-status" data-state={autosave.saveState} onClick={autosave.saveState === "retry" ? autosave.retry : undefined} className={autosave.saveState === "retry" ? "rounded-full bg-bad px-3 py-1 text-sm text-white" : autosave.saveState === "saving" ? "rounded-full bg-warnSoft px-3 py-1 text-sm text-warn" : "rounded-full bg-goodSoft px-3 py-1 text-sm text-good"}>
          {autosave.saveState === "saving" ? "Saving" : autosave.saveState === "retry" ? "Retry" : "Saved"}
        </button>
      </div>
      {autosave.error ? <Notice tone="bad">{autosave.error}</Notice> : null}
      <NextAction task={next} />
      <MilestoneStrip tasks={tasks} />
      <TaskList tasks={tasks.filter((task) => ["technical", "installation", "recordings"].includes(task.key) || task.key.startsWith("correction:"))} />
      <TechnicalSections doc={doc} edit={edit} intake={intake} />
    </div>
  );
}

export function TechnicalSections({
  doc,
  edit,
  intake,
}: {
  doc: TechnicalDocument;
  edit: (recipe: (draft: TechnicalDocument) => void) => void;
  intake: IntakeDocument;
}) {
  const booking = bookingOn(intake);
  const leads = leadsOn(intake);
  const walks = walkthroughs(intake).length;
  const realData = doc.productAccess.realCustomerData.value === true;
  return (
    <div className="space-y-8">
      <Notice>
        Product access, the calendar, and where leads should go. Do not enter passwords, API keys, or recovery codes. Installation on the website is handled with your team separately.
      </Notice>
      <section className="space-y-3">
        <h2 className="font-serif text-2xl">Product access</h2>
        <p className="text-sm leading-6 text-muted">Where we can open the product, who grants access, and how to return a walkthrough to its starting screen. {walks ? `${walks} walkthrough${walks === 1 ? "" : "s"} need a restorable starting state.` : "This launch has no walkthrough, so restoring a recording is optional."}</p>
        <label className="block text-sm">Sandbox URL<input data-testid="tech-sandbox" className={`${fieldClass} mt-1`} placeholder="https://" value={doc.productAccess.sandboxUrl.value ?? ""} onChange={(event) => edit((draft) => { draft.productAccess.sandboxUrl = textField(event.target.value); })} /></label>
        <label className="block text-sm">Login method
          <textarea data-testid="tech-login" className={`${fieldClass} mt-1`} placeholder="Example: Google SSO, granted by the access owner. No passwords here." value={doc.productAccess.loginMethod.value ?? ""} onChange={(event) => edit((draft) => { draft.productAccess.loginMethod = textField(event.target.value); })} />
        </label>
        <label className="block text-sm">Access owner<input data-testid="tech-access-owner" className={`${fieldClass} mt-1`} value={doc.productAccess.accessOwner.value ?? ""} onChange={(event) => edit((draft) => { draft.productAccess.accessOwner = textField(event.target.value); })} /></label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={realData} onChange={(event) => edit((draft) => { draft.productAccess.realCustomerData = { status: "answer", value: event.target.checked, pendingOwner: null, pendingDue: null }; if (!event.target.checked) draft.productAccess.visitorSafePath = notApplicable(); else if (draft.productAccess.visitorSafePath.status === "not_applicable") draft.productAccess.visitorSafePath = textField(""); })} />
          Real customer data is present
        </label>
        {realData ? (
          <label className="block text-sm">Visitor-safe path
            <textarea className={`${fieldClass} mt-1`} placeholder="Describe the path a visitor can use. Interact AI verifies it manually." value={doc.productAccess.visitorSafePath.value ?? ""} onChange={(event) => edit((draft) => { draft.productAccess.visitorSafePath = textField(event.target.value); })} />
          </label>
        ) : <p className="text-sm text-muted">No visitor-safe path is required while real customer data is absent. A provided sandbox link is still not the same as verified access.</p>}
        <label className="block text-sm">Reset schedule<input data-testid="tech-reset" className={`${fieldClass} mt-1`} value={doc.productAccess.resetSchedule.value ?? ""} onChange={(event) => edit((draft) => { draft.productAccess.resetSchedule = textField(event.target.value); })} /></label>
        <label className="block text-sm">How to restore the recording's starting state<textarea data-testid="tech-restore" className={`${fieldClass} mt-1`} value={doc.productAccess.restoreStartingState.value ?? ""} onChange={(event) => edit((draft) => { draft.productAccess.restoreStartingState = textField(event.target.value); })} /></label>
      </section>
      <section className="space-y-3 border-t border-line pt-6">
        <h2 className="font-serif text-2xl">Booking</h2>
        <p className="text-sm leading-6 text-muted">The one calendar link a visitor can open when the agent offers a meeting.</p>
        {booking ? (
          <label className="block text-sm">One visitor-accessible calendar link
            <input data-testid="tech-calendar" className={`${fieldClass} mt-1`} placeholder="https://" value={doc.booking.calendarLink.value ?? ""} onChange={(event) => edit((draft) => { draft.booking.calendarLink = textField(event.target.value); })} />
          </label>
        ) : <p className="text-sm text-muted">Booking is off for this launch, so no calendar link is required.</p>}
      </section>
      <section className="space-y-3 border-t border-line pt-6">
        <h2 className="font-serif text-2xl">Where leads go</h2>
        <p className="text-sm leading-6 text-muted">{leads ? "Leads are on. Say where they should arrive, and who connects that destination." : "Leads are off. You can still record a destination, or mark that there is no CRM."}</p>
        <label className="flex items-center gap-2 text-sm">
          <input data-testid="tech-no-crm" type="checkbox" checked={doc.crm.destination.status === "not_applicable"} onChange={(event) => edit((draft) => setNa(draft, "destination", event.target.checked))} />
          No CRM
        </label>
        {doc.crm.destination.status === "not_applicable" ? null : (
          <>
            <label className="block text-sm">Destination<input className={`${fieldClass} mt-1`} value={doc.crm.destination.value ?? ""} onChange={(event) => edit((draft) => { draft.crm.destination = textField(event.target.value); })} /></label>
            <label className="block text-sm">Required field mapping<textarea className={`${fieldClass} mt-1`} value={doc.crm.fieldMapping.value ?? ""} onChange={(event) => edit((draft) => { draft.crm.fieldMapping = textField(event.target.value); })} /></label>
          </>
        )}
        <label className="flex items-center gap-2 text-sm">
          <input data-testid="tech-no-alerts" type="checkbox" checked={doc.crm.alertChannel.status === "not_applicable"} onChange={(event) => edit((draft) => setNa(draft, "alerts", event.target.checked))} />
          No alerts
        </label>
        {doc.crm.alertChannel.status === "not_applicable" ? null : (
          <label className="block text-sm">Alert channel or email<input className={`${fieldClass} mt-1`} value={doc.crm.alertChannel.value ?? ""} onChange={(event) => edit((draft) => { draft.crm.alertChannel = textField(event.target.value); })} /></label>
        )}
        {doc.crm.destination.status === "not_applicable" && doc.crm.alertChannel.status === "not_applicable" ? null : (
          <label className="block text-sm">Connection owner<input className={`${fieldClass} mt-1`} value={doc.crm.connectionOwner.value ?? ""} onChange={(event) => edit((draft) => { draft.crm.connectionOwner = textField(event.target.value); })} /></label>
        )}
      </section>
    </div>
  );
}

function setNa(draft: TechnicalDocument, which: "destination" | "alerts", on: boolean) {
  const blank = (): Tracked<string> => textField("");
  if (which === "destination") {
    draft.crm.destination = on ? notApplicable() : blank();
    draft.crm.fieldMapping = on ? notApplicable() : blank();
    if (on && draft.crm.alertChannel.status === "not_applicable") draft.crm.connectionOwner = notApplicable();
    if (!on) draft.crm.connectionOwner = blank();
    return;
  }
  draft.crm.alertChannel = on ? notApplicable() : blank();
  if (on && draft.crm.destination.status === "not_applicable") draft.crm.connectionOwner = notApplicable();
  if (!on) draft.crm.connectionOwner = blank();
}
