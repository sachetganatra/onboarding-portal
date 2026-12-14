import { todayIso } from "./dates";
import { nextOpenTask, type OwnerSide, type TaskDraft } from "./domain/timeline";

export type StageId =
  | "live"
  | "ready_to_launch"
  | "approved_for_build"
  | "scope_approved"
  | "ready_for_review"
  | "intake";

export function deriveStage(input: {
  liveAt: Date | string | null;
  readyToLaunchAt: Date | string | null;
  approvedForBuildAt: Date | string | null;
  scopeApprovedAt: Date | string | null;
  scopeStale: boolean;
  submittedAt: Date | string | null;
}): { id: StageId; label: string } {
  if (input.liveAt) return { id: "live", label: "Live" };
  if (input.scopeStale && input.submittedAt) return { id: "ready_for_review", label: "Ready for review" };
  if (input.readyToLaunchAt && !input.scopeStale) return { id: "ready_to_launch", label: "Ready to launch" };
  if (input.approvedForBuildAt && !input.scopeStale) return { id: "approved_for_build", label: "Approved for build" };
  if (input.scopeApprovedAt && !input.scopeStale) return { id: "scope_approved", label: "Scope approved" };
  if (input.submittedAt) return { id: "ready_for_review", label: "Ready for review" };
  return { id: "intake", label: "Intake" };
}

export type DashboardFilter = "all" | "overdue" | "waiting_on_client" | "waiting_on_interact" | "ready_for_review";

const CLIENT_SIDES = new Set<OwnerSide>(["client", "technical", "approver"]);

export function matchesFilter(
  filter: DashboardFilter,
  input: {
    stageId: StageId;
    tasks: TaskDraft[];
  },
): boolean {
  if (filter === "all") return true;
  const next = nextOpenTask(input.tasks);
  const today = todayIso();
  if (filter === "overdue") {
    return Boolean(next && next.dueDate < today);
  }
  if (filter === "waiting_on_client") {
    return Boolean(next && CLIENT_SIDES.has(next.ownerSide));
  }
  if (filter === "waiting_on_interact") {
    return Boolean(next && next.ownerSide === "interact");
  }
  return input.stageId === "ready_for_review";
}
