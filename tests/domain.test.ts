import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { addBusinessDays, addCalendarDays } from "../src/lib/dates";
import {
  answered,
  buildInitialTasks,
  buildWindow,
  canApproveScope,
  canSubmit,
  emptyIntake,
  emptyTechnical,
  findSecrets,
  normalizeIntake,
  notApplicable,
  planDateChange,
  releaseBlockers,
  scopeBlockers,
  suggestedClientTaskStatus,
  syncClientProgressTasks,
  textField,
  coerceIntakeDocument,
  type IntakeDocument,
  type PortalSnapshot,
  type TechnicalDocument,
} from "../src/lib/domain";

const SHARE = "2026-12-09"; // Wednesday
const GO_LIVE = "2026-12-18"; // Friday

function contact(name: string, email: string) {
  return answered({ name, email, role: "Lead" });
}

function minimalIntake(): IntakeDocument {
  const intake = emptyIntake({
    website: "https://northline.example",
    main: { name: "Jonah Hale", email: "jonah@northline.example", role: "Founder" },
    technicalSameAsMain: true,
    approverSameAsMain: true,
  });
  intake.welcome.acknowledged = answered(true);
  intake.useCases.experiences = [
    {
      id: "exp_find",
      title: textField("Find the right product"),
      outcome: textField("The visitor leaves with one recommendation."),
      type: answered("qa"),
      rank: 1,
      custom: false,
    },
  ];
  intake.restrictions.screens = textField("None");
  intake.restrictions.actions = textField("None");
  intake.restrictions.data = textField("None");
  intake.restrictions.topics = textField("None");
  intake.agent.avatarSampleId = textField("sample-a");
  intake.agent.voiceSampleId = textField("voice-a");
  intake.leads.offerBooking = answered(false);
  intake.agent.entry = answered("ungated");
  intake.agent.entryTrigger = textField("");
  intake.first30.establishBaseline = answered(true);
  intake.knowledge.sources[0].classification = answered("visitor_answers");
  intake.knowledge.sources[0].excerpt = textField("We ship sample orders in 3 days.");
  return normalizeIntake(intake);
}

function minimalTechnical(): TechnicalDocument {
  const technical = emptyTechnical();
  technical.productAccess.sandboxUrl = textField("https://sandbox.northline.example");
  technical.productAccess.loginMethod = textField("SSO. Access is granted out of band.");
  technical.productAccess.accessOwner = textField("Jonah Hale");
  technical.productAccess.resetSchedule = textField("Nightly reset");
  technical.productAccess.restoreStartingState = textField("Reload the sample catalog");
  technical.crm.destination = notApplicable();
  technical.crm.fieldMapping = notApplicable();
  technical.crm.alertChannel = notApplicable();
  technical.crm.connectionOwner = notApplicable();
  technical.installation.pageRules = textField("All marketing pages");
  technical.installation.method = answered("gtm");
  technical.installation.installer = textField("Jonah Hale");
  return technical;
}

function snapshot(overrides: Partial<PortalSnapshot> = {}): PortalSnapshot {
  const intake = overrides.intake ?? minimalIntake();
  const tasks = buildInitialTasks({
    shareDate: SHARE,
    goLive: GO_LIVE,
    mainContactName: "Jonah Hale",
    technicalContactName: "Jonah Hale",
    approverName: "Jonah Hale",
    interactOwner: "Avery Lin",
    hasWalkthrough: false,
  }).map((task) => ({
    key: task.key,
    status: task.status,
    applicable: task.applicable,
    fieldKey: task.fieldKey,
  }));
  return {
    intake,
    technical: overrides.technical ?? minimalTechnical(),
    tasks: overrides.tasks ?? tasks,
    checks: overrides.checks ?? [
      { key: "sandbox_access", status: "passed" },
      { key: "restricted_content", status: "passed" },
      { key: "recording_playback", status: "unverified" },
      { key: "reproducible_clicks", status: "unverified" },
      { key: "installation", status: "unverified" },
      { key: "demo", status: "unverified" },
      { key: "booking", status: "unverified" },
      { key: "lead_delivery", status: "unverified" },
    ],
  };
}

describe("dates and timeline", () => {
  it("skips weekends", () => {
    assert.equal(addBusinessDays("2026-12-11", 1), "2026-12-14");
    assert.equal(addBusinessDays(SHARE, 2), "2026-12-11");
    assert.equal(addBusinessDays(SHARE, 3), "2026-12-14");
    assert.equal(addBusinessDays(SHARE, 4), "2026-12-15");
  });

  it("builds the proposed schedule from the share date and go-live", () => {
    const tasks = buildInitialTasks({
      shareDate: SHARE,
      goLive: GO_LIVE,
      mainContactName: "Elena Voss",
      technicalContactName: "",
      approverName: "",
      interactOwner: "Avery Lin",
      hasWalkthrough: true,
    });
    const due = Object.fromEntries(tasks.map((task) => [task.key, task.dueDate]));
    assert.equal(due.choices, "2026-12-11");
    assert.equal(due.sources, "2026-12-11");
    assert.equal(due.recordings, "2026-12-14");
    assert.equal(due.technical, "2026-12-14");
    assert.equal(due.validation, "2026-12-15");
    assert.equal(due.scope, "2026-12-16");
    assert.equal(due.build, "2026-12-23");
    assert.equal(due.staging, "2026-12-23");
    assert.equal(due.installation, "2026-12-15");
    assert.equal(due.go_live, GO_LIVE);
    assert.equal(due.first_review, addCalendarDays(GO_LIVE, 30));
    assert.equal(tasks.find((task) => task.key === "technical")?.ownerName, "Unassigned technical contact");
    assert.equal(tasks.every((task) => task.originalDueDate === task.dueDate), true);
  });

  it("marks recordings not applicable when there is no walkthrough", () => {
    const tasks = buildInitialTasks({
      shareDate: SHARE,
      goLive: GO_LIVE,
      mainContactName: "Elena",
      technicalContactName: "Sam",
      approverName: "Chris",
      interactOwner: "Avery",
      hasWalkthrough: false,
    });
    const recordings = tasks.find((task) => task.key === "recordings");
    assert.equal(recordings?.applicable, false);
    assert.equal(recordings?.status, "not_applicable");
  });

  it("keeps the original date, shifts downstream, and holds first review 30 days after go-live", () => {
    const tasks = buildInitialTasks({
      shareDate: SHARE,
      goLive: GO_LIVE,
      mainContactName: "Elena",
      technicalContactName: "Sam",
      approverName: "Chris",
      interactOwner: "Avery",
      hasWalkthrough: true,
    });
    const plan = planDateChange(tasks, "choices", "2026-12-15", {
      shiftDownstream: true,
      reason: "Client away until Tuesday",
    });
    assert.equal(tasks.find((task) => task.key === "choices")?.originalDueDate, "2026-12-11");
    const moved = Object.fromEntries(plan.updates.map((item) => [item.key, item.dueDate]));
    assert.equal(moved.choices, "2026-12-15");
    assert.equal(moved.validation, "2026-12-17");
    assert.equal(moved.go_live, "2026-12-22");
    assert.equal(moved.first_review, "2027-01-21");
    assert.ok(plan.affected.some((item) => item.key === "build" && item.moved));
    assert.match(plan.records[0].reason, /Client away/);
  });

  it("sets build five business days after scope approval", () => {
    assert.deepEqual(buildWindow("2026-12-16"), { build: "2026-12-23", staging: "2026-12-23" });
  });
});

describe("secrets", () => {
  it("blocks secrets and leaves ordinary sentences alone", () => {
    assert.equal(findSecrets("Do not store a password in this field").length, 0);
    assert.equal(findSecrets("The API key is issued by IT and shared out of band").length, 0);
    assert.equal(findSecrets("https://cal.example/jordan").length, 0);
    assert.equal(findSecrets("Learn which guided tours visitors finish.").length, 0);
    assert.equal(findSecrets("password: hunter2")[0]?.label, "password");
    assert.equal(findSecrets("api_key=abcd1234")[0]?.label, "API key or secret");
    const pemHeader = ["-----BEGIN", "PRIVATE", "KEY-----"].join(" ");
    assert.equal(findSecrets(pemHeader)[0]?.label, "private key");
    assert.equal(findSecrets("sk_live_abc123456789")[0]?.label, "secret key");
    assert.ok(findSecrets("1234-5678 2345-6789 3456-7890 4567-8901 5678-9012").length > 0);
  });
});

describe("validation rules", () => {
  it("accepts a minimal question-and-answer launch once reviewer checks pass", () => {
    const result = canApproveScope(snapshot());
    assert.deepEqual(result.blockers.map((issue) => issue.code), []);
    assert.equal(result.ok, true);
  });

  it("allows submit with open work once the tour is acknowledged", () => {
    const state = snapshot();
    state.technical = emptyTechnical();
    const submit = canSubmit(state);
    assert.equal(submit.ok, true);
    assert.ok(submit.outstanding.length > 0);
    state.intake.welcome.acknowledged = answered(false);
    assert.equal(canSubmit(state).ok, false);
  });

  it("requires a lead form and an entry trigger for a gated experience", () => {
    const state = snapshot();
    state.intake.agent.entry = answered("gated");
    state.intake.leads.collectLeads = answered(false);
    const codes = scopeBlockers(state).map((issue) => issue.code);
    assert.ok(codes.includes("gated_leads"));
    state.intake.leads.collectLeads = answered(true);
    const still = scopeBlockers(state).map((issue) => issue.code);
    assert.ok(still.includes("required") || still.includes("pending_required"));
    state.intake.agent.entryTrigger = textField("Before the conversation starts");
    assert.equal(scopeBlockers(state).some((issue) => issue.fieldKey === "agent.entryTrigger"), false);
  });

  it("requires the booking feature for a booking CTA, a trigger, and one calendar link", () => {
    const state = snapshot();
    state.intake.useCases.experiences.push({
      id: "exp_order",
      title: textField("See how ordering works"),
      outcome: textField("The visitor watches checkout."),
      type: answered("walkthrough"),
      rank: 2,
      custom: false,
    });
    state.intake = normalizeIntake(state.intake);
    const recordingsTask = state.tasks.find((task) => task.key === "recordings");
    if (recordingsTask) {
      recordingsTask.applicable = true;
      recordingsTask.status = "open";
    }
    const recording = state.intake.recordings.items[0];
    recording.cta = answered("booking");
    recording.link = textField("https://videos.example/order.mp4");
    recording.screens = textField("Product, cart, confirmation");
    recording.clickPath = textField("Open product, add to cart, confirm");
    let codes = scopeBlockers(state).map((issue) => issue.code);
    assert.ok(codes.includes("cta_booking"));
    recording.cta = answered("recap");
    state.intake.leads.offerBooking = answered(true);
    codes = scopeBlockers(state).map((issue) => issue.code);
    assert.ok(codes.includes("booking_trigger"));
    recording.cta = answered("booking");
    codes = scopeBlockers(state).map((issue) => issue.code);
    assert.equal(codes.includes("booking_trigger"), false);
    state.intake.leads.bookingTriggers = answered(["explicit_demo_intent"]);
    codes = scopeBlockers(state).map((issue) => issue.code);
    assert.ok(codes.includes("required") || codes.includes("na_not_allowed"));
    state.technical.booking.calendarLink = textField("https://cal.example/northline");
    assert.equal(
      scopeBlockers(state).some((issue) => issue.fieldKey === "technical.calendar"),
      false,
    );
  });

  it("points a next-demo CTA at another selected walkthrough", () => {
    const state = snapshot();
    state.intake.useCases.experiences = [
      {
        id: "exp_a",
        title: textField("First tour"),
        outcome: textField("See the first result."),
        type: answered("walkthrough"),
        rank: 1,
        custom: false,
      },
      {
        id: "exp_b",
        title: textField("Second tour"),
        outcome: textField("See the second result."),
        type: answered("qa"),
        rank: 2,
        custom: false,
      },
    ];
    state.intake = normalizeIntake(state.intake);
    const recordingsTask = state.tasks.find((task) => task.key === "recordings");
    if (recordingsTask) {
      recordingsTask.applicable = true;
      recordingsTask.status = "open";
    }
    const recording = state.intake.recordings.items[0];
    recording.link = textField("https://videos.example/a.mp4");
    recording.screens = textField("Home, result");
    recording.clickPath = textField("Open home, click result");
    recording.cta = answered("another_demo");
    recording.ctaTargetExperienceId = textField("exp_b");
    assert.ok(scopeBlockers(state).some((issue) => issue.code === "cta_next_demo"));
    state.intake.useCases.experiences[1].type = answered("walkthrough");
    state.intake = normalizeIntake(state.intake);
    state.intake.recordings.items[0].cta = answered("another_demo");
    state.intake.recordings.items[0].ctaTargetExperienceId = textField("exp_b");
    state.intake.recordings.items[0].link = textField("https://videos.example/a.mp4");
    state.intake.recordings.items[0].screens = textField("Home, result");
    state.intake.recordings.items[0].clickPath = textField("Open home, click result");
    state.intake.recordings.items[1].link = textField("https://videos.example/b.mp4");
    state.intake.recordings.items[1].screens = textField("Compare");
    state.intake.recordings.items[1].clickPath = textField("Open compare");
    assert.equal(scopeBlockers(state).some((issue) => issue.code === "cta_next_demo"), false);
  });

  it("requires an approved visitor-answer source for Q&A", () => {
    const state = snapshot();
    state.intake.knowledge.sources[0].classification = answered("internal_reference");
    state.intake.knowledge.sources[0].excerpt = textField("");
    assert.ok(scopeBlockers(state).some((issue) => issue.code === "qa_source"));
  });

  it("requires an owner and date on pending fields, and rejects N/A when the feature is in scope", () => {
    const state = snapshot();
    state.intake.restrictions.screens = { status: "pending", value: null, pendingOwner: "", pendingDue: null };
    assert.ok(scopeBlockers(state).some((issue) => issue.code === "pending_incomplete"));
    state.intake.contacts.main = { status: "not_applicable", value: null, pendingOwner: null, pendingDue: null };
    assert.ok(scopeBlockers(state).some((issue) => issue.code === "na_not_allowed"));
  });

  it("clears a feature's blockers when that task is explicitly deferred", () => {
    const state = snapshot();
    state.intake.knowledge.sources[0].excerpt = textField("");
    assert.ok(scopeBlockers(state).some((issue) => issue.deferrableBy === "sources"));
    const sources = state.tasks.find((task) => task.key === "sources");
    assert.ok(sources);
    sources.status = "deferred";
    assert.equal(scopeBlockers(state).some((issue) => issue.deferrableBy === "sources"), false);
  });

  it("requires a visitor-safe path when real customer data is present", () => {
    const state = snapshot();
    state.technical.productAccess.realCustomerData = answered(true);
    state.technical.productAccess.visitorSafePath = textField("");
    assert.ok(scopeBlockers(state).some((issue) => issue.fieldKey === "technical.visitorSafePath"));
    state.technical.productAccess.visitorSafePath = textField("Use the public demo catalog only.");
    state.checks = state.checks.map((check) =>
      check.key === "sandbox_access" ? { ...check, status: "unverified" } : check,
    );
    assert.ok(scopeBlockers(state).some((issue) => issue.code === "visitor_safe_unverified"));
  });

  it("keeps release checks separate from scope approval", () => {
    const state = snapshot();
    assert.equal(canApproveScope(state).ok, true);
    const release = releaseBlockers(state).map((issue) => issue.code);
    assert.ok(release.includes("check_installation"));
    assert.ok(release.includes("check_lead_delivery"));
    assert.equal(release.includes("check_demo"), false);
    assert.equal(release.includes("check_booking"), false);
    state.checks = state.checks.map((check) =>
      check.key === "installation" || check.key === "lead_delivery" ? { ...check, status: "passed" } : check,
    );
    assert.equal(releaseBlockers(state).length, 0);
  });

  it("normalizes recording slots once and stays stable", () => {
    const intake = minimalIntake();
    intake.useCases.experiences.push({
      id: "exp_order",
      title: textField("See how ordering works"),
      outcome: textField("Watch checkout."),
      type: answered("walkthrough"),
      rank: 2,
      custom: false,
    });
    const once = normalizeIntake(intake);
    const twice = normalizeIntake(once);
    assert.equal(once.recordings.items.length, 1);
    assert.equal(once.recordings.items[0].experienceId, "exp_order");
    assert.deepEqual(twice, once);
  });

  it("coerces empty pendingDue so drafts stay savable", () => {
    const raw = structuredClone(minimalIntake()) as Record<string, unknown>;
    const contacts = raw.contacts as { main: { pendingDue: string | null } };
    contacts.main.pendingDue = "";
    const parsed = coerceIntakeDocument(raw);
    assert.equal(parsed.contacts.main.pendingDue, null);
  });

  it("marks client tasks done when sections are filled", () => {
    const state = snapshot();
    assert.equal(suggestedClientTaskStatus(state, "choices"), "done");
    assert.equal(suggestedClientTaskStatus(state, "sources"), "done");
    assert.equal(suggestedClientTaskStatus(state, "recordings"), "not_applicable");
    assert.equal(suggestedClientTaskStatus(state, "technical"), "done");
    const synced = syncClientProgressTasks(state, state.tasks.map((task) => ({ ...task, status: "open", applicable: true })));
    assert.equal(synced.find((task) => task.key === "choices")?.status, "done");
    assert.equal(synced.find((task) => task.key === "recordings")?.status, "not_applicable");
  });
});
