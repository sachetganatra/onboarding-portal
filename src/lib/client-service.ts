import { Prisma } from "@prisma/client";
import { REVIEW_CHECKS } from "./checks";
import { addCalendarDays, isIsoDate, todayIso } from "./dates";
import { prisma } from "./db";
import {
  buildCorrectionTask,
  buildInitialTasks,
  buildWindow,
  canApproveScope,
  canSubmit,
  coerceIntakeDocument,
  coerceTechnicalDocument,
  describeParseFailure,
  emptyIntake,
  emptyTechnical,
  findSecrets,
  normalizeIntake,
  parseIntake,
  parseTechnical,
  planDateChange,
  releaseBlockers,
  secretMessage,
  syncClientProgressTasks,
  syncRecordingApplicability,
  walkthroughs,
  type IntakeDocument,
  type PortalSnapshot,
  type TaskDraft,
  type TechnicalDocument,
} from "./domain";
import { PortalError } from "./portal-error";
import { newToken } from "./tokens";
import { assertAllowedUpload, uploadLimits } from "./uploads";

export { PortalError };

const clientInclude = {
  tasks: { orderBy: { sortOrder: "asc" as const } },
  dateChanges: { orderBy: { createdAt: "desc" as const } },
  checks: { orderBy: { key: "asc" as const } },
  approvals: { orderBy: { createdAt: "desc" as const } },
} satisfies Prisma.ClientInclude;

export type FullClient = Prisma.ClientGetPayload<{ include: typeof clientInclude }>;

function json(value: unknown): Prisma.InputJsonValue {
  return value as Prisma.InputJsonValue;
}

function assertNoSecrets(value: unknown) {
  const hits = findSecrets(value);
  if (hits.length) throw new PortalError(secretMessage(hits), 422);
}

export function normalizeWebsite(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) throw new PortalError("Enter a website.");
  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  let url: URL;
  try {
    url = new URL(withProtocol);
  } catch {
    throw new PortalError("Enter a website like https://example.com.");
  }
  if (!url.hostname.includes(".")) throw new PortalError("Enter a website like https://example.com.");
  const path = url.pathname === "/" ? "" : url.pathname.replace(/\/$/, "");
  return `${url.origin}${path}`;
}

function cleanEmail(value: string): string {
  return value.trim().toLowerCase();
}

function assertEmail(value: string, label: string) {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) throw new PortalError(`Enter a valid email for the ${label}.`);
}

export type CreateLaunchInput = {
  companyName: string;
  website: string;
  mainContactName: string;
  mainContactEmail: string;
  mainContactRole?: string;
  technicalContactName?: string;
  technicalContactEmail?: string;
  approverName?: string;
  approverEmail?: string;
  interactOwner: string;
  intakeStartDate: string;
  provisionalGoLive: string;
};

export async function createLaunch(input: CreateLaunchInput): Promise<FullClient> {
  assertNoSecrets(input);
  const companyName = input.companyName.trim();
  const mainContactName = input.mainContactName.trim();
  const mainContactEmail = cleanEmail(input.mainContactEmail);
  const interactOwner = input.interactOwner.trim();
  if (!companyName) throw new PortalError("Enter the company name.");
  if (!mainContactName) throw new PortalError("Enter the main contact name.");
  assertEmail(mainContactEmail, "main contact");
  if (!interactOwner) throw new PortalError("Enter the Interact AI owner.");
  if (!isIsoDate(input.intakeStartDate) || !isIsoDate(input.provisionalGoLive)) {
    throw new PortalError("Enter the intake start and the provisional go-live as dates.");
  }
  if (input.provisionalGoLive < input.intakeStartDate) {
    throw new PortalError("The provisional go-live needs to be on or after the intake start.");
  }
  const technicalContactEmail = input.technicalContactEmail?.trim() ? cleanEmail(input.technicalContactEmail) : "";
  const approverEmail = input.approverEmail?.trim() ? cleanEmail(input.approverEmail) : "";
  if (technicalContactEmail) assertEmail(technicalContactEmail, "technical contact");
  if (approverEmail) assertEmail(approverEmail, "approver");
  const website = normalizeWebsite(input.website);
  const main = { name: mainContactName, email: mainContactEmail, role: input.mainContactRole?.trim() ?? "" };
  const technical = input.technicalContactName?.trim()
    ? { name: input.technicalContactName.trim(), email: technicalContactEmail, role: "" }
    : null;
  const approver = input.approverName?.trim()
    ? { name: input.approverName.trim(), email: approverEmail, role: "" }
    : null;
  const intake = normalizeIntake(
    emptyIntake({
      website,
      main,
      technical,
      approver,
    }),
  );
  const technicalDoc = emptyTechnical();
  const tasks = buildInitialTasks({
    shareDate: input.intakeStartDate,
    goLive: input.provisionalGoLive,
    mainContactName,
    technicalContactName: technical?.name ?? "",
    approverName: approver?.name ?? "",
    interactOwner,
    hasWalkthrough: walkthroughs(intake).length > 0,
  });

  const created = await prisma.client.create({
    data: {
      companyName,
      website,
      mainContactName,
      mainContactEmail,
      mainContactRole: main.role,
      technicalContactName: technical?.name ?? "",
      technicalContactEmail: technical?.email ?? "",
      approverName: approver?.name ?? "",
      approverEmail: approver?.email ?? "",
      interactOwner,
      intakeStartDate: input.intakeStartDate,
      provisionalGoLive: input.provisionalGoLive,
      intake: json(intake),
      technical: json(technicalDoc),
      intakeToken: newToken(),
      technicalToken: newToken(),
      previewToken: newToken(),
      tasks: { create: tasks },
      checks: {
        create: REVIEW_CHECKS.map((check) => ({
          key: check.key,
          label: check.label,
          groupName: check.groupName,
          help: check.help,
        })),
      },
    },
    include: clientInclude,
  });
  return created;
}

export async function getClient(id: string): Promise<FullClient | null> {
  return prisma.client.findUnique({ where: { id }, include: clientInclude });
}

export async function listClients(): Promise<FullClient[]> {
  return prisma.client.findMany({ include: clientInclude, orderBy: { updatedAt: "desc" } });
}

export async function getByIntakeToken(token: string): Promise<FullClient | null> {
  return prisma.client.findUnique({ where: { intakeToken: token }, include: clientInclude });
}

export async function getByTechnicalToken(token: string): Promise<FullClient | null> {
  return prisma.client.findUnique({ where: { technicalToken: token }, include: clientInclude });
}

export async function getByPreviewToken(token: string): Promise<FullClient | null> {
  return prisma.client.findUnique({ where: { previewToken: token }, include: clientInclude });
}

export function toDraft(task: FullClient["tasks"][number]): TaskDraft {
  return {
    key: task.key,
    title: task.title,
    detail: task.detail,
    category: task.category,
    ownerName: task.ownerName,
    ownerSide: task.ownerSide as TaskDraft["ownerSide"],
    dueDate: task.dueDate,
    originalDueDate: task.originalDueDate,
    status: task.status,
    dependsOnKey: task.dependsOnKey,
    fieldKey: task.fieldKey,
    fieldLabel: task.fieldLabel,
    sortOrder: task.sortOrder,
    applicable: task.applicable,
  };
}

export function snapshotOf(client: FullClient, intake = readIntake(client), technical = readTechnical(client)): PortalSnapshot {
  return {
    intake,
    technical,
    tasks: client.tasks.map((task) => ({
      key: task.key,
      status: task.status,
      applicable: task.applicable,
      fieldKey: task.fieldKey,
    })),
    checks: client.checks.map((check) => ({ key: check.key, status: check.status })),
  };
}

export function readIntake(client: { intake: Prisma.JsonValue }): IntakeDocument {
  return parseIntake(client.intake);
}

export function readTechnical(client: { technical: Prisma.JsonValue }): TechnicalDocument {
  return parseTechnical(client.technical);
}

function contactColumns(intake: IntakeDocument) {
  const main = intake.contacts.main.value;
  const technical = intake.contacts.technical.value;
  const approver = intake.contacts.approver.value;
  return {
    mainContactName: main?.name?.trim() || "",
    mainContactEmail: main?.email?.trim().toLowerCase() || "",
    mainContactRole: main?.role?.trim() || "",
    technicalSameAsMain: intake.contacts.technicalSameAsMain,
    technicalContactName: technical?.name?.trim() || "",
    technicalContactEmail: technical?.email?.trim().toLowerCase() || "",
    technicalContactRole: technical?.role?.trim() || "",
    approverSameAsMain: intake.contacts.approverSameAsMain,
    approverName: approver?.name?.trim() || "",
    approverEmail: approver?.email?.trim().toLowerCase() || "",
    approverRole: approver?.role?.trim() || "",
  };
}

async function markScopeStale(client: FullClient) {
  if (!client.scopeApprovedAt || client.liveAt) return {};
  return {
    scopeStale: true,
    approvedForBuildAt: null,
    readyToLaunchAt: null,
  };
}

export async function saveIntakeDocument(clientId: string, raw: unknown): Promise<IntakeDocument> {
  assertNoSecrets(raw);
  const client = await prisma.client.findUnique({ where: { id: clientId }, include: clientInclude });
  if (!client) throw new PortalError("This launch no longer exists.", 404);
  let intake: IntakeDocument;
  try {
    intake = normalizeIntake(coerceIntakeDocument(raw));
  } catch (error) {
    throw new PortalError(describeParseFailure(error));
  }
  const technical = readTechnical(client);
  const recordingSynced = syncRecordingApplicability(client.tasks.map(toDraft), walkthroughs(intake).length > 0);
  const progress = syncClientProgressTasks(snapshotOf(client, intake, technical), recordingSynced);
  const columns = contactColumns(intake);
  const stale = await markScopeStale(client);
  await prisma.$transaction(async (tx) => {
    await tx.client.update({
      where: { id: clientId },
      data: { intake: json(intake), ...columns, ...stale },
    });
    for (const task of progress) {
      const current = client.tasks.find((item) => item.key === task.key);
      if (!current) continue;
      if (current.applicable === task.applicable && current.status === task.status) continue;
      await tx.task.update({
        where: { id: current.id },
        data: { applicable: task.applicable, status: task.status },
      });
    }
    await refreshOwners(tx, client, {
      main: columns.mainContactName,
      technical: columns.technicalContactName,
      approver: columns.approverName,
      installer: technical.installation.installer.value?.trim() || "",
    });
  });
  return intake;
}

export async function saveLaunchBasics(
  clientId: string,
  input: { companyName: string; provisionalGoLive: string },
): Promise<{ companyName: string; provisionalGoLive: string }> {
  const companyName = input.companyName.trim();
  if (!companyName) throw new PortalError("Enter the company name.");
  if (!isIsoDate(input.provisionalGoLive)) throw new PortalError("Choose a launch date.");
  const client = await prisma.client.findUnique({ where: { id: clientId }, include: clientInclude });
  if (!client) throw new PortalError("This launch no longer exists.", 404);
  if (input.provisionalGoLive < client.intakeStartDate) {
    throw new PortalError("The launch date has to be on or after the intake start.");
  }
  const goLive = client.tasks.find((task) => task.key === "go_live");
  const review = client.tasks.find((task) => task.key === "first_review");
  const reviewDue = addCalendarDays(input.provisionalGoLive, 30);
  await prisma.$transaction(async (tx) => {
    await tx.client.update({
      where: { id: clientId },
      data: { companyName, provisionalGoLive: input.provisionalGoLive },
    });
    if (goLive && goLive.dueDate !== input.provisionalGoLive) {
      await tx.task.update({ where: { id: goLive.id }, data: { dueDate: input.provisionalGoLive } });
      await tx.dateChange.create({
        data: {
          clientId,
          taskId: goLive.id,
          fromDate: goLive.dueDate,
          toDate: input.provisionalGoLive,
          reason: "Launch date updated from the client form",
          changedBy: client.mainContactName || "Client",
          downstream: [],
        },
      });
    }
    if (review && review.dueDate !== reviewDue) {
      await tx.task.update({ where: { id: review.id }, data: { dueDate: reviewDue } });
    }
  });
  return { companyName, provisionalGoLive: input.provisionalGoLive };
}

export async function saveTechnicalDocument(clientId: string, raw: unknown): Promise<TechnicalDocument> {
  assertNoSecrets(raw);
  const client = await prisma.client.findUnique({ where: { id: clientId }, include: clientInclude });
  if (!client) throw new PortalError("This launch no longer exists.", 404);
  let technical: TechnicalDocument;
  try {
    technical = coerceTechnicalDocument(raw);
  } catch (error) {
    throw new PortalError(describeParseFailure(error));
  }
  const intake = readIntake(client);
  const progress = syncClientProgressTasks(snapshotOf(client, intake, technical), client.tasks.map(toDraft));
  const stale = await markScopeStale(client);
  const installer = technical.installation.installer.value?.trim() || "";
  await prisma.$transaction(async (tx) => {
    await tx.client.update({
      where: { id: clientId },
      data: { technical: json(technical), ...stale },
    });
    for (const task of progress) {
      const current = client.tasks.find((item) => item.key === task.key);
      if (!current) continue;
      if (current.applicable === task.applicable && current.status === task.status) continue;
      await tx.task.update({
        where: { id: current.id },
        data: { applicable: task.applicable, status: task.status },
      });
    }
    await refreshOwners(tx, client, {
      main: client.mainContactName,
      technical: client.technicalContactName,
      approver: client.approverName,
      installer,
    });
  });
  return technical;
}

async function refreshOwners(
  tx: Prisma.TransactionClient,
  client: FullClient,
  names: { main: string; technical: string; approver: string; installer: string },
) {
  const previousInstaller = readTechnical(client).installation.installer.value?.trim() || "";
  for (const task of client.tasks) {
    let owner = task.ownerName;
    if (task.ownerSide === "client" && names.main && (owner === client.mainContactName || owner === "Main contact")) {
      owner = names.main;
    }
    if (task.key === "technical" && names.technical && (owner === client.technicalContactName || owner === "Unassigned technical contact")) {
      owner = names.technical;
    }
    if ((task.key === "scope" || task.key === "launch_approval") && names.approver && (owner === client.approverName || owner === "Unassigned approver")) {
      owner = names.approver;
    }
    if (task.key === "installation" && names.installer && (owner === previousInstaller || owner === "Unassigned installer")) {
      owner = names.installer;
    }
    if (owner !== task.ownerName) {
      await tx.task.update({ where: { id: task.id }, data: { ownerName: owner } });
    }
  }
}

export async function submitIntake(clientId: string, submittedBy: string) {
  const client = await getClient(clientId);
  if (!client) throw new PortalError("This launch no longer exists.", 404);
  const snapshot = snapshotOf(client);
  const decision = canSubmit(snapshot);
  if (!decision.ok) {
    throw new PortalError(decision.blockers[0]?.message ?? "Acknowledge the tour before submitting.");
  }
  const progress = syncClientProgressTasks(snapshot, client.tasks.map(toDraft));
  await prisma.$transaction(async (tx) => {
    await tx.client.update({
      where: { id: clientId },
      data: { submittedAt: new Date(), submittedBy: submittedBy.trim() || client.mainContactName },
    });
    for (const task of progress) {
      const current = client.tasks.find((item) => item.key === task.key);
      if (!current) continue;
      if (current.applicable === task.applicable && current.status === task.status) continue;
      await tx.task.update({
        where: { id: current.id },
        data: { applicable: task.applicable, status: task.status },
      });
    }
  });
}

/** Bring choices/sources/recordings/technical in line with the saved answers (e.g. after an older submit). */
export async function reconcileClientProgress(clientId: string): Promise<FullClient | null> {
  const client = await getClient(clientId);
  if (!client) return null;
  const snapshot = snapshotOf(client);
  const recordingSynced = syncRecordingApplicability(client.tasks.map(toDraft), walkthroughs(snapshot.intake).length > 0);
  const progress = syncClientProgressTasks(snapshot, recordingSynced);
  const changes = progress.filter((task) => {
    const current = client.tasks.find((item) => item.key === task.key);
    return current && (current.applicable !== task.applicable || current.status !== task.status);
  });
  if (changes.length === 0) return client;
  await prisma.$transaction(async (tx) => {
    for (const task of changes) {
      const current = client.tasks.find((item) => item.key === task.key);
      if (!current) continue;
      await tx.task.update({
        where: { id: current.id },
        data: { applicable: task.applicable, status: task.status },
      });
    }
  });
  return getClient(clientId);
}

export async function updateTask(input: {
  clientId: string;
  key: string;
  ownerName: string;
  status: string;
  dueDate: string;
  reason: string;
  shiftDownstream: boolean;
  changedBy: string;
}) {
  const allowed = new Set(["open", "in_progress", "done", "deferred", "blocked", "not_applicable"]);
  if (!allowed.has(input.status)) throw new PortalError("Choose a valid status.");
  if (!isIsoDate(input.dueDate)) throw new PortalError("Enter a valid due date.");
  assertNoSecrets(input);
  const client = await getClient(input.clientId);
  if (!client) throw new PortalError("This launch no longer exists.", 404);
  const current = client.tasks.find((task) => task.key === input.key);
  if (!current) throw new PortalError("That task was not found.", 404);
  const dateChanged = current.dueDate !== input.dueDate;
  if (dateChanged && input.reason.trim().length < 3) {
    throw new PortalError("Add a short reason for the date change. The original date is kept.");
  }
  const drafts = client.tasks.map(toDraft);
  const plan = dateChanged
    ? planDateChange(drafts, input.key, input.dueDate, {
        shiftDownstream: input.shiftDownstream,
        reason: input.reason.trim(),
      })
    : { updates: [], records: [], affected: [] };

  await prisma.$transaction(async (tx) => {
    await tx.task.update({
      where: { id: current.id },
      data: {
        ownerName: input.ownerName.trim() || current.ownerName,
        status: input.status,
        applicable: input.status !== "not_applicable",
        dueDate: input.dueDate,
      },
    });
    for (const update of plan.updates) {
      if (update.key === input.key) continue;
      await tx.task.update({
        where: { clientId_key: { clientId: input.clientId, key: update.key } },
        data: { dueDate: update.dueDate },
      });
    }
    for (const record of plan.records) {
      const task = client.tasks.find((item) => item.key === record.key);
      if (!task) continue;
      await tx.dateChange.create({
        data: {
          clientId: input.clientId,
          taskId: task.id,
          fromDate: record.fromDate,
          toDate: record.toDate,
          reason: record.reason,
          changedBy: input.changedBy,
          downstream: json(record.downstream),
        },
      });
    }
    if (input.key === "go_live") {
      await tx.client.update({ where: { id: input.clientId }, data: {} });
    }
  });
  return plan;
}

export async function requestCorrection(input: {
  clientId: string;
  fieldKey: string;
  fieldLabel: string;
  message: string;
  ownerName: string;
  dueDate: string;
}) {
  if (input.message.trim().length < 3) throw new PortalError("Describe what needs to change.");
  if (!isIsoDate(input.dueDate)) throw new PortalError("Enter a due date for the correction.");
  assertNoSecrets(input);
  const client = await getClient(input.clientId);
  if (!client) throw new PortalError("This launch no longer exists.", 404);
  const draft = buildCorrectionTask({
    id: newToken().slice(0, 10),
    fieldKey: input.fieldKey,
    fieldLabel: input.fieldLabel,
    message: input.message.trim(),
    ownerName: input.ownerName.trim() || client.mainContactName || "Main contact",
    ownerSide: "client",
    dueDate: input.dueDate,
    sortOrder: 200 + client.tasks.filter((task) => task.key.startsWith("correction:")).length,
  });
  await prisma.task.create({ data: { clientId: input.clientId, ...draft } });
  return draft;
}

export async function flagSourceConflict(input: {
  clientId: string;
  sourceId: string;
  againstSourceId: string;
  message: string;
  ownerName: string;
  dueDate: string;
}) {
  const client = await getClient(input.clientId);
  if (!client) throw new PortalError("This launch no longer exists.", 404);
  const intake = readIntake(client);
  const source = intake.knowledge.sources.find((item) => item.id === input.sourceId);
  if (!source) throw new PortalError("That source was not found.");
  source.conflict = {
    message: input.message.trim(),
    againstSourceId: input.againstSourceId || null,
  };
  await saveIntakeDocument(input.clientId, intake);
  const label = source.label.value?.trim() || "Knowledge source";
  await requestCorrection({
    clientId: input.clientId,
    fieldKey: `knowledge.${source.id}.excerpt`,
    fieldLabel: label,
    message: input.message.trim() || `${label} conflicts with another source.`,
    ownerName: input.ownerName,
    dueDate: input.dueDate,
  });
}

export async function setCheck(input: { clientId: string; key: string; status: string; note: string; checkedBy: string }) {
  const allowed = new Set(["unverified", "passed", "failed", "not_applicable"]);
  if (!allowed.has(input.status)) throw new PortalError("Choose a check result.");
  assertNoSecrets(input.note);
  const updated = await prisma.reviewCheck.updateMany({
    where: { clientId: input.clientId, key: input.key },
    data: {
      status: input.status,
      note: input.note.trim(),
      checkedBy: input.checkedBy,
      checkedAt: new Date(),
    },
  });
  if (!updated.count) throw new PortalError("That check was not found.", 404);
}

function scopeSnapshot(client: FullClient) {
  return {
    intake: readIntake(client),
    technical: readTechnical(client),
    tasks: client.tasks.map((task) => ({
      key: task.key,
      title: task.title,
      status: task.status,
      dueDate: task.dueDate,
      ownerName: task.ownerName,
    })),
    checks: client.checks.map((check) => ({ key: check.key, status: check.status })),
    approvedAt: new Date().toISOString(),
  };
}

export async function approveScope(clientId: string, approver: string) {
  const client = await getClient(clientId);
  if (!client) throw new PortalError("This launch no longer exists.", 404);
  const name = approver.trim() || client.approverName;
  if (!name) throw new PortalError("Name the approver. Scope approval is separate from the intake submit.");
  const decision = canApproveScope(snapshotOf(client));
  if (!decision.ok) {
    throw new PortalError(decision.blockers[0]?.message ?? "Blocking items are still open.");
  }
  const snapshot = scopeSnapshot(client);
  const today = todayIso();
  const window = buildWindow(today);
  const buildTask = client.tasks.find((task) => task.key === "build");
  const stagingTask = client.tasks.find((task) => task.key === "staging");
  const buildTouched = client.dateChanges.some((change) => change.taskId === buildTask?.id);
  const stagingTouched = client.dateChanges.some((change) => change.taskId === stagingTask?.id);

  await prisma.$transaction(async (tx) => {
    await tx.client.update({
      where: { id: clientId },
      data: {
        scopeApprovedAt: new Date(),
        scopeApprovedBy: name,
        approvedScope: json(snapshot),
        scopeStale: false,
      },
    });
    await tx.approval.create({
      data: {
        clientId,
        kind: "scope",
        approver: name,
        snapshot: json(snapshot),
        note: "Approved scope saved with the approver and timestamp.",
      },
    });
    await tx.task.updateMany({
      where: {
        clientId,
        key: { in: ["choices", "sources", "recordings", "technical", "validation", "scope"] },
        status: { in: ["open", "in_progress", "blocked"] },
      },
      data: { status: "done" },
    });
    if (buildTask && !buildTouched && buildTask.dueDate !== window.build) {
      await tx.task.update({ where: { id: buildTask.id }, data: { dueDate: window.build } });
      await tx.dateChange.create({
        data: {
          clientId,
          taskId: buildTask.id,
          fromDate: buildTask.dueDate,
          toDate: window.build,
          reason: "Scope approved — build window starts",
          changedBy: name,
          downstream: json([]),
        },
      });
    }
    if (stagingTask && !stagingTouched && stagingTask.dueDate !== window.staging) {
      await tx.task.update({ where: { id: stagingTask.id }, data: { dueDate: window.staging } });
      await tx.dateChange.create({
        data: {
          clientId,
          taskId: stagingTask.id,
          fromDate: stagingTask.dueDate,
          toDate: window.staging,
          reason: "Scope approved — staging stays in the build window",
          changedBy: name,
          downstream: json([]),
        },
      });
    }
  });
}

export async function markApprovedForBuild(clientId: string, actor: string) {
  const client = await getClient(clientId);
  if (!client) throw new PortalError("This launch no longer exists.", 404);
  if (!client.scopeApprovedAt || client.scopeStale) {
    throw new PortalError("Approve the current scope before marking this approved for build.");
  }
  await prisma.$transaction([
    prisma.client.update({ where: { id: clientId }, data: { approvedForBuildAt: new Date() } }),
    prisma.approval.create({ data: { clientId, kind: "build", approver: actor, note: "Approved for build." } }),
  ]);
}

export async function markReadyToLaunch(clientId: string, actor: string) {
  const client = await getClient(clientId);
  if (!client) throw new PortalError("This launch no longer exists.", 404);
  if (!client.approvedForBuildAt || client.scopeStale) {
    throw new PortalError("Mark the launch approved for build before it can be ready to launch.");
  }
  const blockers = releaseBlockers(snapshotOf(client));
  if (blockers.length) throw new PortalError(blockers[0].message);
  await prisma.$transaction([
    prisma.client.update({ where: { id: clientId }, data: { readyToLaunchAt: new Date() } }),
    prisma.approval.create({ data: { clientId, kind: "ready", approver: actor, note: "Ready to launch." } }),
  ]);
}

export async function markLive(clientId: string, actor: string) {
  const client = await getClient(clientId);
  if (!client) throw new PortalError("This launch no longer exists.", 404);
  if (!client.readyToLaunchAt) throw new PortalError("The launch is not ready to launch yet.");
  const approval = client.tasks.find((task) => task.key === "launch_approval");
  if (approval && approval.status !== "done" && approval.status !== "not_applicable" && approval.status !== "deferred") {
    throw new PortalError("Mark launch approval done before going live.");
  }
  await prisma.$transaction([
    prisma.client.update({ where: { id: clientId }, data: { liveAt: new Date() } }),
    prisma.task.updateMany({ where: { clientId, key: "go_live" }, data: { status: "done" } }),
    prisma.approval.create({ data: { clientId, kind: "live", approver: actor, note: "Marked live." } }),
  ]);
}

export async function saveAsset(input: { clientId: string; key: string; fileName: string; mimeType: string; bytes: Uint8Array }) {
  const mimeType = assertAllowedUpload(input);
  assertNoSecrets(input.fileName);
  const bytes = new Uint8Array(input.bytes);
  const existing = await prisma.asset.findUnique({
    where: { clientId_key: { clientId: input.clientId, key: input.key } },
    select: { id: true },
  });
  const stats = await prisma.$queryRaw<Array<{ count: bigint; total: bigint }>>`
    SELECT COUNT(*)::bigint AS count,
           COALESCE(SUM(octet_length(bytes)), 0)::bigint AS total
    FROM "Asset"
    WHERE "clientId" = ${input.clientId}
      AND (${existing?.id ?? null}::text IS NULL OR "id" <> ${existing?.id ?? ""})
  `;
  const count = Number(stats[0]?.count ?? 0);
  const used = Number(stats[0]?.total ?? 0);
  if (!existing && count >= uploadLimits.maxAssetsPerClient) {
    throw new PortalError(`This launch already has ${uploadLimits.maxAssetsPerClient} files. Remove one or paste a link instead.`);
  }
  if (used + bytes.byteLength > uploadLimits.maxTotalBytesPerClient) {
    throw new PortalError("This launch is over the 20 MB upload limit. Remove a file or paste a link instead.");
  }
  await prisma.asset.upsert({
    where: { clientId_key: { clientId: input.clientId, key: input.key } },
    create: {
      clientId: input.clientId,
      key: input.key,
      fileName: input.fileName,
      mimeType,
      bytes,
    },
    update: { fileName: input.fileName, mimeType, bytes },
  });
}

export async function readAsset(clientId: string, key: string) {
  return prisma.asset.findUnique({ where: { clientId_key: { clientId, key } } });
}
