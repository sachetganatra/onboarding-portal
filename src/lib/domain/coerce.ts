import { ZodError, type ZodIssue } from "zod";
import { intakeSchema, technicalSchema, type IntakeDocument, type TechnicalDocument } from "./schema";

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function coercePendingDue(value: unknown): string | null {
  if (value == null || value === "") return null;
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  return null;
}

function coerceTracked(value: unknown): unknown {
  if (!isRecord(value)) return value;
  const next = { ...value };
  if (!("status" in next) || next.status == null || next.status === "") next.status = "answer";
  if (!("value" in next)) next.value = null;
  if (!("pendingOwner" in next) || next.pendingOwner === "") next.pendingOwner = null;
  next.pendingDue = coercePendingDue(next.pendingDue);
  if (next.status === "pending" && typeof next.pendingOwner !== "string") next.pendingOwner = "";
  return next;
}

function walk(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(walk);
  if (!isRecord(value)) return value;
  const keys = Object.keys(value);
  const looksTracked =
    keys.includes("status") && keys.includes("value") && (keys.includes("pendingDue") || keys.includes("pendingOwner"));
  if (looksTracked) return coerceTracked(value);
  const next: Record<string, unknown> = {};
  for (const [key, child] of Object.entries(value)) next[key] = walk(child);
  return next;
}

function clampIntake(raw: Record<string, unknown>): Record<string, unknown> {
  const doc: Record<string, unknown> = { ...raw, version: 1 };
  if (isRecord(doc.useCases) && Array.isArray(doc.useCases.experiences)) {
    doc.useCases = { ...doc.useCases, experiences: doc.useCases.experiences.slice(0, 12) };
  }
  if (isRecord(doc.recordings) && Array.isArray(doc.recordings.items)) {
    doc.recordings = { ...doc.recordings, items: doc.recordings.items.slice(0, 12) };
  }
  if (isRecord(doc.knowledge) && Array.isArray(doc.knowledge.sources)) {
    doc.knowledge = { ...doc.knowledge, sources: doc.knowledge.sources.slice(0, 30) };
  }
  return doc;
}

function formatIssues(issues: ZodIssue[]): string {
  const first = issues[0];
  if (!first) return "Those answers were not in a savable shape.";
  const path = first.path.length ? first.path.join(".") : "answers";
  return `${path}: ${first.message}`;
}

export function coerceIntakeDocument(raw: unknown): IntakeDocument {
  if (!isRecord(raw)) throw new ZodError([{ code: "custom", message: "Expected an object", path: [] }]);
  const prepared = clampIntake(walk(raw) as Record<string, unknown>);
  const parsed = intakeSchema.safeParse(prepared);
  if (!parsed.success) throw parsed.error;
  return parsed.data;
}

export function coerceTechnicalDocument(raw: unknown): TechnicalDocument {
  if (!isRecord(raw)) throw new ZodError([{ code: "custom", message: "Expected an object", path: [] }]);
  const prepared = walk({ ...raw, version: 1 });
  const parsed = technicalSchema.safeParse(prepared);
  if (!parsed.success) throw parsed.error;
  return parsed.data;
}

export function describeParseFailure(error: unknown): string {
  if (error instanceof ZodError) return formatIssues(error.issues);
  if (error instanceof Error && error.message) return error.message;
  return "Those answers were not in a savable shape.";
}
