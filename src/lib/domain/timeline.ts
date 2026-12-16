import { addBusinessDays, addCalendarDays, businessDayDelta, shiftBusinessDays } from "../dates";

/**
 * Proposed launch dates. Weekends are skipped. Public holidays are not.
 * Share date is day 0.
 * Choices and sources: 2 business days after sharing.
 * Recordings and technical setup: 3 business days after sharing.
 * Validation: 4 business days after sharing, and only useful once inputs exist.
 * Corrections and scope approval: 1 business day after the request. The initial
 * scope date is the business day after validation.
 * Build and staging: 5 business days after scope approval (proposed from the
 * initial scope date until approval).
 * Installation, QA, launch approval, and go-live keep their own dates.
 * First review: 30 calendar days after go-live.
 */

export type OwnerSide = "client" | "interact" | "technical" | "approver";

export type TaskDraft = {
  key: string;
  title: string;
  detail: string;
  category: string;
  ownerName: string;
  ownerSide: OwnerSide;
  dueDate: string;
  originalDueDate: string;
  status: string;
  dependsOnKey: string;
  fieldKey: string;
  fieldLabel: string;
  sortOrder: number;
  applicable: boolean;
};

export type ScheduleInput = {
  shareDate: string;
  goLive: string;
  mainContactName: string;
  technicalContactName: string;
  approverName: string;
  interactOwner: string;
  installerName?: string;
  hasWalkthrough: boolean;
};

const NEXT: Record<string, string[]> = {
  choices: ["validation"],
  sources: ["validation"],
  recordings: ["validation"],
  technical: ["validation"],
  validation: ["scope"],
  scope: ["build"],
  build: ["staging"],
  staging: ["installation"],
  installation: ["qa"],
  qa: ["launch_approval"],
  launch_approval: ["go_live"],
  go_live: ["first_review"],
};

export const TASK_TITLES: Record<string, string> = {
  choices: "Confirm choices, contacts, and launch settings",
  sources: "Approve visitor-safe knowledge sources",
  recordings: "Provide recordings and end screens",
  technical: "Complete technical setup",
  validation: "Validate inputs",
  scope: "Approve scope",
  build: "Build the agent",
  staging: "Prepare staging",
  installation: "Install on the website",
  qa: "End-to-end QA",
  launch_approval: "Launch approval",
  go_live: "Go live",
  first_review: "First 30-day review",
};

export function downstreamKeys(origin: string): string[] {
  const ordered: string[] = [];
  const seen = new Set<string>();
  const queue = [...(NEXT[origin] ?? [])];
  while (queue.length > 0) {
    const key = queue.shift();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    ordered.push(key);
    queue.push(...(NEXT[key] ?? []));
  }
  return ordered;
}

function task(partial: Omit<TaskDraft, "originalDueDate" | "fieldKey" | "fieldLabel"> & { fieldKey?: string; fieldLabel?: string }): TaskDraft {
  return {
    fieldKey: "",
    fieldLabel: "",
    ...partial,
    originalDueDate: partial.dueDate,
  };
}

export function buildInitialTasks(input: ScheduleInput): TaskDraft[] {
  const choicesDue = addBusinessDays(input.shareDate, 2);
  const setupDue = addBusinessDays(input.shareDate, 3);
  const validationDue = addBusinessDays(input.shareDate, 4);
  const scopeDue = addBusinessDays(validationDue, 1);
  const buildDue = addBusinessDays(scopeDue, 5);
  const technicalOwner = input.technicalContactName.trim() || "Unassigned technical contact";
  const approver = input.approverName.trim() || "Unassigned approver";
  const installer = input.installerName?.trim() || "Unassigned installer";
  const main = input.mainContactName.trim() || "Main contact";

  return [
    task({
      key: "choices",
      title: TASK_TITLES.choices,
      detail: "Use cases, agent setup, leads, restrictions, contacts, and the first 30 days.",
      category: "intake",
      ownerName: main,
      ownerSide: "client",
      dueDate: choicesDue,
      status: "open",
      dependsOnKey: "",
      sortOrder: 10,
      applicable: true,
    }),
    task({
      key: "sources",
      title: TASK_TITLES.sources,
      detail: "Share sales call links when you can, then classify each source and approve visitor-safe wording.",
      category: "intake",
      ownerName: main,
      ownerSide: "client",
      dueDate: choicesDue,
      status: "open",
      dependsOnKey: "",
      sortOrder: 20,
      applicable: true,
    }),
    task({
      key: "recordings",
      title: TASK_TITLES.recordings,
      detail: "One recording per walkthrough and the visitor-facing screens. CTA button labels are optional.",
      category: "recording",
      ownerName: main,
      ownerSide: "client",
      dueDate: setupDue,
      status: input.hasWalkthrough ? "open" : "not_applicable",
      dependsOnKey: "",
      sortOrder: 30,
      applicable: input.hasWalkthrough,
    }),
    task({
      key: "technical",
      title: TASK_TITLES.technical,
      detail: "Sandbox access, booking link if needed, CRM or alerts, and installation. No passwords, API keys, or recovery codes.",
      category: "technical",
      ownerName: technicalOwner,
      ownerSide: "technical",
      dueDate: setupDue,
      status: "open",
      dependsOnKey: "",
      sortOrder: 40,
      applicable: true,
    }),
    task({
      key: "validation",
      title: TASK_TITLES.validation,
      detail: "Scheduled on the fourth business day after sharing. It waits until choices, sources, recordings, and technical setup are available.",
      category: "validation",
      ownerName: input.interactOwner,
      ownerSide: "interact",
      dueDate: validationDue,
      status: "open",
      dependsOnKey: "choices,sources,recordings,technical",
      sortOrder: 50,
      applicable: true,
    }),
    task({
      key: "scope",
      title: TASK_TITLES.scope,
      detail: "One business day after validation. Blocking items must be resolved or explicitly deferred.",
      category: "scope",
      ownerName: approver,
      ownerSide: "approver",
      dueDate: scopeDue,
      status: "open",
      dependsOnKey: "validation",
      sortOrder: 60,
      applicable: true,
    }),
    task({
      key: "build",
      title: TASK_TITLES.build,
      detail: "Provisional: five business days after scope approval.",
      category: "build",
      ownerName: input.interactOwner,
      ownerSide: "interact",
      dueDate: buildDue,
      status: "open",
      dependsOnKey: "scope",
      sortOrder: 70,
      applicable: true,
    }),
    task({
      key: "staging",
      title: TASK_TITLES.staging,
      detail: "Provisional, in the same five-business-day build window.",
      category: "build",
      ownerName: input.interactOwner,
      ownerSide: "interact",
      dueDate: buildDue,
      status: "open",
      dependsOnKey: "build",
      sortOrder: 80,
      applicable: true,
    }),
    task({
      key: "installation",
      title: TASK_TITLES.installation,
      detail: "Own owner and date. Proposed three business days before go-live.",
      category: "install",
      ownerName: installer,
      ownerSide: "technical",
      dueDate: addBusinessDays(input.goLive, -3),
      status: "open",
      dependsOnKey: "staging",
      sortOrder: 90,
      applicable: true,
    }),
    task({
      key: "qa",
      title: TASK_TITLES.qa,
      detail: "Own date. Proposed two business days before go-live.",
      category: "qa",
      ownerName: input.interactOwner,
      ownerSide: "interact",
      dueDate: addBusinessDays(input.goLive, -2),
      status: "open",
      dependsOnKey: "installation",
      sortOrder: 100,
      applicable: true,
    }),
    task({
      key: "launch_approval",
      title: TASK_TITLES.launch_approval,
      detail: "Own date. Proposed one business day before go-live.",
      category: "launch",
      ownerName: approver,
      ownerSide: "approver",
      dueDate: addBusinessDays(input.goLive, -1),
      status: "open",
      dependsOnKey: "qa",
      sortOrder: 110,
      applicable: true,
    }),
    task({
      key: "go_live",
      title: TASK_TITLES.go_live,
      detail: "The provisional go-live date.",
      category: "launch",
      ownerName: input.interactOwner,
      ownerSide: "interact",
      dueDate: input.goLive,
      status: "open",
      dependsOnKey: "launch_approval",
      sortOrder: 120,
      applicable: true,
    }),
    task({
      key: "first_review",
      title: TASK_TITLES.first_review,
      detail: "30 calendar days after go-live.",
      category: "review",
      ownerName: input.interactOwner,
      ownerSide: "interact",
      dueDate: addCalendarDays(input.goLive, 30),
      status: "open",
      dependsOnKey: "go_live",
      sortOrder: 130,
      applicable: true,
    }),
  ];
}

export function scheduleWarnings(tasks: Array<Pick<TaskDraft, "key" | "dueDate" | "applicable" | "status">>): string[] {
  const byKey = new Map(tasks.map((item) => [item.key, item]));
  const warnings: string[] = [];
  const goLive = byKey.get("go_live");
  const build = byKey.get("build");
  if (goLive && build && build.dueDate > goLive.dueDate) {
    warnings.push("The proposed build date is after the provisional go-live. Move go-live, or pull build forward and record the reason.");
  }
  const pairs: Array<[string, string]> = [
    ["validation", "scope"],
    ["scope", "build"],
    ["build", "staging"],
    ["staging", "installation"],
    ["installation", "qa"],
    ["qa", "launch_approval"],
    ["launch_approval", "go_live"],
  ];
  for (const [earlier, later] of pairs) {
    const left = byKey.get(earlier);
    const right = byKey.get(later);
    if (!left || !right || !left.applicable || !right.applicable) continue;
    if (left.status === "not_applicable" || right.status === "not_applicable") continue;
    if (left.dueDate > right.dueDate) {
      warnings.push(`${TASK_TITLES[earlier] ?? earlier} is now due after ${TASK_TITLES[later] ?? later}.`);
    }
  }
  return warnings;
}

export type DateChangePlan = {
  updates: Array<{ key: string; dueDate: string }>;
  records: Array<{
    key: string;
    fromDate: string;
    toDate: string;
    reason: string;
    downstream: Array<{ key: string; fromDate: string; toDate: string }>;
  }>;
  affected: Array<{ key: string; fromDate: string; toDate: string; moved: boolean }>;
};

const DONE = new Set(["done"]);

export function planDateChange(
  tasks: TaskDraft[],
  key: string,
  newDate: string,
  options: { shiftDownstream: boolean; reason: string },
): DateChangePlan {
  const current = tasks.find((item) => item.key === key);
  if (!current) throw new Error(`Unknown task ${key}`);
  if (current.dueDate === newDate) {
    return { updates: [], records: [], affected: [] };
  }
  const delta = businessDayDelta(current.dueDate, newDate);
  const updates: DateChangePlan["updates"] = [{ key, dueDate: newDate }];
  const affected: DateChangePlan["affected"] = [];
  const chain = downstreamKeys(key);

  if (options.shiftDownstream && delta !== 0) {
    const moved = new Map<string, string>([[key, newDate]]);
    for (const childKey of chain) {
      if (childKey === "first_review") continue;
      const child = tasks.find((item) => item.key === childKey);
      if (!child || DONE.has(child.status)) continue;
      const shifted = shiftBusinessDays(child.dueDate, delta);
      if (shifted === child.dueDate) continue;
      updates.push({ key: childKey, dueDate: shifted });
      moved.set(childKey, shifted);
      affected.push({ key: childKey, fromDate: child.dueDate, toDate: shifted, moved: true });
    }
    const goLiveDate = moved.get("go_live") ?? tasks.find((item) => item.key === "go_live")?.dueDate;
    const review = tasks.find((item) => item.key === "first_review");
    if (goLiveDate && review && !DONE.has(review.status) && (moved.has("go_live") || key === "go_live")) {
      const reviewDue = addCalendarDays(goLiveDate, 30);
      if (reviewDue !== review.dueDate) {
        updates.push({ key: "first_review", dueDate: reviewDue });
        affected.push({ key: "first_review", fromDate: review.dueDate, toDate: reviewDue, moved: true });
      }
    }
  } else {
    for (const childKey of chain) {
      const child = tasks.find((item) => item.key === childKey);
      if (!child) continue;
      affected.push({
        key: childKey,
        fromDate: child.dueDate,
        toDate: child.dueDate,
        moved: false,
      });
    }
  }

  const downstream = affected.filter((item) => item.moved).map((item) => ({
    key: item.key,
    fromDate: item.fromDate,
    toDate: item.toDate,
  }));
  const records: DateChangePlan["records"] = [
    { key, fromDate: current.dueDate, toDate: newDate, reason: options.reason, downstream },
  ];
  for (const item of affected.filter((entry) => entry.moved)) {
    records.push({
      key: item.key,
      fromDate: item.fromDate,
      toDate: item.toDate,
      reason: `Shifted because ${TASK_TITLES[key] ?? key} moved. ${options.reason}`,
      downstream: [],
    });
  }
  return { updates, records, affected };
}

export function buildWindow(approvalDate: string): { build: string; staging: string } {
  const due = addBusinessDays(approvalDate, 5);
  return { build: due, staging: due };
}

export type MilestoneState = {
  id: string;
  label: string;
  state: "done" | "current" | "upcoming";
};

const MILESTONE_DEFS = [
  { id: "choices", label: "Choices", keys: ["choices", "sources"] },
  { id: "setup", label: "Recordings & setup", keys: ["recordings", "technical"] },
  { id: "validation", label: "Validation", keys: ["validation"] },
  { id: "scope", label: "Scope", keys: ["scope"] },
  { id: "build", label: "Build", keys: ["build", "staging"] },
  { id: "launch", label: "Launch", keys: ["installation", "qa", "launch_approval", "go_live"] },
];

function milestoneDone(tasks: TaskDraft[], keys: string[]): boolean {
  const relevant = tasks.filter((task) => keys.includes(task.key));
  if (relevant.length === 0) return false;
  return relevant.every((task) => !task.applicable || task.status === "done" || task.status === "not_applicable" || task.status === "deferred");
}

export function milestoneStates(tasks: TaskDraft[]): MilestoneState[] {
  let currentSet = false;
  return MILESTONE_DEFS.map((definition) => {
    if (milestoneDone(tasks, definition.keys)) {
      return { id: definition.id, label: definition.label, state: "done" as const };
    }
    if (!currentSet) {
      currentSet = true;
      return { id: definition.id, label: definition.label, state: "current" as const };
    }
    return { id: definition.id, label: definition.label, state: "upcoming" as const };
  });
}

export function nextOpenTask<T extends Pick<TaskDraft, "key" | "dueDate" | "status" | "applicable" | "sortOrder">>(tasks: T[]): T | null {
  const open = tasks
    .filter((task) => task.applicable && (task.status === "open" || task.status === "in_progress" || task.status === "blocked"))
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.sortOrder - b.sortOrder);
  return open[0] ?? null;
}

export function correctionDue(requestDate: string): string {
  return addBusinessDays(requestDate, 1);
}

export function buildCorrectionTask(input: {
  id: string;
  fieldKey: string;
  fieldLabel: string;
  message: string;
  ownerName: string;
  ownerSide: OwnerSide;
  dueDate: string;
  sortOrder: number;
}): TaskDraft {
  return {
    key: `correction:${input.id}`,
    title: `Correction: ${input.fieldLabel}`,
    detail: input.message,
    category: "correction",
    ownerName: input.ownerName,
    ownerSide: input.ownerSide,
    dueDate: input.dueDate,
    originalDueDate: input.dueDate,
    status: "open",
    dependsOnKey: "",
    fieldKey: input.fieldKey,
    fieldLabel: input.fieldLabel,
    sortOrder: input.sortOrder,
    applicable: true,
  };
}

export function syncRecordingApplicability<T extends Pick<TaskDraft, "key" | "status" | "applicable">>(
  tasks: T[],
  hasWalkthrough: boolean,
): T[] {
  return tasks.map((item) => {
    if (item.key !== "recordings") return item;
    if (!hasWalkthrough) {
      return { ...item, applicable: false, status: item.status === "done" ? "done" : "not_applicable" };
    }
    if (item.status === "not_applicable") {
      return { ...item, applicable: true, status: "open" };
    }
    return { ...item, applicable: true };
  });
}
