import { CTA_LABELS, SOURCE_CLASS_LABELS, TRIGGER_LABELS } from "./defaults";
import type { IntakeDocument, StepId, TechnicalDocument } from "./schema";

export function stepForField(fieldKey: string): StepId {
  if (fieldKey.startsWith("welcome")) return "welcome";
  if (fieldKey.startsWith("contacts")) return "welcome";
  if (fieldKey.startsWith("useCases")) return "use-cases";
  if (fieldKey.startsWith("recordings")) return "recordings";
  if (fieldKey.startsWith("restrictions")) return "restrictions";
  if (fieldKey.startsWith("agent")) return "agent";
  if (fieldKey.startsWith("leads")) return "leads";
  if (fieldKey.startsWith("knowledge")) return "knowledge";
  if (fieldKey.startsWith("first30")) return "first-30";
  return "review";
}
import { bookingOn, inheritedBookingTriggers, leadsOn, walkthroughs } from "./validation";

export function launchSummary(intake: IntakeDocument, technical?: TechnicalDocument): Array<{ label: string; value: string }> {
  const experiences = [...intake.useCases.experiences].sort((a, b) => a.rank - b.rank);
  const titles = experiences.map((item) => item.title.value?.trim()).filter(Boolean) as string[];
  const channels = intake.agent.channels.value ?? [];
  const lines: Array<{ label: string; value: string }> = [
    { label: "Experiences", value: titles.length ? titles.join(" · ") : "None selected" },
    {
      label: "Channels",
      value: channels.length ? channels.join(", ") : "Not chosen",
    },
    {
      label: "Conversation",
      value: intake.agent.conversationStyle.value === "open" ? "Open-ended" : "Guided",
    },
    {
      label: "Entry",
      value: intake.agent.entry.value === "gated" ? "Gated" : "Ungated",
    },
    { label: "Leads", value: leadsOn(intake) ? "Collect leads" : "Do not collect leads" },
    {
      label: "Booking",
      value: bookingOn(intake)
        ? `On · ${triggerText(intake)}`
        : "Off",
    },
    {
      label: "Recordings",
      value: walkthroughs(intake).length === 0 ? "Not required — question-and-answer only" : `${walkthroughs(intake).length} walkthrough${walkthroughs(intake).length === 1 ? "" : "s"}`,
    },
  ];
  if (technical) {
    lines.push({
      label: "Sandbox",
      value: technical.productAccess.sandboxUrl.value?.trim() || "Not provided",
    });
    lines.push({
      label: "Install",
      value: technical.installation.method.value ? technical.installation.method.value.toUpperCase() : "Not chosen",
    });
  }
  return lines;
}

function triggerText(intake: IntakeDocument): string {
  const explicit = (intake.leads.bookingTriggers.value ?? []).map((item) => TRIGGER_LABELS[item] ?? item);
  const inherited = inheritedBookingTriggers(intake).map(() => "Inherited from an end CTA");
  const all = [...explicit, ...inherited];
  return all.length ? all.join(", ") : "No trigger yet";
}

export function sourceClassLabel(value: string | null | undefined): string {
  if (!value) return "Unclassified";
  return SOURCE_CLASS_LABELS[value] ?? value;
}

export function ctaLabel(value: string | null | undefined): string {
  if (!value) return "Not chosen";
  return CTA_LABELS[value] ?? value;
}

export function statusLabel(status: string): string {
  switch (status) {
    case "answer":
      return "Answer";
    case "pending":
      return "Pending";
    case "not_applicable":
      return "Not applicable";
    case "in_progress":
      return "In progress";
    case "open":
      return "Not started";
    case "done":
      return "Done";
    case "deferred":
      return "Put off";
    case "blocked":
      return "Stuck";
    case "unverified":
      return "Not verified";
    case "passed":
      return "Passed";
    case "failed":
      return "Failed";
    default:
      return status.replaceAll("_", " ");
  }
}
